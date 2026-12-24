/* Le modèle, exécuté dans le navigateur.
   Même noyau que code/modele_gp.py ; les coefficients viennent de code/10_exporter_portail.py. */
(function (racine) {
  "use strict";
  /* x : {variables, province (code), dur (0 ou 1), campagne, lat, lon}. Renvoie des t/ha. */
  function predire(m, x, suivies) {
    const s = m.reglages, groupes = Object.keys(m.groupes);
    const z = groupes.map((g) => m.groupes[g].map((c) => {
      const v = x.variables[c.nom];
      return ((Number.isFinite(v) ? v : c.med) - c.moy) / c.ect;
    }));
    const prov = suivies.indexOf(x.province);
    let y = m.y_moy;
    for (let k = 0; k < m.alpha.length; k++) {
      let d2 = 0, lin = 0;
      for (let g = 0; g < groupes.length; g++) {
        const a = z[g], b = m.X[g][k], l = s["l_" + groupes[g]];
        let d = 0;
        for (let i = 0; i < a.length; i++) { d += (a[i] - b[i]) ** 2; if (g === 0) lin += a[i] * b[i]; }
        d2 += d / a.length / (l * l);
      }
      let n = s.a_forme ** 2 * Math.exp(-0.5 * d2) + s.a_lineaire ** 2 * lin / z[0].length;
      const memeProvince = m.province[k] === prov, memeAnnee = m.campagne[k] === x.campagne;
      if (memeProvince) n += s.a_province ** 2 + (m.dur[k] === x.dur ? s.a_espece ** 2 : 0);
      if (memeAnnee) {
        n += s.a_annee ** 2 + s.a_voisins ** 2 * Math.exp(-Math.hypot(m.lat[k] - x.lat, m.lon[k] - x.lon) / s.l_voisins);
        if (memeProvince) n += s.a_province_annee ** 2;
      }
      y += m.alpha[k] * n;
    }
    return y;
  }

  /* Part de chaque famille (valeurs de Shapley exactes) : on part de la saison moyenne de la
     province et on remplace les familles une à une, dans tous les ordres possibles. */
  function expliquer(m, x, reference, suivies) {
    const noms = Object.keys(m.groupes), n = noms.length, cache = new Map();
    const valeur = (masque) => {
      if (!cache.has(masque)) {
        const v = { ...reference };
        noms.forEach((f, i) => { if (masque & (1 << i)) for (const c of m.groupes[f]) v[c.nom] = x.variables[c.nom]; });
        cache.set(masque, predire(m, { ...x, variables: v }, suivies));
      }
      return cache.get(masque);
    };
    const fact = (k) => (k < 2 ? 1 : k * fact(k - 1)), parts = {};
    noms.forEach((f, i) => {
      let s = 0;
      for (let q = 0; q < 1 << n; q++) if (!(q & (1 << i))) {
        let t = 0; for (let b = 0; b < n; b++) if (q & (1 << b)) t++;
        s += fact(t) * fact(n - t - 1) / fact(n) * (valeur(q | (1 << i)) - valeur(q));
      }
      parts[f] = s;
    });
    return { depart: valeur(0), parts, arrivee: valeur((1 << n) - 1) };
  }
  racine.Modele = { predire, expliquer };
})(typeof window !== "undefined" ? window : globalThis);
