/* Collecte automatique des données d'une parcelle : Sentinel-2 et météo.
   Services gratuits, sans compte : Microsoft Planetary Computer et NASA POWER. */
(function (racine) {
  "use strict";
  const MPC = "https://planetarycomputer.microsoft.com/api";
  const POWER = "https://power.larc.nasa.gov/api/temporal/daily/point";
  const A = racine.Agronomie, JOUR = A.JOUR;
  const jourISO = (t) => new Date(t).toISOString().slice(0, 10);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  async function demander(url, options, essais = 4) {
    let derniere;
    for (let k = 0; k < essais; k++) {
      try {
        const r = await fetch(url, options);
        if (r.ok) return r;
        derniere = new Error("réponse " + r.status);
      } catch (e) { derniere = e; }
      await pause(1500 * (k + 1));
    }
    throw derniere;
  }

  /* ---------- géométrie ---------- */
  function emprise(poly) {
    const lons = poly.map((p) => p[0]), lats = poly.map((p) => p[1]);
    return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
  }
  function centre(poly) {
    let a = 0, x = 0, y = 0;
    for (let i = 0, n = poly.length; i < n; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n], c = x0 * y1 - x1 * y0;
      a += c; x += (x0 + x1) * c; y += (y0 + y1) * c;
    }
    return Math.abs(a) < 1e-14 ? poly[0] : [x / (3 * a), y / (3 * a)];
  }
  function dans(poly, x, y) {
    let d = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
    }
    return d;
  }
  function surfaceHa(poly) {
    const [lon0, lat0] = centre(poly), kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110950;
    let a = 0;
    for (let i = 0, n = poly.length; i < n; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n];
      a += (x0 - lon0) * kx * (y1 - lat0) * ky - (x1 - lon0) * kx * (y0 - lat0) * ky;
    }
    return Math.abs(a) / 2 / 10000;
  }

  /* ---------- Sentinel-2 ---------- */
  // Les 17 périodes de 16 jours de la campagne, comme MODIS
  function periodes(campagne) {
    const p = [];
    for (const j of [273, 289, 305, 321, 337, 353]) p.push(Date.UTC(campagne - 1, 0, 1) + (j - 1) * JOUR);
    for (const j of [1, 17, 33, 49, 65, 81, 97, 113, 129, 145]) p.push(Date.UTC(campagne, 0, 1) + (j - 1) * JOUR);
    return p;
  }

  async function chercherScenes(poly, campagne, fin) {
    const corps = {
      collections: ["sentinel-2-l2a"],
      intersects: { type: "Polygon", coordinates: [[...poly, poly[0]]] },
      datetime: `${campagne - 1}-09-30T00:00:00Z/${jourISO(fin)}T23:59:59Z`,
      query: { "eo:cloud_cover": { lt: 70 } }, limit: 250,
    };
    const r = await demander(MPC + "/stac/v1/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const parJour = new Map();
    for (const f of (await r.json()).features) {
      const p = f.properties, d = p.datetime.slice(0, 10);
      const note = p["eo:cloud_cover"] + 0.3 * (p["s2:nodata_pixel_percentage"] || 0);
      if (!parJour.has(d) || note < parJour.get(d).note)
        parJour.set(d, { id: f.id, date: d, t: Date.parse(d + "T00:00:00Z"), note, nuages: p["eo:cloud_cover"], baseline: parseFloat(p["s2:processing_baseline"] || "5") });
    }
    // au plus deux scènes, les plus claires, par période de 16 jours
    const choix = [], bornes = periodes(campagne);
    bornes.forEach((b) => {
      const s = [...parJour.values()].filter((x) => x.t >= b && x.t < b + 16 * JOUR).sort((u, v) => u.note - v.note);
      choix.push(...s.slice(0, 2));
    });
    return choix.sort((u, v) => u.t - v.t);
  }

  async function lireScene(scene, poly) {
    const [o, s, e, n] = emprise(poly), lat = (s + n) / 2;
    const mx = 60 / (111320 * Math.cos(lat * Math.PI / 180)), my = 60 / 110950;
    const boite = [o - mx, s - my, e + mx, n + my];
    const l = Math.min(400, Math.max(8, Math.round((boite[2] - boite[0]) * 111320 * Math.cos(lat * Math.PI / 180) / 10)));
    const h = Math.min(400, Math.max(8, Math.round((boite[3] - boite[1]) * 110950 / 10)));
    const u = new URL(`${MPC}/data/v1/item/bbox/${boite.map((v) => v.toFixed(6)).join(",")}/${l}x${h}.tif`);
    u.searchParams.set("collection", "sentinel-2-l2a");
    u.searchParams.set("item", scene.id);
    for (const b of ["B02", "B03", "B04", "B08", "SCL"]) u.searchParams.append("assets", b);
    u.searchParams.set("nodata", "0");
    const tampon = await (await demander(u)).arrayBuffer();
    const image = await (await racine.GeoTIFF.fromArrayBuffer(tampon)).getImage();
    const [b2, b3, b4, b8, scl] = await image.readRasters();
    const dec = scene.baseline >= 4 ? 1000 : 0, N = l * h;
    const ndvi = new Float32Array(N), interieur = new Uint8Array(N);
    let total = 0; const valeurs = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
      const k = j * l + i;
      const x = boite[0] + (i + 0.5) / l * (boite[2] - boite[0]), y = boite[3] - (j + 0.5) / h * (boite[3] - boite[1]);
      const r = Math.max(0, b4[k] - dec), p = Math.max(0, b8[k] - dec);
      const propre = b4[k] > 0 && scl[k] >= 4 && scl[k] <= 7;
      ndvi[k] = propre && r + p > 0 ? (p - r) / (p + r) : NaN;
      if (dans(poly, x, y)) { interieur[k] = 1; total++; if (Number.isFinite(ndvi[k])) valeurs.push(ndvi[k]); }
    }
    valeurs.sort((a, b) => a - b);
    const q = (f) => valeurs[Math.min(valeurs.length - 1, Math.floor(f * valeurs.length))];
    const net = total ? valeurs.length / total : 0;
    return { ...scene, l, h, boite, dec, bandes: [b4, b3, b2], pir: b8, ndvi, interieur, net,
      mediane: net >= 0.6 ? q(0.5) : NaN, p10: net >= 0.6 ? q(0.1) : NaN, p90: net >= 0.6 ? q(0.9) : NaN };
  }

  async function imagesParcelle(poly, campagne, fin, suivi) {
    const scenes = await chercherScenes(poly, campagne, fin);
    const res = new Array(scenes.length);
    let k = 0, faites = 0;
    suivi(0, scenes.length);
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (k < scenes.length) {
        const i = k++;
        try { res[i] = await lireScene(scenes[i], poly); } catch (e) { res[i] = null; }
        suivi(++faites, scenes.length, res[i]);
      }
    }));
    return res.filter(Boolean);
  }

  /* Met les NDVI Sentinel-2 à l'échelle MODIS puis garde le maximum de chaque période */
  function serieHarmonisee(images, campagne, fin, inter) {
    return periodes(campagne).map((b) => {
      const v = images.filter((im) => im.t >= b && im.t < b + 16 * JOUR && Number.isFinite(im.mediane)).map((im) => im.mediane);
      return { t: b + 8 * JOUR, v: v.length ? inter.a * Math.max(...v) + inter.b : NaN };
    }).filter((p) => p.t <= fin && Number.isFinite(p.v));
  }

  /* ---------- météo ---------- */
  async function meteo(lon, lat, campagne, fin) {
    const u = new URL(POWER);
    const f = (t) => jourISO(t).replaceAll("-", "");
    const P = { parameters: "T2M,T2M_MAX,T2M_MIN,RH2M,WS2M,ALLSKY_SFC_SW_DWN,PRECTOTCORR", community: "AG",
      longitude: lon.toFixed(4), latitude: lat.toFixed(4), start: `${campagne - 1}1001`, end: f(fin), format: "JSON" };
    for (const [c, v] of Object.entries(P)) u.searchParams.set(c, v);
    const q = (await (await demander(u)).json()).properties.parameter;
    const jours = [];
    let prec = null;
    for (const d of Object.keys(q.T2M).sort()) {
      const t = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
      const v = { tmoy: q.T2M[d], tmax: q.T2M_MAX[d], tmin: q.T2M_MIN[d], hr: q.RH2M[d], vent: q.WS2M[d], rs: q.ALLSKY_SFC_SW_DWN[d], pluie: q.PRECTOTCORR[d] };
      if (v.tmoy < -900 || v.tmax < -900) continue;             // jour pas encore publié
      if (v.rs < -900) v.rs = prec ? prec.rs : 15;
      if (v.pluie < -900) v.pluie = 0;
      v.pluie = Math.min(80, v.pluie);                          // pics absurdes de POWER, comme dans l'étape 6
      const jour = Math.round((t - Date.UTC(+d.slice(0, 4), 0, 1)) / JOUR) + 1;
      const x = { t, ...v, et0: A.et0({ ...v, jour }, lat) };
      jours.push(x); prec = x;
    }
    return jours;
  }

  racine.Sources = { emprise, centre, dans, surfaceHa, chercherScenes, lireScene, imagesParcelle, serieHarmonisee, meteo, periodes, jourISO };
})(window);
