/* La note de rendement. Une seule mise en page, faite de rectangles, de traits et de textes :
   elle est dessinée en SVG dans la page et, à l'identique, en PDF. Unités : points, format A4. */
(function (racine) {
  "use strict";
  const D = racine.SANABIL, S = racine.Sources, A = racine.Agronomie, LOGO = racine.LOGO, Q = 10;
  const C = { encre: "#22301a", doux: "#5d6a52", trait: "#dde3d2", pale: "#f3f6ec", or: "#e7b440", vert: "#5f7d26", nuit: "#2f4220", gris: "#c5ccb4", perte: "#b0623f", pluie: "#7ba3bb", blanc: "#ffffff" };
  const GRAISSE = { Fin: 300, Texte: 400, Fort: 600 };
  const toile = document.createElement("canvas").getContext("2d");
  const large = (t, f, s) => { toile.font = `${GRAISSE[f]} ${s}px "Readex Pro"`; toile.fontKerning = "none"; return toile.measureText(t).width; };
  function couper(t, f, s, l) {
    const lignes = []; let c = "";
    for (const m of t.split(" ")) { const e = c ? c + " " + m : m; if (large(e, f, s) > l && c) { lignes.push(c); c = m; } else c = e; }
    if (c) lignes.push(c); return lignes;
  }
  const interp = (t, X, Y) => A.interp(t, X, Y);

  /* photo : canevas renvoyé par la carte, ou rien ; foyer : où se trouve le champ, de gauche à droite */
  function bandeau(photo, W, H, foyer) {
    const e = 2.4, c = document.createElement("canvas"); c.width = Math.round(W * e); c.height = Math.round(H * e); const g = c.getContext("2d");
    g.fillStyle = C.nuit; g.fillRect(0, 0, c.width, c.height);
    if (photo) { const k = Math.max(c.width / photo.width, c.height / photo.height), w = photo.width * k, h = photo.height * k; g.imageSmoothingQuality = "high"; g.drawImage(photo, Math.max(c.width - w, Math.min(0, c.width / 2 - foyer * w)), (c.height - h) / 2, w, h); }
    let d = g.createLinearGradient(0, 0, 0, c.height); d.addColorStop(0, "rgba(20,30,12,.62)"); d.addColorStop(0.38, "rgba(20,30,12,.10)"); d.addColorStop(0.55, "rgba(20,30,12,.12)"); d.addColorStop(1, "rgba(20,30,12,.80)");
    g.fillStyle = d; g.fillRect(0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.86);
  }

  function composer(r, qui, L, photo, etroit, nom) {
    const rtl = L.sens === "rtl", ltr = (t) => (rtl ? "\u200e" + t + "\u200e" : t), N = L.note, loc = L.locale, W = etroit ? 380 : 595.28, HA4 = 841.89, M = etroit ? 24 : 46, F = W - 2 * M;
    const nb = (v, n = 1) => v.toLocaleString(loc, { minimumFractionDigits: n, maximumFractionDigits: n }), jour = (t, an) => new Date(t).toLocaleDateString(loc, { day: "numeric", month: "long", ...(an ? { year: "numeric" } : {}), timeZone: "UTC" });
    const f = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]), signe = (v) => ltr((v >= 0 ? "+" : "\u2212") + nb(Math.abs(v)));
    const pages = []; let P, y;
    const page = () => { P = { w: W, h: HA4, o: [] }; pages.push(P); };
    const txt = (t, x, yy, s, p = "Texte", c = C.encre, a = "start") => P.o.push({ k: "t", t, x, y: yy, s, p, c, a });
    const rect = (x, yy, w, h, c, rr = 0) => P.o.push({ k: "r", x, y: yy, w: Math.max(0.01, w), h: Math.max(0.01, h), c, r: rr });
    const trait = (x0, y0, x1, y1, c = C.trait, e = 0.8) => P.o.push({ k: "l", x0, y0, x1, y1, c, e });
    const poly = (pts, c, trace, e) => P.o.push({ k: "p", pts, c, trace, e });
    const logo = (x, yy, h, c, g) => { if (rtl) x = W - x - h * LOGO.ar.b[2] / LOGO.ar.b[3] - h * 0.28 - h * 0.62 * LOGO.la.b[2] / LOGO.la.b[3]; for (const n of rtl ? ["la", "ar"] : ["ar", "la"]) { const b = LOGO[n].b, e = (n === "ar" ? h : h * 0.62) / b[3], dy = n === "ar" ? 0 : h * 0.245; P.o.push({ k: "s", d: LOGO[n].d, c, x: x - b[0] * e, y: yy + dy - b[1] * e, e }, { k: "s", d: LOGO[n].g, c: g, x: x - b[0] * e, y: yy + dy - b[1] * e, e }); x += b[2] * e + h * 0.28; } };
    const para = (t, x, yy, l, s = 10.5, c = C.encre, p = "Fin", i = 1.5) => { for (const m of couper(t, p, s, l)) { txt(m, x, yy, s, p, c); yy += s * i; } return yy; };
    const titre = (t, yy) => { txt(t, M, yy, 16, "Texte", C.nuit); return yy; };
    const nul = r.estimation < 2, est = nul ? ltr("< 2") : nb(r.estimation), esp = N[r.espece];

    /* ---------- le chiffre ---------- */
    page(); const HB = etroit ? 210 : 238;
    P.o.push({ k: "i", href: bandeau(photo && photo[rtl ? "rtl" : "ltr"], W, HB, rtl ? 0.38 : 0.62), x: 0, y: 0, w: W, h: HB });
    logo(M, 28, 30, C.blanc, C.or);
    txt(N.titre, M, HB - 42, etroit ? 23 : 27, "Fin", C.blanc); txt(f(N.pour, { n: qui.prenom + " " + qui.nom }) + (rtl ? "، " : ", ") + f(N.le, { d: jour(Date.now(), true) }), M, HB - 21, etroit ? 10.5 : 11.5, "Fin", C.blanc);
    y = HB + 82; txt(est, M - 3, y, 70, "Fin", C.nuit); txt(N.unite, M, y + 29, 13, "Texte", C.nuit); if (!nul) txt(f(N.ou, { t: nb(r.estimation / Q, 2) }), M, y + 45, 10.5, "Fin", C.doux);
    {                                                                  // la fourchette
      const x0 = etroit ? M : 312, w = W - M - x0, max = Math.max(40, Math.ceil((Math.max(r.haut, r.habituel) + 3) / 10) * 10), X = (v) => x0 + w * v / max; let yy = etroit ? y + 82 : HB + 40;
      txt(N.fourchette, x0, yy, 10.5, "Fort", C.nuit); yy += 26;
      rect(x0, yy, w, 9, C.pale, 4.5); rect(X(r.bas), yy, X(r.haut) - X(r.bas), 9, "#f0d48a", 4.5); rect(X(Math.min(r.estimation, max)) - 2.6, yy - 5, 5.2, 19, C.nuit, 2.6);
      trait(X(r.habituel), yy - 4, X(r.habituel), yy + 13, C.doux, 1.1);
      if (X(r.bas) - X(r.habituel) > 24 || X(r.habituel) - X(r.haut) > 24) txt(nb(r.habituel, 0), X(r.habituel), yy + 26, 9.5, "Fin", C.doux, "middle"); const memes = X(r.haut) - X(r.bas) < 40; txt(nb(r.bas, 0), X(r.bas), yy + 26, 9.5, "Texte", C.nuit, memes ? "end" : "middle"); txt(nb(r.haut, 0), X(r.haut), yy + 26, 9.5, "Texte", C.nuit, memes ? "start" : "middle");
      yy = para(f(N.f_txt, { b: nb(r.bas, 0), h: nb(r.haut, 0) }), x0, yy + 46, w, 9.5, C.doux); y = Math.max(y + 66, para(f(N.habituel, { h: nb(r.habituel) }), x0, yy + 1, w, 9.5, C.doux) + 8);
    }
    trait(M, y, W - M, y); y += 25;
    const faits = [[N.surface, f(N.ha, { ha: nb(r.ha) })], [N.province, nom], [N.ble, f(N.v_ble, { e: esp, a: r.campagne })], [N.prevision, L.dates[r.date] + " " + r.campagne], [N.total, f(N.v_total, { q: nul ? ltr("< " + nb(Math.max(1, 2 * r.ha), 0)) : nb(r.estimation * r.ha, 0) })]];
    const col = etroit ? 2 : 3, lc = F / col; faits.forEach(([a, b], i) => { const x = M + (i % col) * lc, yy = y + Math.floor(i / col) * 41; txt(a, x, yy, 9, "Fin", C.doux); txt(b, x, yy + 16, etroit ? 10 : 11.5, "Texte"); });
    y += Math.ceil(faits.length / col) * 41 + 4; trait(M, y, W - M, y); y += 34;

    /* ---------- d'où vient le chiffre ---------- */
    titre(N.pourquoi, y); y += 20;
    {
      const e = r.explication, H = etroit ? 120 : 138, pas = [["depart", e.depart], ...Object.entries(e.parts)], lib = { depart: r.campagne <= 2024 ? f(N.depart_connu, { a: r.campagne }) : N.depart, vegetation: N.vegetation, eau: N.eau, chaleur: N.chaleur };
      let cumul = 0, haut = 0; pas.forEach(([, v]) => { cumul += v; haut = Math.max(haut, cumul); }); haut = Math.max(haut, r.estimation, 4) * 1.1; const base = y + H, Y = (v) => base - H * Math.max(0, v) / haut, cw = F / 5, bw = cw * (etroit ? 0.6 : 0.52); cumul = 0;
      pas.forEach(([k, v], i) => {
        const a = cumul, b = cumul + v, x = M + i * cw + (cw - bw) / 2, h = Math.max(1.4, Math.abs(Y(a) - Y(b))); rect(x, Math.min(Y(a), Y(b)), bw, h, i === 0 ? C.gris : v >= 0 ? C.or : C.perte, 2);
        txt(i ? signe(v) : nb(v), x + bw / 2, Math.min(Y(a), Y(b)) - 6, 11, "Texte", C.encre, "middle"); trait(x + bw, Y(b), x + cw, Y(b), C.gris, 0.7); cumul = b;
        couper(lib[k], "Fin", etroit ? 8 : 9.5, cw - 5).forEach((t, j) => txt(t, x + bw / 2, base + 16 + j * 11, etroit ? 8 : 9.5, "Fin", C.doux, "middle"));
      });
      const x = M + 4 * cw + (cw - bw) / 2; rect(x, Y(r.estimation), bw, Math.max(1.4, base - Y(r.estimation)), C.nuit, 2); txt(est, x + bw / 2, Y(r.estimation) - 6, 11, "Fort", C.nuit, "middle"); couper(N.arrivee, "Texte", etroit ? 8 : 9.5, cw - 4).forEach((t, j) => txt(t, x + bw / 2, base + 16 + j * 11, etroit ? 8 : 9.5, "Texte", C.nuit, "middle"));
      trait(M, base, W - M, base, C.gris, 0.8); y = base + 50;
      const [k, v] = Object.entries(e.parts).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; y = para(N.cause[k][v >= 0 ? 0 : 1], M, y, F, 10.5);
    }

    /* ---------- la saison ---------- */
    if (!etroit) { page(); logo(M, 32, 20, C.nuit, C.or); txt(f(N.pour, { n: qui.prenom + " " + qui.nom }), W - M, 46, 9, "Fin", C.doux, "end"); y = 104; } else y += 34;
    titre(N.saison, y); y += 22;
    {
      let x = M; for (const [t, c, h] of [[N.l_champ, C.vert, 2.4], [N.l_habitude, "#dfe5cd", 9], [N.l_pluie, C.pluie, 9]]) { rect(x, y - 3 - h / 2, 14, h, c, 1); txt(t, x + 19, y, 9, "Fin", C.doux); x += 19 + large(t, "Fin", 9) + 18; if (etroit && x > W - 110) { x = M; y += 14; } } y += 12;
      const H = etroit ? 150 : 176, t0 = A.dateCampagne(r.campagne, [10, 1]), t1 = A.dateCampagne(r.campagne, [5, 31]), X = (t) => M + F * (t - t0) / (t1 - t0), base = y + H, Y = (v) => base - (H - 26) * Math.max(0, Math.min(1, v)) / 0.95;
      const T = S.periodes(r.campagne).slice(0, r.reference.bas.length).map((t) => t + 8 * A.JOUR), jours = []; for (let t = t0; t <= t1; t += 4 * A.JOUR) jours.push(t);
      poly([...jours.map((t) => [X(t), Y(interp(t, T, r.reference.haut))]), ...jours.slice().reverse().map((t) => [X(t), Y(interp(t, T, r.reference.bas))])], "#e6ebd8");
      const mx = Math.max(20, ...r.jours.map((j) => j.pluie)); r.jours.forEach((j) => { if (j.pluie >= 0.5) rect(X(j.t), y, Math.max(1.1, F / 243 * 0.8), 40 * Math.sqrt(j.pluie / mx), C.pluie); });
      poly(r.courbe.filter((_, i) => i % 2 === 0 || i === r.courbe.length - 1).map((q) => [X(q.t), Y(q.v)]), null, C.vert, 2.2);
      const pic = r.courbe.reduce((m, q) => (q.v > m.v ? q : m), r.courbe[0]); rect(X(pic.t) - 3.4, Y(pic.v) - 3.4, 6.8, 6.8, C.nuit, 3.4);
      trait(M, base, W - M, base, C.gris, 0.8);
      Object.values(A.FENETRES).forEach(([d], i, tous) => { const a = Math.max(M, X(A.dateCampagne(r.campagne, d))), b = i + 1 < tous.length ? X(A.dateCampagne(r.campagne, tous[i + 1][0])) : W - M; if (i) trait(a, base, a, base + 7, C.gris, 0.8); couper(N.stades[i], "Fin", etroit ? 7 : 8.5, b - a - 6).forEach((t, j) => txt(t, (a + b) / 2, base + 14 + j * 9.5, etroit ? 7 : 8.5, "Fin", C.doux, "middle")); });
      y = base + 46; const h = interp(pic.t, T, r.reference.haut), b = interp(pic.t, T, r.reference.bas), moy = D.saisonMoyenne[r.province.code][r.date].pluie_totale;
      y = para(f(N.s_pic, { d: jour(pic.t), v: nb(pic.v, 2) }) + " " + (pic.v > h ? N.s_haut : pic.v < b ? N.s_bas : N.s_dans) + " " + f(N.s_pluie, { mm: nb(r.variables.pluie_totale, 0), m: nb(moy, 0) }), M, y, F, 10.5);
    }

    /* ---------- les récoltes de la province ---------- */
    y += 28; titre(f(N.face, { p: nom }), y); y += 17; txt(f(N.face_p, { e: esp }), M, y, 9, "Fin", C.doux); y += 12;
    {
      const h = D.historique[r.province.code][r.espece], v = h.annees.map((a, i) => ({ a: String(a), q: h.valeurs[i] == null ? null : h.valeurs[i] * Q })); v.push({ a: N.vous, q: r.estimation, moi: true });
      const H = etroit ? 100 : 112, max = Math.max(...v.map((p) => p.q || 0), 5) * 1.17, base = y + H, cw = F / v.length, bw = cw * 0.62;
      v.forEach((p, i) => { const x = M + i * cw + (cw - bw) / 2; if (p.q != null) { const hh = Math.max(1.4, (H - 4) * p.q / max); rect(x, base - hh, bw, hh, p.moi ? C.or : C.gris, 2); txt(p.moi && nul ? est : nb(p.q, p.q < 9.5 ? 1 : 0), x + bw / 2, base - hh - 5, etroit ? 8 : 9.5, p.moi ? "Fort" : "Fin", C.encre, "middle"); } txt(p.a, x + bw / 2, base + 14, etroit ? 7.5 : 9, p.moi ? "Fort" : "Fin", p.moi ? C.nuit : C.doux, "middle"); });
      trait(M, base, W - M, base, C.gris, 0.8); y = base + 48;
    }
    titre(N.retenir, y); y += 21; for (const t of N.r) y = para(t, M, y, F, 10.5) + 6;
    if (etroit) { y += 14; y = para(N.sources, M, y, F, 8, C.doux); pages[0].h = y + 20; }
    else {
      para(N.sources, M, HA4 - 44, F - 40, 7.8, C.doux, "Fin", 1.4); const R = racine.REGLAGES, adr = [R.ADRESSE.replace(/^https?:\/\/|\/$/g, ""), R.MAIL].filter(Boolean).join("   ");
      if (adr) txt(adr, M, HA4 - 57, 8.5, "Texte", C.nuit);
      pages.forEach((p, i) => p.o.push({ k: "t", t: f(N.page, { i: i + 1, n: pages.length }), x: W - M, y: HA4 - 33, s: 8.5, p: "Fin", c: C.doux, a: "end" }));
    }
    if (rtl) for (const p of pages) for (const o of p.o) {             // de droite à gauche : toute la page est retournée, sauf le logo et la photo
      if (o.k === "t") o.x = W - o.x; else if (o.k === "r") o.x = W - o.x - o.w; else if (o.k === "l") { o.x0 = W - o.x0; o.x1 = W - o.x1; } else if (o.k === "p") o.pts = o.pts.map(([x, yy]) => [W - x, yy]);
    }
    return pages;
  }

  /* ---------- l'arabe dans le PDF ---------- */
  // Un PDF range les lettres comme on les voit, de gauche à droite et déjà liées. On choisit donc la forme
  // de chaque lettre (seule, début, milieu, fin), puis on remet la ligne dans l'ordre où elle se voit (règles Unicode, UAX 9).
  const FORMES = {}; { let c = 0xfe80; for (const [l, n] of [["ء", 1], ["آ", 2], ["أ", 2], ["ؤ", 2], ["إ", 2], ["ئ", 4], ["ا", 2], ["ب", 4], ["ة", 2], ["ت", 4], ["ث", 4], ["ج", 4], ["ح", 4], ["خ", 4], ["د", 2], ["ذ", 2], ["ر", 2], ["ز", 2], ["س", 4], ["ش", 4], ["ص", 4], ["ض", 4], ["ط", 4], ["ظ", 4], ["ع", 4], ["غ", 4], ["ف", 4], ["ق", 4], ["ك", 4], ["ل", 4], ["م", 4], ["ن", 4], ["ه", 4], ["و", 2], ["ى", 2], ["ي", 4]]) { FORMES[l] = [c, n]; c += n; } }
  const LIGATURES = { "آ": 0xfef5, "أ": 0xfef7, "إ": 0xfef9, "ا": 0xfefb };
  function lier(t) {
    const s = [...t.replace(/[\u064b-\u0652]/g, "")], o = [], avant = (i) => s[i - 1] && (s[i - 1] === "ـ" || (FORMES[s[i - 1]] || [0, 0])[1] === 4), apres = (i) => s[i + 1] === "ـ" || (FORMES[s[i + 1]] || [0, 0])[1] > 1;
    for (let i = 0; i < s.length; i++) {
      const f = FORMES[s[i]]; if (!f) { o.push(s[i]); continue; }
      const g = f[1] > 1 && avant(i);
      if (s[i] === "ل" && LIGATURES[s[i + 1]]) { o.push(String.fromCharCode(LIGATURES[s[i + 1]] + (g ? 1 : 0))); i++; continue; }
      const d = f[1] === 4 && apres(i); o.push(String.fromCharCode(f[0] + (g && d ? 3 : d ? 2 : g ? 1 : 0)));
    }
    return o;
  }
  function visuel(t) {
    const s = lier(t), n = s.length, T = s.map((c) => (/[\u200e]|\p{Script=Latin}/u.test(c) ? "L" : /[\u200f\u0621-\u064a\ufe70-\ufefc]/.test(c) ? "R" : /\d/.test(c) ? "E" : /[.,:/\u060c\u00a0]/.test(c) ? "C" : /[+-]/.test(c) ? "S" : c === "%" ? "P" : "N"));
    for (let i = 1; i < n - 1; i++) if ((T[i] === "C" || T[i] === "S") && T[i - 1] === "E" && T[i + 1] === "E") T[i] = "E";
    for (let i = 0; i < n; i++) if (T[i] === "P" && (T[i - 1] === "E" || T[i + 1] === "E")) T[i] = "E";
    let fort = "R"; for (let i = 0; i < n; i++) { if (T[i] === "L" || T[i] === "R") fort = T[i]; else if (T[i] === "E" && fort === "L") T[i] = "L"; else if (T[i] !== "E") T[i] = "N"; }
    for (let i = 0; i < n; i++) if (T[i] === "N") { let j = i; while (j < n && T[j] === "N") j++; const g = i && T[i - 1] === "L", d = j < n && T[j] === "L"; for (; i < j; i++) T[i] = g && d ? "L" : "R"; i--; }
    const M = { "(": ")", ")": "(", "<": ">", ">": "<", "«": "»", "»": "«" }, o = [];
    for (let i = n - 1; i >= 0; i--) { if (T[i] === "R") { o.push(M[s[i]] || s[i]); continue; } let j = i; while (j > 0 && T[j - 1] !== "R") j--; o.push(...s.slice(j, i + 1)); i = j; }
    return o.join("").replace(/[\u200e\u200f]/g, "");
  }

  /* ---------- en SVG ---------- */
  const h = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), n = (v) => Math.round(v * 100) / 100;
  function svg(pages, rtl) {
    return pages.map((p) => `<svg class="feuille"${rtl ? ' direction="rtl"' : ""} viewBox="0 0 ${n(p.w)} ${n(p.h)}" role="img">${p.o.map((o) =>
      o.k === "t" ? `<text x="${n(o.x)}" y="${n(o.y)}" font-size="${o.s}" font-weight="${GRAISSE[o.p]}" fill="${o.c}" text-anchor="${o.a}">${h(o.t)}</text>`
      : o.k === "r" ? `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" rx="${Math.min(o.r, o.w / 2, o.h / 2)}" fill="${o.c}"/>`
      : o.k === "l" ? `<path d="M${n(o.x0)} ${n(o.y0)}L${n(o.x1)} ${n(o.y1)}" stroke="${o.c}" stroke-width="${o.e}"/>`
      : o.k === "p" ? `<path d="M${o.pts.map((q) => n(q[0]) + " " + n(q[1])).join("L")}${o.c ? "Z" : ""}" fill="${o.c || "none"}"${o.trace ? ` stroke="${o.trace}" stroke-width="${o.e}" stroke-linejoin="round" stroke-linecap="round"` : ""}/>`
      : o.k === "s" ? `<path transform="translate(${n(o.x)} ${n(o.y)}) scale(${o.e})" d="${o.d}" fill="${o.c}"/>`
      : `<image href="${o.href}" x="${o.x}" y="${o.y}" width="${n(o.w)}" height="${n(o.h)}" preserveAspectRatio="none"/>`).join("")}</svg>`).join("");
  }

  /* ---------- en PDF ---------- */
  function pdf(pages, titreDoc, rtl) {
    const doc = new racine.jspdf.jsPDF({ unit: "pt", format: [pages[0].w, pages[0].h], compress: true, putOnlyUsedFonts: true });
    for (const [k, b] of Object.entries(racine.POLICES_NOTE)) { doc.addFileToVFS(k + ".ttf", b); doc.addFont(k + ".ttf", k, "normal"); }
    doc.setProperties({ title: titreDoc, author: "Sanabil", creator: "Sanabil" });
    pages.forEach((p, i) => {
      if (i) doc.addPage([p.w, p.h]);
      for (const o of p.o) {
        if (o.k === "t") { doc.setFont(o.p, "normal"); doc.setFontSize(o.s); doc.setTextColor(o.c); doc.text(rtl ? visuel(o.t) : o.t.replace(/[\u0621-\u064a]+(?:\s+[\u0621-\u064a]+)*/g, visuel), o.x, o.y, { align: o.a === "middle" ? "center" : (o.a === "end") !== !!rtl ? "right" : "left", isInputVisual: true, isOutputVisual: true, isInputRtl: false, isOutputRtl: false }); }
        else if (o.k === "r") { doc.setFillColor(o.c); const q = Math.min(o.r, o.w / 2, o.h / 2); if (q > 0.2) doc.roundedRect(o.x, o.y, o.w, o.h, q, q, "F"); else doc.rect(o.x, o.y, o.w, o.h, "F"); }
        else if (o.k === "l") { doc.setDrawColor(o.c); doc.setLineWidth(o.e); doc.line(o.x0, o.y0, o.x1, o.y1); }
        else if (o.k === "p") { o.pts.forEach((q, j) => doc[j ? "lineTo" : "moveTo"](q[0], q[1])); if (o.c) { doc.close(); doc.setFillColor(o.c); doc.fill(); } else { doc.setDrawColor(o.trace); doc.setLineWidth(o.e); doc.setLineJoin("round"); doc.setLineCap("round"); doc.stroke(); } }
        else if (o.k === "s") { chemin(doc, o); doc.setFillColor(o.c); doc.fill(); }
        else doc.addImage(o.href, "JPEG", o.x, o.y, o.w, o.h, undefined, "NONE");
      }
    });
    return doc;
  }
  function chemin(doc, o) {                                            // un tracé SVG aux commandes absolues
    const X = (v) => o.x + v * o.e, Y = (v) => o.y + v * o.e; let x = 0, y = 0;
    for (const [, c, s] of o.d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
      const v = (s.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (c === "Z") { doc.close(); continue; }
      if (c === "H") { for (const a of v) { x = a; doc.lineTo(X(x), Y(y)); } continue; }
      if (c === "V") { for (const a of v) { y = a; doc.lineTo(X(x), Y(y)); } continue; }
      const k = { M: 2, L: 2, Q: 4, C: 6 }[c];
      for (let i = 0; i + k <= v.length; i += k) {
        if (c === "M" && i === 0) doc.moveTo(X(v[0]), Y(v[1])); else if (c === "M" || c === "L") doc.lineTo(X(v[i]), Y(v[i + 1]));
        else if (c === "C") doc.curveTo(X(v[i]), Y(v[i + 1]), X(v[i + 2]), Y(v[i + 3]), X(v[i + 4]), Y(v[i + 5]));
        else { const [a, b, e, g] = v.slice(i, i + 4); doc.curveTo(X(x + 2 / 3 * (a - x)), Y(y + 2 / 3 * (b - y)), X(e + 2 / 3 * (a - e)), Y(g + 2 / 3 * (b - g)), X(e), Y(g)); }
        x = v[i + k - 2]; y = v[i + k - 1];
      }
    }
  }
  racine.Note = { composer, svg, pdf, visuel };
})(window);
