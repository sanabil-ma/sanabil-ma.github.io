/* Calculs agronomiques du portail.
   Copie fidèle, en JavaScript, des fonctions de code/outils.py : mêmes formules, mêmes
   fenêtres, mêmes seuils. Le test tests/test_parite.py vérifie que les deux donnent
   les mêmes résultats. */
(function (racine) {
  "use strict";
  const JOUR = 86400000;
  const utc = (a, m, j) => Date.UTC(a, m - 1, j);
  const dateCampagne = (campagne, mj) => utc(mj[0] >= 9 ? campagne - 1 : campagne, mj[0], mj[1]);

  const KC_JOURS = [0, 30, 100, 150, 185];
  const KC_VALEURS = [0.35, 0.35, 1.15, 1.15, 0.30];
  const SEMIS = [11, 20];
  const RESERVE_UTILE = 130;
  const FENETRES = {
    installation: [[10, 1], [11, 30]],
    tallage: [[12, 1], [1, 31]],
    montaison: [[2, 1], [3, 10]],
    epiaison: [[3, 11], [4, 15]],
    remplissage: [[4, 16], [5, 31]],
  };
  const DATES_PREVISION = { fin_fevrier: [2, 28], fin_mars: [3, 31], fin_avril: [4, 30], fin_mai: [5, 31] };

  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    const n = xs.length;
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 1;
    while (xs[i] < x) i++;
    return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  }
  const moyenne = (t) => t.reduce((a, b) => a + b, 0) / t.length;

  function et0(d, latDeg, altitude = 300) {
    const { tmoy, tmax, tmin, hr, vent, rs, jour } = d;
    const e = (t) => 0.6108 * Math.exp(17.27 * t / (t + 237.3));
    const es = (e(tmax) + e(tmin)) / 2;
    const ea = es * Math.min(100, Math.max(1, hr)) / 100;
    const delta = 4098 * e(tmoy) / (tmoy + 237.3) ** 2;
    const gamma = 0.000665 * 101.3 * ((293 - 0.0065 * altitude) / 293) ** 5.26;
    const phi = latDeg * Math.PI / 180;
    const dr = 1 + 0.033 * Math.cos(2 * Math.PI * jour / 365);
    const dec = 0.409 * Math.sin(2 * Math.PI * jour / 365 - 1.39);
    const ws = Math.acos(-Math.tan(phi) * Math.tan(dec));
    const ra = 24 * 60 / Math.PI * 0.0820 * dr *
      (ws * Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.sin(ws));
    const rso = (0.75 + 2e-5 * altitude) * ra;
    const rnl = 4.903e-9 * ((tmax + 273.16) ** 4 + (tmin + 273.16) ** 4) / 2 *
      (0.34 - 0.14 * Math.sqrt(ea)) * (1.35 * Math.min(1, Math.max(0.3, rs / rso)) - 0.35);
    const rn = 0.77 * rs - rnl;
    const v = (0.408 * delta * rn + gamma * 900 / (tmoy + 273) * vent * (es - ea)) /
      (delta + gamma * (1 + 0.34 * vent));
    return Math.max(v, 0.1);
  }

  function bilanHydrique(pluie, etp, jas) {
    const etr = [], etm = [];
    let stock = 0.25 * RESERVE_UTILE;
    for (let i = 0; i < pluie.length; i++) {
      const j = jas[i];
      const kc = j >= 0 && j <= 185 ? interp(j, KC_JOURS, KC_VALEURS) : 0.25;
      const m = kc * etp[i];
      const ks = Math.min(1, stock / (0.45 * RESERVE_UTILE));
      const r = Math.min(stock, ks * m);
      stock = Math.max(0, Math.min(RESERVE_UTILE, stock + 0.9 * pluie[i] - r));
      etm.push(m); etr.push(r);
    }
    return { etr, etm };
  }

  /* points : [{t: temps UTC, v: ndvi}] triés, au milieu des composites de 16 jours */
  function courbeNdvi(points, campagne, fin) {
    const debut = dateCampagne(campagne, [10, 8]);
    const p = points.filter((q) => q.t <= fin && Number.isFinite(q.v));
    if (p.length < 4) return null;
    const xs = p.map((q) => Math.round((q.t - debut) / JOUR)), ys = p.map((q) => q.v);
    const c = [];
    for (let t = debut, i = 0; t <= fin; t += JOUR, i++) c.push({ t, v: interp(i, xs, ys) });
    return c;
  }

  function variablesNdvi(points, campagne, fin) {
    const c = courbeNdvi(points, campagne, fin);
    if (!c) return null;
    let pic = -9, jourPic = 0;
    c.forEach((q, i) => { if (q.v > pic) { pic = q.v; jourPic = i; } });
    const avant = c.filter((q) => q.t <= dateCampagne(campagne, [12, 15]));
    const base = Math.min(...avant.map((q) => q.v));
    const v = {
      ndvi_pic: pic, ndvi_jour_pic: jourPic, ndvi_amplitude: pic - base,
      ndvi_moyen: moyenne(c.map((q) => q.v)), ndvi_jours_verts: c.filter((q) => q.v > 0.40).length,
    };
    for (const [nom, [d, f]] of Object.entries(FENETRES)) {
      const a = dateCampagne(campagne, d), b = Math.min(dateCampagne(campagne, f), fin);
      const s = c.filter((q) => q.t >= a && q.t <= b).map((q) => q.v);
      v["ndvi_" + nom] = s.length >= 8 ? moyenne(s) : NaN;
    }
    return v;
  }

  /* jours : [{t, tmoy, tmax, tmin, pluie, et0}] */
  function variablesMeteo(jours, campagne, fin) {
    const debut = dateCampagne(campagne, [10, 1]);
    const m = jours.filter((d) => d.t >= debut && d.t <= fin);
    const semis = dateCampagne(campagne, SEMIS);
    const jas = m.map((d) => Math.round((d.t - semis) / JOUR));
    const { etr, etm } = bilanHydrique(m.map((d) => d.pluie), m.map((d) => d.et0), jas);
    const v = { pluie_totale: 0, degres_jours: 0, secheresse_max_jours: 0 };
    let sec = 0, sr = 0, sm = 0, chauds = 0;
    const t311 = dateCampagne(campagne, [3, 11]);
    m.forEach((d, i) => {
      v.pluie_totale += d.pluie;
      sec = d.pluie < 2 ? sec + 1 : 0;
      if (jas[i] >= 0) {
        v.degres_jours += Math.min(30, Math.max(0, d.tmoy));
        v.secheresse_max_jours = Math.max(v.secheresse_max_jours, sec);
        sr += etr[i]; sm += etm[i];
      }
      if (d.t >= t311 && d.tmax > 30) chauds++;
    });
    for (const [nom, [d, f]] of Object.entries(FENETRES)) {
      const a = dateCampagne(campagne, d), b = Math.min(dateCampagne(campagne, f), fin);
      let n = 0, p = 0, tx = 0, r = 0, e = 0;
      m.forEach((q, i) => { if (q.t >= a && q.t <= b) { n++; p += q.pluie; tx += q.tmax; r += etr[i]; e += etm[i]; } });
      v["pluie_" + nom] = n >= 8 ? p : NaN;
      v["tmax_" + nom] = n >= 8 ? tx / n : NaN;
      v["eau_" + nom] = n >= 8 ? r / e : NaN;
    }
    v.eau_cycle = sr / sm;
    v.jours_chauds = chauds;
    return v;
  }

  racine.Agronomie = { JOUR, FENETRES, DATES_PREVISION, dateCampagne, interp, et0, bilanHydrique, courbeNdvi, variablesNdvi, variablesMeteo };
})(typeof window !== "undefined" ? window : globalThis);
