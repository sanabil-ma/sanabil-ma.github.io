/* La carte : fond satellite, vol d'ouverture, tracé du champ, blé en relief. */
(function (racine) {
  "use strict";
  const ml = racine.maplibregl, D = racine.SANABIL, S = racine.Sources, $ = (s) => document.querySelector(s);
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  // Une tuile de 256 pixels est affichée à sa taille réelle sur l'écran, ou plus petite : l'image reste nette.
  const TUILE = Math.round(256 / Math.min(2, Math.max(1, devicePixelRatio || 1)) * 0.9);
  const NORD = [[-10.1, 30.6], [-1.3, 35.95]];
  const vide = { type: "FeatureCollection", features: [] };
  const COTE = "#f2c14e";
  let carte = null, pret = null, points = [], trace = null, poly = null, ble = null, balance = 0, svg = null, souris = null, doigt = matchMedia("(pointer: coarse)").matches, dernier = null, ouverte = false, marge = {};
  // Deux façons de regarder la carte : à plat (2D) ou inclinée sur le vrai relief (3D). Le résultat s'ouvre toujours en 3D.
  let relief = false, res3d = true, cadreBle = null, demandes = 0;
  const ALTITUDE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
  let parle = "fr"; const ecoute = {};
  const NOMS = { fr: ["name:fr", "name:latin", "name"], en: ["name:en", "name:latin", "name"], es: ["name:es", "name:latin", "name"], ar: ["name:ar", "name:nonlatin", "name"] };
  const etiquette = () => ["coalesce", ...NOMS[parle].map((n) => ["get", n])];
  const dire = (n, ...a) => ecoute[n] && ecoute[n](...a);

  const style = {
    version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      esri: { type: "raster", tiles: [ESRI], tileSize: TUILE, maxzoom: 18, attribution: "Esri, Maxar, Earthstar Geographics" },
      esri19: { type: "raster", tiles: [ESRI + "?blankTile=false"], tileSize: TUILE, minzoom: 19, maxzoom: 19 },
      ofm: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: "OpenFreeMap © OpenMapTiles, OpenStreetMap" },
      zone: { type: "geojson", data: D.zone || vide }, champ: { type: "geojson", data: vide },
    },
    layers: [
      { id: "fond", type: "background", paint: { "background-color": "#18230f" } },
      { id: "esri", type: "raster", source: "esri", paint: { "raster-fade-duration": 220, "raster-saturation": 0.06, "raster-contrast": 0.05 } },
      { id: "esri19", type: "raster", source: "esri19", paint: { "raster-fade-duration": 220, "raster-saturation": 0.06, "raster-contrast": 0.05 } },
      { id: "zone", type: "fill", source: "zone", minzoom: 5, paint: { "fill-color": "#0f1809", "fill-antialias": false, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0, 6, 0.5, 11, 0.4, 14, 0.28] } },
      { id: "lieux", type: "symbol", source: "ofm", "source-layer": "place", minzoom: 5.2, filter: ["match", ["get", "class"], ["city", "town", "village", "hamlet", "suburb"], true, false],
        layout: { "text-field": etiquette(), "text-font": ["Noto Sans Regular"], "symbol-sort-key": ["coalesce", ["get", "rank"], 20], "text-padding": 6, "text-max-width": 9,
          "text-size": ["interpolate", ["linear"], ["zoom"], 6, ["match", ["get", "class"], "city", 13, 11], 12, ["match", ["get", "class"], "city", 19, "town", 16, 13]] },
        paint: { "text-color": "#fff", "text-halo-color": "rgba(18,28,10,.75)", "text-halo-width": 1.3, "text-halo-blur": 0.4, "text-opacity": ["interpolate", ["linear"], ["zoom"], 5.2, 0, 5.6, 1, 15.5, 1, 17, 0.55] } },
      { id: "sol", type: "fill", source: "champ", paint: { "fill-color": "#3a2f16", "fill-opacity": 0, "fill-opacity-transition": { duration: 1400 } } },
      { id: "halo", type: "line", source: "champ", layout: { "line-join": "round" }, paint: { "line-color": "#1b2610", "line-width": 7, "line-opacity": 0.45, "line-blur": 3 } },
      { id: "bord", type: "line", source: "champ", layout: { "line-join": "round" }, paint: { "line-color": COTE, "line-width": 3 } },
    ],
  };

  let arabe = false;
  function langue(l) {                                                 // les noms de lieux suivent la langue ; l'arabe a besoin d'un petit module pour lier les lettres
    parle = l; if (l === "ar" && !arabe) { arabe = true; const s = document.createElement("script"); s.src = "js/arabe_carte.js"; s.onload = () => ml.setRTLTextPlugin(URL.createObjectURL(new Blob([racine.ARABE_CARTE], { type: "text/javascript" })), false).catch((e) => console.warn(e)); document.head.append(s); }
    if (carte) pret.then(() => carte.setLayoutProperty("lieux", "text-field", etiquette()));
  }
  function creer() {
    if (carte) return pret; style.layers.find((c) => c.id === "lieux").layout["text-field"] = etiquette();
    carte = new ml.Map({ container: "carte", style, center: [-9, 28], zoom: 1.6, minZoom: 1, maxZoom: 19.4, maxPitch: 62, attributionControl: false, canvasContextAttributes: { antialias: true, powerPreference: "high-performance" }, fadeDuration: 180, dragRotate: false, touchPitch: false, refreshExpiredTiles: false, renderWorldCopies: false });
    carte.touchZoomRotate.disableRotation();
    carte.scrollZoom.setWheelZoomRate(1 / 330);
    carte.addControl(new ml.AttributionControl({ compact: true }), "bottom-left");
    carte.addControl(new ml.ScaleControl({ maxWidth: 110 }), "bottom-left");
    if (innerWidth < 760) setTimeout(replier, 5000);
    carte.on("error", (e) => { if (!/404|403|Failed to fetch|AJAX/i.test(String(e.error && e.error.message))) console.warn(e.error); });
    pret = new Promise((ok) => carte.once("style.load", () => { try { carte.setProjection({ type: "globe" }); carte.setSky({ "sky-color": "#20341f", "horizon-color": "#dfe6c4", "fog-color": "#20341f", "sky-horizon-blend": 0.6, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.9, 5, 0.6, 7, 0] }); } catch (e) { console.warn(e); } ok(carte); }));
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "trace"; $("#carte").append(svg);
    svg.innerHTML = `<defs><clipPath id="dansChamp"><path/></clipPath><linearGradient id="lueur" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f7d774" stop-opacity="0"/><stop offset=".86" stop-color="#f7d774" stop-opacity=".5"/><stop offset="1" stop-color="#fff6d8" stop-opacity=".95"/></linearGradient></defs><g id="balayage" clip-path="url(#dansChamp)" hidden><rect fill="url(#lueur)"/></g><path class="ligne"/><g class="coins"></g>`;
    carte.on("render", dessinerTrace); carte.on("resize", dessinerTrace);
    $("#carte").addEventListener("pointerdown", (e) => { doigt = e.pointerType !== "mouse"; }, true);   // au doigt, on vise moins juste et le double-clic n'arrive pas toujours
    carte.on("click", (e) => { if (trace) poserCoin(e.lngLat, e.point); });
    carte.on("mousemove", (e) => { if (!trace || doigt) return; souris = e.lngLat; dessinerTrace(); dire("souris", e.point, etatTrace()); });
    carte.on("mouseout", () => { souris = null; if (trace) dire("souris", null); });
    carte.on("dblclick", (e) => { if (trace) { e.preventDefault(); terminer(); } });
    carte.on("zoomend", () => dire("zoom", carte.getZoom())); carte.on("moveend", selon); carte.on("zoom", () => { if (relief && carte.getTerrain() && carte.getZoom() > LOIN + 0.5) sol(false); });
    carte.on("zoomend", () => { if (!trace) return; if (!doigt) dire("souris", undefined, etatTrace()); dire("etape", etatTrace()); });
    document.addEventListener("keydown", (e) => { if (!trace) return; if (e.key === "Enter" && !e.target.closest("button")) terminer(); if (e.key === "Escape") dire("annule"); if ((e.ctrlKey && e.key === "z") || e.key === "Backspace") { if (e.target.closest("input,select")) return; e.preventDefault(); undo(); } });
    return pret;
  }

  /* ---------- vols ---------- */
  // centre et zoom pour qu'un cadre géographique tienne dans une part de l'écran laissée libre par les marges
  function cadrer([[o, s], [e, n]], fx = 0.86, fy = 0.86, max = 17.6) {
    const a = ml.MercatorCoordinate.fromLngLat([o, n]), b = ml.MercatorCoordinate.fromLngLat([e, s]), l = Math.max(120, innerWidth - (marge.left || 0) - (marge.right || 0)) * fx, h = Math.max(120, innerHeight - (marge.top || 0) - (marge.bottom || 0)) * fy;
    return { center: new ml.MercatorCoordinate((a.x + b.x) / 2, (a.y + b.y) / 2).toLngLat(), zoom: Math.min(max, Math.log2(l / ((b.x - a.x) * 512)), Math.log2(h / ((b.y - a.y) * 512))) };
  }
  const vuePays = () => ({ ...cadrer(NORD, 0.97, 0.97), pitch: relief ? 46 : 0, bearing: 0 });
  function marges(m) { marge = { top: 0, bottom: 0, left: 0, right: 0, ...m }; }
  async function ouvrir() {                                            // de l'espace jusqu'aux plaines à blé
    await creer(); carte.resize();
    if (ouverte) return; ouverte = true; carte.setPadding(marge);
    if (calme) { carte.jumpTo(vuePays()); return borner(); }
    carte.jumpTo({ center: [-16, 22], zoom: 1.7 });
    carte.flyTo({ ...vuePays(), duration: 4200, curve: 1.25, essential: true, easing: (t) => 1 - Math.pow(1 - t, 3) });
    carte.once("moveend", borner);
  }
  function borner() { carte.setMinZoom(4.6); carte.setMaxBounds([[-22, 24.5], [8, 40]]); }
  function pays() { retirer(); carte.stop(); sol(false, true); carte.easeTo({ ...vuePays(), padding: marge, duration: calme ? 0 : 1700 }); }
  function lieu(lon, lat, z) { sol(false, true); carte.flyTo({ center: [lon, lat], zoom: z || 14.2, pitch: relief ? 58 : 0, duration: calme ? 0 : 2600, essential: true, padding: marge }); }

  /* ---------- tracé, dessiné au-dessus de la carte pour suivre la souris sans retard ---------- */
  const etatTrace = () => (carte.getZoom() < 12.5 ? "loin" : points.length === 0 ? "un" : points.length < 3 ? "suite" : "fin");
  function commencer() { effacer(); trace = true; points = []; carte.doubleClickZoom.disable(); $("#carte").classList.add("trace"); dernier = null; dessinerTrace(); dire("coins", 0); dire("etape", etatTrace()); }
  function arreter() { trace = null; souris = null; $("#carte").classList.remove("trace"); setTimeout(() => { if (!trace && carte) carte.doubleClickZoom.enable(); }, 600); dire("souris", null); dessinerTrace(); }   // le délai évite que le dernier double tap zoome la carte
  function poserCoin(l, pt) {
    const t = performance.now(), deux = doigt && dernier && t - dernier.t < 450 && Math.hypot(pt.x - dernier.x, pt.y - dernier.y) < 34; dernier = { t, x: pt.x, y: pt.y };
    if (deux) return terminer();                                       // deux petits coups au même endroit : le champ est fini
    if (carte.getZoom() < 12.5) return sol(false, true), carte.flyTo({ center: l, zoom: Math.min(15, carte.getZoom() + 4.2), duration: calme ? 0 : 1500, essential: true, padding: marge });
    if (points.length >= 3 && ecart(points[0], [l.lng, l.lat]) < (doigt ? 26 : 12)) return fermer();
    points.push([l.lng, l.lat]); dire("coins", points.length); dire("etape", etatTrace()); dessinerTrace();
  }
  const ecart = (a, b) => { const p = carte.project(a), q = carte.project(b); return Math.hypot(p.x - q.x, p.y - q.y); };
  function retirerDoubles() { while (points.length > 1 && ecart(points[points.length - 1], points[points.length - 2]) < 8) points.pop(); }
  function undo() { points.pop(); dernier = null; dire("coins", points.length); dire("etape", etatTrace()); dessinerTrace(); }
  function terminer() { retirerDoubles(); fermer(); }
  function fermer() { if (points.length < 3) return; const p = points.slice(); arreter(); poly = p; donnees(); setTimeout(() => dire("ferme", p), 60); }

  function dessinerTrace() {
    if (!svg) return; const p = trace ? points : poly || [], xy = p.map((q) => carte.project(q)), g = svg.querySelector(".coins");
    let d = xy.map((q, i) => (i ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1)).join("");
    const clip = d ? d + "Z" : "M0 0";
    if (trace && souris && points.length && carte.getZoom() >= 12.5) { const s = carte.project(souris); d += `L${s.x} ${s.y}`; if (points.length > 1) d += `L${xy[0].x} ${xy[0].y}`; }
    svg.querySelector(".ligne").setAttribute("d", trace ? d || "M0 0" : "M0 0"); svg.querySelector("#dansChamp path").setAttribute("d", clip);
    const montre = trace || svg.dataset.regler === "1", n = montre ? xy.length : 0;
    while (g.childElementCount > n) g.lastChild.remove();
    while (g.childElementCount < n) { const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", 6.5); g.append(c); }
    if (montre) xy.forEach((q, i) => { const c = g.children[i]; c.setAttribute("cx", q.x); c.setAttribute("cy", q.y); c.setAttribute("r", (doigt ? 9 : 6.5) + (trace && !i && n > 2 ? 2.5 : 0)); c.classList.toggle("depart", !!trace && !i && n > 2); });
    if (!svg.querySelector("#balayage").hasAttribute("hidden") && xy.length) { const y = xy.map((q) => q.y), x = xy.map((q) => q.x), r = svg.querySelector("rect"), y0 = Math.min(...y), H = Math.max(...y) - y0, h = H * 0.45, k = (performance.now() / 2300) % 1;
      r.setAttribute("x", Math.min(...x)); r.setAttribute("width", Math.max(...x) - Math.min(...x)); r.setAttribute("height", h); r.setAttribute("y", y0 - h + k * (H + h)); }
  }
  function brancherCoins() {
    let i = -1; const g = svg.querySelector(".coins");
    g.addEventListener("pointerdown", (e) => { if (trace || !poly) return; i = [...g.children].indexOf(e.target); if (i < 0) return; e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); carte.dragPan.disable(); });
    g.addEventListener("pointermove", (e) => { if (i < 0) return; const b = carte.getCanvas().getBoundingClientRect(), l = carte.unproject([e.clientX - b.left, e.clientY - b.top]); poly = poly.map((q, k) => (k === i ? [l.lng, l.lat] : q)); donnees(); dessinerTrace(); });
    const fin = () => { if (i < 0) return; i = -1; carte.dragPan.enable(); dire("regle", poly); };
    g.addEventListener("pointerup", fin); g.addEventListener("pointercancel", fin);
  }

  /* ---------- champ ---------- */
  const donnees = () => carte.getSource("champ").setData(poly ? { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...poly, poly[0]]] } } : vide);
  const bornes = () => { const e = S.emprise(poly); return [[e[0], e[1]], [e[2], e[3]]]; };
  function definir(p, viser = true) { poly = p; donnees(); if (!svg.dataset.branche) { svg.dataset.branche = 1; brancherCoins(); } regler(true); if (viser) dessus(); }
  function regler(oui) { svg.dataset.regler = oui ? "1" : ""; dessinerTrace(); }
  function dessus(duree = 1500, recul = false) {                       // le champ vu d'aplomb ; avec du recul pour la photo de la note
    sol(false, true);
    const avant = marge, tel = innerWidth <= 760 && marge.bottom > innerHeight * 0.4; if (tel) marge = { ...marge, top: 172, bottom: Math.max(marge.bottom, Math.min(376, innerHeight * 0.58) + 16) };   // téléphone : aucun coin sous les boutons de la carte
    const c = recul ? cadrer(bornes(), 0.3, 0.6) : tel ? cadrer(bornes(), 0.62, relief ? 0.7 : 0.88) : relief ? cadrer(bornes(), 0.7, 0.7) : cadrer(bornes(), 0.8, 0.76), padding = marge; marge = avant;
    return new Promise((ok) => { carte.easeTo({ center: c.center, zoom: c.zoom, pitch: relief && !recul ? 52 : 0, bearing: 0, padding, duration: calme ? 0 : duree, essential: true }); carte.once("moveend", ok); });
  }

  /* ---------- 2D / 3D ---------- */
  // Vu de loin, le vrai relief se lève (altitudes AWS Terrain Tiles). Près du champ, la carte est seulement inclinée :
  // la plaine est plate, et la caméra ne doit jamais passer sous le sol.
  const LOIN = 11.4; let montee = 0;
  function sol(oui, vite) {
    if (!carte || (!oui && !carte.getTerrain())) return; const id = (montee = Math.random());
    try {
      if (oui && !carte.getSource("altitude")) carte.addSource("altitude", { type: "raster-dem", tiles: [ALTITUDE], encoding: "terrarium", tileSize: 256, maxzoom: 12, attribution: "Mapzen, AWS Terrain Tiles" });
      if (oui && !carte.getTerrain()) { carte.setCenterClampedToGround(false); carte.setTerrain({ source: "altitude", exaggeration: 0.01 }); }
      if (!oui && (vite || calme)) return void carte.setTerrain(null);
      const t0 = performance.now(), a = carte.terrain.exaggeration, b = oui ? 1.6 : 0.01, d = calme ? 1 : oui ? 1100 : 420;
      const pas = (t) => { if (montee !== id || !carte.terrain) return; const k = Math.max(0, Math.min(1, (t - t0) / d)); carte.terrain.exaggeration = a + (b - a) * k * k * (3 - 2 * k); carte.triggerRepaint(); if (k < 1) return requestAnimationFrame(pas); if (!oui) carte.setTerrain(null); };
      requestAnimationFrame(pas);
    } catch (e) { console.warn(e); }
  }
  const selon = () => { if (!relief || ble) return; const z = carte.getZoom(); if (z < LOIN) { if (!carte.getTerrain() && !carte.isMoving()) sol(true); } else if (z > LOIN + 0.5) sol(false); };
  function tourner(oui) { if (!carte) return; for (const [g, m] of [[carte.dragRotate, "able"], [carte.touchPitch, "able"], [carte.touchZoomRotate, "ableRotation"]]) g[(oui ? "en" : "dis") + m](); }
  async function vue(oui) {                                            // le bouton 2D / 3D
    await creer(); const moi = ++demandes;
    if (ble) { res3d = oui; dire("vue", oui); return camera(1500); }
    relief = oui; dire("vue", oui); tourner(oui); if (!oui) sol(false);
    const z = carte.getZoom(); carte.easeTo({ pitch: oui ? (z < 8 ? 46 : 58) : 0, bearing: oui ? carte.getBearing() : 0, freezeElevation: true, duration: calme ? 0 : 1100, essential: true });
    if (oui) carte.once("moveend", () => { if (moi === demandes) selon(); });
  }
  function camera(duree) {                                             // la caméra du résultat : inclinée et doucement balancée, ou d'aplomb
    const { c, z, b0, espace } = cadreBle; balance = 0; marges(espace); const plat = cadrer(bornes(), 0.76, 0.8);
    carte.easeTo(res3d ? { center: c, zoom: z - (innerWidth > 760 ? 0.14 : 0), pitch: 57, bearing: b0, padding: espace, duration: calme ? 0 : duree, essential: true } : { center: plat.center, zoom: plat.zoom, pitch: 0, bearing: 0, padding: espace, duration: calme ? 0 : duree, essential: true });
    if (calme || !res3d) return; const id = (balance = Math.random()), t0 = performance.now() + duree + 100; let n = 0;
    const tour = (t) => { if (balance !== id) return; if (t > t0 && !pause && n++ % 2) carte.setBearing(b0 + 9 * Math.sin((t - t0) / 6500)); requestAnimationFrame(tour); }; requestAnimationFrame(tour);
  }
  function effacer() { retirer(); poly = null; points = []; if (carte && carte.getSource("champ")) donnees(); regler(false); }

  /* La photo de la note : le champ d'aplomb, recadré, avec son contour. */
  function photo(l = 1400, h = 560) {
    return new Promise((ok) => {
      let fait = false; const t = setTimeout(() => prendre(), 9000);
      const fondu = (ms) => ["esri", "esri19"].forEach((c) => carte.setPaintProperty(c, "raster-fade-duration", ms));   // sans fondu : aucune tuile à moitié affichée
      const prendre = () => {
        if (fait) return; fait = true; clearTimeout(t); fondu(0);
        carte.once("render", () => {
          try {
            const src = carte.getCanvas(), k = src.width / src.clientWidth, xy = poly.map((q) => carte.project(q)), xs = xy.map((q) => q.x), ys = xy.map((q) => q.y);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
            let H = Math.max(bh * 1.7, bw * 2.4 * h / l), W = H * l / h; const f = Math.min(1, src.clientWidth / W, src.clientHeight / H); W *= f; H *= f;
            const y0 = Math.max(0, Math.min(src.clientHeight - H, cy - H * 0.53)), cadre = (part) => { const x0 = Math.max(0, Math.min(src.clientWidth - W, cx - W * part)), c = document.createElement("canvas"); c.width = l; c.height = h;
            const g = c.getContext("2d"), e = l / W; g.imageSmoothingQuality = "high"; g.drawImage(src, x0 * k, y0 * k, W * k, H * k, 0, 0, l, h);
            g.beginPath(); xy.forEach((q, i) => g[i ? "lineTo" : "moveTo"]((q.x - x0) * e, (q.y - y0) * e)); g.closePath(); g.lineJoin = "round"; g.lineWidth = 11; g.strokeStyle = "rgba(20,30,10,.4)"; g.stroke(); g.lineWidth = 5; g.strokeStyle = COTE; g.stroke();
            g.getImageData(0, 0, 1, 1); return c; }; ok({ ltr: cadre(0.67), rtl: cadre(0.33) });
          } catch (err) { console.warn(err); ok(null); }
          fondu(220);
        });
        carte.triggerRepaint();
      };
      if (carte.areTilesLoaded() && !carte.isMoving()) prendre(); else carte.once("idle", prendre);
    });
  }

  function survoler(oui) {
    const b = svg.querySelector("#balayage"); b.toggleAttribute("hidden", !oui); if (!oui) return; regler(false);
    const boucle = () => { if (b.hasAttribute("hidden")) return; dessinerTrace(); requestAnimationFrame(boucle); }; boucle();
    const c = cadrer(bornes(), 0.8, 0.8, 17.2);
    carte.easeTo({ center: S.centre(poly), zoom: c.zoom - 0.35, pitch: 38, bearing: cap() * 0.4, padding: { top: 0, bottom: 120, left: 0, right: 0 }, duration: calme ? 0 : 9000, essential: true, easing: (t) => t * (2 - t) });
  }
  function cap() { let L = 0, a = 0; poly.forEach(([x0, y0], i) => { const [x1, y1] = poly[(i + 1) % poly.length], dx = (x1 - x0) * Math.cos(y0 * Math.PI / 180), dy = y1 - y0, l = Math.hypot(dx, dy); if (l > L) { L = l; a = Math.atan2(dx, dy) * 180 / Math.PI; } }); let b = ((a + 32) % 180 + 180) % 180; return b > 90 ? b - 180 : b; }

  /* Le blé pousse, la caméra s'incline puis se balance doucement. */
  function pousser(q, espace) {
    survoler(false); retirer(); sol(false, true); tourner(false); carte.setLayoutProperty("lieux", "visibility", "none"); replier(); const c = S.centre(poly), kx = 111320 * Math.cos(c[1] * Math.PI / 180), ky = 110950;
    const m = poly.map(([x, y]) => [(x - c[0]) * kx, (y - c[1]) * ky]);
    try { ble = new racine.Ble(c, m, q); if (calme) ble.fige = true; carte.addLayer(ble); carte.setPaintProperty("sol", "fill-opacity", 0.82); carte.setPaintProperty("bord", "line-width", 1.6); } catch (e) { console.warn(e); ble = null; }
    const b0 = cap(), R = Math.max(...m.map(([x, y]) => Math.hypot(x, y))), large = Math.min(innerWidth - espace.left - espace.right, (innerHeight - espace.top - espace.bottom) * 1.5) * 0.87;
    const z = Math.min(18.6, Math.log2(large / (2 * R) * 78271.517 * Math.cos(c[1] * Math.PI / 180)) - 0.02);
    cadreBle = { c, z, b0, espace }; res3d = true; dire("vue", true); camera(3400);
  }
  let pause = false;
  function reposer(oui) { pause = oui; if (ble) { ble.anime = !oui; if (!oui) carte.triggerRepaint(); } }
  const replier = () => { const a = $(".maplibregl-ctrl-attrib"); if (a) { a.classList.remove("maplibregl-compact-show"); a.removeAttribute("open"); } };
  function retirer() { balance = 0; pause = false; if (ble) { dire("vue", relief); tourner(relief); } if (carte && carte.getLayer("lieux")) carte.setLayoutProperty("lieux", "visibility", "visible"); if (ble) { carte.removeLayer("ble"); ble = null; } if (carte && carte.getLayer("sol")) { carte.setPaintProperty("sol", "fill-opacity", 0); carte.setPaintProperty("bord", "line-width", 3); } if (svg) { svg.querySelector("#balayage").setAttribute("hidden", ""); } }

  racine.Carte = { vue, langue, creer, ouvrir, pays, lieu, marges, commencer, arreter, undo, fermer, terminer, definir, effacer, regler, dessus, photo, survoler, pousser, reposer, retirer, ecoute, zoom: (d) => carte && carte.easeTo({ zoom: carte.getZoom() + d, freezeElevation: true, duration: calme ? 0 : 380 }), get objet() { return carte; }, get poly() { return poly; }, get trace() { return !!trace; }, get doigt() { return doigt; }, get relief() { return relief; } };
})(window);
