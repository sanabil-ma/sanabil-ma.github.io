/* Le portail : langues, passages d'une page à l'autre, questions, calcul, résultat, note, envoi. */
(function () {
  "use strict";
  const D = window.SANABIL, A = window.Agronomie, S = window.Sources, M = window.Modele, K = window.Carte, R = window.REGLAGES, T = window.TEXTES, LOGO = window.LOGO;
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)], corps = document.body, Q = 10, maintenant = Date.now();
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches, attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const memoire = { lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sans importance */ } } };

  /* ================= langues ================= */
  const parlees = (navigator.languages || [navigator.language || "fr"]).map((l) => l.slice(0, 2));
  // la langue du navigateur ; un navigateur en anglais réglé aussi en arabe ou en français est sans doute marocain : on lui parle français
  let langue = memoire.lire("sanabil_langue") || (parlees[0] === "en" && parlees.some((l) => l === "fr" || l === "ar") ? "fr" : parlees.find((l) => T[l])); if (!T[langue]) langue = "fr";
  const rtl = () => T[langue].sens === "rtl", nomProvince = (pr) => (langue === "ar" && window.PROVINCES_AR[pr.nom]) || pr.nom;
  const L = () => T[langue], remplir = (t, o = {}) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]), t = (cle, o) => remplir(cle.split(".").reduce((a, k) => a[k], L()), o);
  const nb = (v, n = 1) => v.toLocaleString(L().locale, { minimumFractionDigits: n, maximumFractionDigits: n });
  const jour = (x) => new Date(x).toLocaleDateString(L().locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  function logo(k, h) { const b = LOGO[k].b; return `<svg viewBox="${b.join(" ")}" height="${h}" width="${(h * b[2] / b[3]).toFixed(1)}" aria-hidden="true"><path d="${LOGO[k].d}" fill="currentColor"/><path d="${LOGO[k].g}" class="grain"/></svg>`; }
  $(".logo").innerHTML = logo("ar", 40) + logo("la", 25);
  function parler(l) {
    langue = l; memoire.ecrire("sanabil_langue", l); document.documentElement.lang = l; document.documentElement.dir = rtl() ? "rtl" : "ltr"; K.langue(l); document.title = t("titre");
    $$("[data-t]").forEach((e) => (e.textContent = t(e.dataset.t))); $$("[data-ph]").forEach((e) => { e.placeholder = t(e.dataset.ph); e.setAttribute("aria-label", t(e.dataset.ph)); }); $$("[data-aria]").forEach((e) => e.setAttribute("aria-label", t(e.dataset.aria)));
    $$(".langues button").forEach((b) => { b.setAttribute("aria-pressed", b.dataset.langue === l); b.title = T[b.dataset.langue].nom; });
    $("#mosaique").innerHTML = L().fait.t.map(([h, p], i) => `<div class="tuile"><img src="img/tuile_${i + 1}.webp" alt="" loading="lazy"><div><h3>${h}</h3><p>${p}</p></div></div>`).join("");
    $("#pied-auteur").innerHTML = remplir(L().pied.p, { auteur: `<a href="${R.SITE}" target="_blank" rel="noopener">${R.AUTEUR}</a>` });
    const m = $("#v-metier"), v = m.selectedIndex; m.innerHTML = `<option></option>` + L().vous.metiers.map((x) => `<option>${x}</option>`).join(""); m.selectedIndex = Math.max(0, v);
    visites(); dates(); if (K.poly) { habituel(true); fiche(); } etapeTexte(); mailDit(); if (resultat) afficher(resultat, false);
  }
  $$(".langues button").forEach((b) => (b.onclick = () => parler(b.dataset.langue)));

  /* ================= passages entre les pages ================= */
  const SCENES = ["accueil", "prediction", "contact"]; let scene = null, vent = null;
  const accueil = $("#accueil");
  function barre() { corps.classList.toggle("pose", scene === "accueil" && accueil.scrollTop > innerHeight - 110); $$("#barre nav a").forEach((a) => a.toggleAttribute("data-ici", a.hash === "#" + scene)); }
  accueil.addEventListener("scroll", () => { barre(); if (!calme) $(".une .photo").style.translate = `0 ${(accueil.scrollTop * 0.28).toFixed(1)}px`; }, { passive: true });
  async function aller(nom) {
    if (!SCENES.includes(nom)) nom = "accueil"; if (nom === scene) { if (nom === "accueil") accueil.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const de = scene && $("#" + scene), vers = $("#" + nom), dedans = nom === "prediction", avant = scene; scene = nom; corps.dataset.scene = nom; corps.dataset.passage = "1"; barre();
    if (nom === "contact") { vent = vent || new window.Vent($("#vent"), window.PHOTO_CONTACT); if (!window.PHOTO_CONTACT) { await charger("js/photo_contact.js"); vent.src = window.PHOTO_CONTACT; } vent.jouer(); } else if (vent) vent.arreter();
    if (avant === "prediction") K.reposer(true);
    vers.classList.add("la"); vers.style.zIndex = 2; if (de) de.style.zIndex = dedans ? 3 : 1;
    if (dedans) { K.marges(cadre()); K.ouvrir(); if (resultat) K.reposer(false); }
    if (de && !calme) {
      const o = { duration: dedans ? 1500 : 850, easing: "cubic-bezier(.6,0,.2,1)", fill: "both" }, anims = [];
      if (dedans) {                                                    // on plonge dans le champ mûr
        if (avant === "accueil") de.style.transformOrigin = rtl() ? "26% 78%" : "74% 78%";
        anims.push(de.animate([{ transform: "scale(1)", opacity: 1, filter: "blur(0)" }, { transform: "scale(1.9)", opacity: 1, filter: "blur(1px)", offset: 0.55 }, { transform: "scale(3.2)", opacity: 0, filter: "blur(7px)" }], o));
      } else {
        anims.push(vers.animate([{ transform: "scale(1.14)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], o), de.animate([{ transform: "scale(1)" }, { transform: "scale(.94)" }], o));
      }
      await Promise.all(anims.map((a) => a.finished.catch(() => 0))); anims.forEach((a) => a.cancel());
    }
    if (scene !== nom) return; delete corps.dataset.passage;
    SCENES.forEach((s) => { const e = $("#" + s); e.classList.toggle("la", s === nom); e.style.zIndex = ""; e.style.transformOrigin = ""; });
    if (nom !== "accueil") accueil.scrollTop = 0;
  }
  const cadre = () => (innerWidth > 760 ? { right: 470, top: 60 } : { bottom: Math.round(innerHeight * 0.52), top: 96 });
  addEventListener("hashchange", () => aller(location.hash.slice(1))); addEventListener("resize", () => barre());
  $("#b-quoi").onclick = () => $("#quoi").scrollIntoView({ behavior: calme ? "auto" : "smooth" });
  function charger(src) { return new Promise((ok, non) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = non; document.head.append(s); }); }
  const pourNote = (() => { let p; return () => (p = p || Promise.all([charger("lib/jspdf.js"), charger("js/polices_note.js")])); })();

  /* ================= les trois étapes ================= */
  let etape = 1, phase = "debut", resultat = null, jeton = 0;
  function dire(x) { const m = $("#message"); m.textContent = x || ""; m.hidden = !x; }
  function etapeTexte() {
    $("#pas").textContent = t("etape.de", { n: etape }); const c = L().champ;
    $("#c-titre").textContent = phase === "fini" ? c.ok : phase === "cours" ? c.tracer : c.h; $("#c-texte").textContent = phase === "fini" ? "" : phase === "cours" ? c.cours : c.p; $("#c-texte").hidden = phase === "fini";
  }
  function montrer(n) {
    const sens = n >= etape ? 1 : -1; etape = n; $("#volet").style.setProperty("--mur", [0, 0, 50, 100][n] + "%"); dire("");
    $$(".etape").forEach((e) => { const ici = +e.dataset.n === n; if (ici && e.hidden && !calme) e.animate([{ transform: `translateX(${34 * sens}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" }); e.hidden = !ici; });
    etapeTexte(); const f = $(`.etape[data-n="${n}"] input:not([type=radio]):not([hidden])`); if (n === 3 && f && !f.value) f.focus({ preventScroll: true });
  }
  function mettre(p) { phase = p; for (const [k, id] of [["debut", "#c-debut"], ["cours", "#c-cours"], ["fini", "#c-fini"]]) $(id).hidden = k !== p; etapeTexte(); }
  $$("[data-aller]").forEach((b) => (b.onclick = () => {
    const n = +b.dataset.aller; if (n === 3 && !(rendementHabituel() >= 1 && rendementHabituel() <= 90)) { $("#i-habituel").focus(); return dire(t("ble.faux")); }
    if (n === 1) K.regler(true); else K.regler(false); montrer(n);
  }));

  /* ---------- 1. le champ ---------- */
  function provinceDe(p) { const [x, y] = S.centre(p); for (const f of D.provinces.features) { const g = f.geometry; if ((g.type === "Polygon" ? [g.coordinates] : g.coordinates).some((q) => S.dans(q[0], x, y))) return f.properties; } return null; }
  function refus(p) { const ha = S.surfaceHa(p), pr = provinceDe(p); return !pr || !D.historique[pr.code] ? t("champ.hors") : ha < 0.3 ? t("champ.petit", { ha: nb(ha, 2) }) : ha > 600 ? t("champ.grand", { ha: nb(ha, 0) }) : ""; }
  function recevoir(p, viser = true) {
    const non = refus(p); if (non) { K.effacer(); mettre("debut"); montrer(1); return dire(non); }
    dire(""); K.definir(p, viser); mettre("fini"); montrer(1); fiche(); habituel();
  }
  function fiche() {
    const p = K.poly, pr = provinceDe(p); if (!pr) return; $("#f-ha").textContent = t("champ.fiche", { ha: nb(S.surfaceHa(p)), p: nomProvince(pr) });
    const e = S.emprise(p), k = Math.cos(e[1] * Math.PI / 180), w = (e[2] - e[0]) * k, h = e[3] - e[1], s = 84 / Math.max(w, h);
    $("#silhouette").innerHTML = `<path d="M${p.map(([x, y]) => `${(50 + ((x - (e[0] + e[2]) / 2) * k) * s).toFixed(1)} ${(50 - (y - (e[1] + e[3]) / 2) * s).toFixed(1)}`).join("L")}Z"/>`;
  }
  K.ecoute.ferme = (p) => recevoir(p); K.ecoute.regle = (p) => { const non = refus(p); if (non) return dire(non); dire(""); fiche(); habituel(); };
  K.ecoute.annule = () => { K.arreter(); K.effacer(); mettre("debut"); };
  K.ecoute.souris = (pt, e) => { const c = $("#conseil"); if (pt === null) { c.classList.remove("la"); return; } c.textContent = t("champ." + e); if (pt) c.style.translate = `${pt.x + 18}px ${pt.y + 16}px`; c.classList.add("la"); };
  K.ecoute.zoom = (z) => ($("#legende").style.opacity = z < 9.2 && corps.dataset.etat === "question" ? 1 : 0);
  K.ecoute.coins = (n) => { $("#b-undo").hidden = n < 1; $("#b-finir").disabled = n < 3; };
  K.ecoute.etape = (e) => { if (phase === "cours" && K.doigt) $("#c-texte").textContent = t("champ.doigt." + e); };   // au doigt, la consigne suit dans le volet
  $("#b-tracer").onclick = $("#b-refaire").onclick = async () => { await K.creer(); dire(""); mettre("cours"); K.commencer(); };
  $("#b-finir").onclick = () => K.terminer(); $("#b-undo").onclick = () => K.undo(); $("#b-annuler").onclick = () => K.ecoute.annule();
  $("#b-exemple").onclick = async () => { await K.creer(); recevoir(D.exemple.poly); };
  $("#i-fichier").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; await K.creer();
    try {
      const x = await f.text(); let c;
      if (/\.kml$/i.test(f.name)) c = new DOMParser().parseFromString(x, "text/xml").querySelector("Polygon coordinates").textContent.trim().split(/\s+/).map((q) => q.split(",").slice(0, 2).map(Number));
      else { let g = JSON.parse(x); if (g.type === "FeatureCollection") g = g.features[0]; if (g.type === "Feature") g = g.geometry; c = g.type === "MultiPolygon" ? g.coordinates[0][0] : g.coordinates[0]; }
      c = c.map((q) => [q[0], q[1]]); if (c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1]) c.pop();
      if (c.length < 3 || c.some((q) => !Number.isFinite(q[0] + q[1]))) throw new Error("contour"); recevoir(c);
    } catch (err) { dire(t("champ.illisible")); }
    e.target.value = "";
  };
  { /* recherche d'un lieu : Photon, sur les données OpenStreetMap */
    const i = $("#i-lieu"), l = $("#lieux"); let minuteur, n = 0, choix = [], actif = -1;
    const ecrit = (x) => (langue === "ar" ? (x.match(/[\u0600-\u06ff][\u0600-\u06ff\s-]*/) || [x])[0].trim() : x.split(/\s[\u0600-\u06ff\u2d30-\u2d7f]/)[0]);
    const fermer = () => { l.hidden = true; i.setAttribute("aria-expanded", "false"); actif = -1; };
    const prendre = (k) => { const c = choix[k]; if (!c) return; i.value = c.nom; fermer(); K.lieu(c.lon, c.lat, c.z); };
    i.oninput = () => { clearTimeout(minuteur); const q = i.value.trim(); if (q.length < 3) return fermer(); minuteur = setTimeout(async () => {
      const moi = ++n; try {
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=12&bbox=-10.3,29.9,-1.0,36.0&lang=${langue === "en" || langue === "fr" ? langue : "default"}`).then((x) => x.json()); if (moi !== n) return; const vus = new Set();
        choix = r.features.filter((f) => ["place", "boundary"].includes(f.properties.osm_key) && f.properties.name && f.properties.countrycode !== "ES" && f.properties.countrycode !== "DZ").map((f) => { const p = f.properties; return { nom: ecrit(p.name), ou: [p.county, p.state].filter((x) => x && x !== p.name).map(ecrit).slice(0, 2).join(langue === "ar" ? "، " : ", "), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], z: p.osm_value === "city" ? 12.6 : p.osm_value === "town" ? 13.4 : 14.4 }; }).filter((c) => { const k = c.nom + c.ou; if (vus.has(k)) return false; vus.add(k); return true; }).slice(0, 5);
        const h = (x) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
        l.innerHTML = choix.length ? choix.map((c, k) => `<li role="option" data-k="${k}"><b>${h(c.nom)}</b><small>${h(c.ou)}</small></li>`).join("") : `<li class="rien">${t("champ.rien")}</li>`; l.hidden = false; i.setAttribute("aria-expanded", "true"); actif = -1;
      } catch (e) { fermer(); } }, 260); };
    i.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); actif = Math.max(0, Math.min(choix.length - 1, actif + (e.key === "ArrowDown" ? 1 : -1))); $$("li", l).forEach((x, k) => x.toggleAttribute("data-ici", k === actif)); } if (e.key === "Enter") { e.preventDefault(); prendre(Math.max(0, actif)); } if (e.key === "Escape") fermer(); };
    l.onpointerdown = (e) => { const x = e.target.closest("[data-k]"); if (x) { e.preventDefault(); prendre(+x.dataset.k); } }; i.onblur = () => setTimeout(fermer, 150);
  }
  /* 2D ou 3D : le bouton suit la carte, et une astuce dit comment tourner la première fois */
  K.ecoute.vue = (oui) => $$("[data-vue]").forEach((b) => b.setAttribute("aria-pressed", (b.dataset.vue === "3") === oui)); let dite = false;
  $$("[data-vue]").forEach((b) => (b.onclick = () => { const oui = b.dataset.vue === "3"; if (b.getAttribute("aria-pressed") === "true") return; K.vue(oui); if (oui && !dite && corps.dataset.etat === "question") { dite = true; const v = $(".vues"); v.classList.add("aide3d"); setTimeout(() => v.classList.remove("aide3d"), 6000); } }));
  $("#z-plus").onclick = () => K.zoom(1); $("#z-moins").onclick = () => K.zoom(-1);
  $("#z-moi").onclick = () => navigator.geolocation && navigator.geolocation.getCurrentPosition((p) => K.lieu(p.coords.longitude, p.coords.latitude, 15), () => 0, { enableHighAccuracy: true, timeout: 9000 });

  /* ---------- 2. le blé ---------- */
  const an = new Date(maintenant).getUTCFullYear(), anMax = new Date(maintenant).getUTCMonth() >= 9 ? an + 1 : an;
  const datesPour = (c) => Object.entries(A.DATES_PREVISION).filter(([, md]) => A.dateCampagne(c, md) + 4 * A.JOUR <= maintenant).reverse();
  for (let a = anMax; a >= 2018; a--) if (datesPour(a).length) $("#s-campagne").add(new Option(String(a), a));
  function dates() { const s = $("#s-date"), v = s.value; s.innerHTML = ""; datesPour(+$("#s-campagne").value).forEach(([k]) => s.add(new Option(L().dates[k], k))); if (v && [...s.options].some((o) => o.value === v)) s.value = v; }
  $("#s-campagne").onchange = dates;
  const rendementHabituel = () => Number($("#i-habituel").value.trim().replace(",", ".")), espece = () => $("input[name=espece]:checked").value;
  let habituelTouche = false;
  function habituel(texteSeul) {
    const pr = K.poly && provinceDe(K.poly), h = pr && D.historique[pr.code][espece()]; if (!h) return; $("#aide-habituel").textContent = t("ble.aide", { p: nomProvince(pr) });
    if (texteSeul) { const v = rendementHabituel(); if (v) $("#i-habituel").value = nb(v); } else if (!habituelTouche) $("#i-habituel").value = nb(h.moyenne * Q);
  }
  $$("input[name=espece]").forEach((i) => (i.onchange = () => habituel())); $("#i-habituel").oninput = () => { habituelTouche = true; dire(""); };
  $$("[data-pas]").forEach((b) => (b.onclick = () => { habituelTouche = true; $("#i-habituel").value = nb(Math.max(1, Math.min(90, Math.round((rendementHabituel() || 0) * 2) / 2 + +b.dataset.pas))); dire(""); }));

  /* ---------- 3. le visiteur, et son adresse mail ---------- */
  const FAUTES = { "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmil.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com", "gmail.fr": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gnail.com": "gmail.com", "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.con": "hotmail.com", "outlok.com": "outlook.com", "outloo.com": "outlook.com", "yaho.com": "yahoo.com", "yahou.fr": "yahoo.fr", "yaho.fr": "yahoo.fr" };
  const domaines = new Map(); let mail = { v: "", etat: "vide" }, tour = 0, minuteurMail;
  async function recoit(domaine) {                                     // le domaine a-t-il une boîte aux lettres ? on le demande à l'annuaire du web (DNS)
    if (domaines.has(domaine)) return domaines.get(domaine);
    const lire = async (type) => { for (const [u, o] of [["https://dns.google/resolve", {}], ["https://cloudflare-dns.com/dns-query", { headers: { accept: "application/dns-json" } }]]) { try { const c = new AbortController(), m = setTimeout(() => c.abort(), 5000), r = await fetch(`${u}?name=${encodeURIComponent(domaine)}&type=${type}`, { ...o, signal: c.signal }); clearTimeout(m); if (r.ok) return await r.json(); } catch (e) { /* on essaie le suivant */ } } return null; };
    const mx = await lire("MX"); let ok = null;
    if (mx) { const a = (mx.Answer || []).filter((x) => x.type === 15); if (mx.Status === 3) ok = false; else if (a.length) ok = a.some((x) => !/^\d+\s+\.$/.test(x.data.trim())); else { const h = await lire("A"); ok = h ? !!(h.Answer || []).some((x) => x.type === 1) : null; } }
    if (ok !== null) domaines.set(domaine, ok); return ok;             // null : pas de réponse, on ne bloque personne
  }
  function forme(v) {
    const m = v.match(/^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})$/i); if (!m || /^\.|\.\.|\.$/.test(m[1])) return null;
    const d = m[2].toLowerCase(); if (/^(gmail|googlemail)\.com$/.test(d)) { const b = m[1].split("+")[0].replace(/\./g, ""); if (!/^[a-z0-9]{6,30}$/i.test(b)) return null; } return d;
  }
  async function verifier() {
    const v = $("#v-mail").value.trim(); if (v && v === mail.v && mail.etat !== "vide") return mail.promesse; const moi = ++tour;
    if (!v) { mail = { v, etat: "vide" }; return mailDit(); }
    const d = forme(v), f = v.split("@")[1]; if (f && FAUTES[f.toLowerCase()]) { mail = { v, etat: "vouliez", idee: v.split("@")[0] + "@" + FAUTES[f.toLowerCase()] }; return mailDit(); }
    if (!d) { mail = { v, etat: "faux" }; return mailDit(); }
    mail = { v, etat: "test" }; mailDit(); mail.promesse = (async () => { const ok = await recoit(d); if (moi !== tour) return; mail = { v, etat: ok === false ? "faux" : "bon" }; mailDit(); })(); return mail.promesse;
  }
  function mailDit() {
    const c = $("#case-mail"), e = mail.etat; c.dataset.etat = e; const i = $("#v-mail"); i.toggleAttribute("aria-invalid", e === "faux" || e === "vouliez"); boutonPret();
    if (etape !== 3) return; if (e === "vouliez") { const m = $("#message"); m.hidden = false; m.innerHTML = ""; const b = document.createElement("button"); b.type = "button"; b.className = "lien"; b.textContent = t("vous.m_vouliez", { m: mail.idee }); b.onclick = () => { i.value = mail.idee; verifier(); }; m.append(b); } else dire(e === "faux" ? t("vous.m_faux") : "");
  }
  const boutonPret = () => $("#b-estimer").classList.toggle("pas", !($("#v-prenom").value.trim().length > 1 && $("#v-nom").value.trim().length > 1 && (mail.etat === "bon" || !$("#v-mail").value.trim())));
  $("#v-mail").oninput = () => { clearTimeout(minuteurMail); tour++; const v = $("#v-mail").value.trim(); mail = { v: "", etat: "vide" }; $("#case-mail").dataset.etat = "vide"; $("#v-mail").removeAttribute("aria-invalid"); dire(""); boutonPret(); if (forme(v)) minuteurMail = setTimeout(verifier, 700); };
  $("#v-mail").onblur = () => verifier();
  for (const k of ["prenom", "nom"]) $("#v-" + k).oninput = () => { $("#v-" + k).removeAttribute("aria-invalid"); dire(""); boutonPret(); };

  /* ================= le calcul ================= */
  function visiteur() {
    const v = Object.fromEntries(["prenom", "nom", "metier", "mail"].map((k) => [k, $("#v-" + k).value.trim().replace(/\s+/g, " ")]));
    for (const k of ["prenom", "nom"]) if (v[k].length < 2) { $("#v-" + k).setAttribute("aria-invalid", ""); $("#v-" + k).focus(); dire(t("vous.m_" + k)); return null; }
    const g = (s) => (s === s.toLocaleLowerCase() ? s.replace(/(^|[ -])\p{L}/gu, (c) => c.toLocaleUpperCase()) : s); v.prenom = g(v.prenom); v.nom = g(v.nom); return v;
  }
  $("#volet").onsubmit = async (e) => {
    e.preventDefault(); if (!K.poly) return montrer(1); if (etape === 1) return; if (etape === 2) return $('[data-aller="3"]').click();
    const qui = visiteur(); if (!qui) return; await verifier(); if (mail.promesse) await mail.promesse;
    if (mail.etat !== "bon" && qui.mail) { $("#v-mail").focus(); return mailDit(); }   // adresse facultative, mais juste si elle est écrite
    const moi = ++jeton, p = K.poly, o = { campagne: +$("#s-campagne").value, date: $("#s-date").value, espece: espece(), hab: rendementHabituel() / Q };
    dire(""); pourNote().catch(() => 0); K.regler(false); etat("lecture"); lecture(0, 0);
    try {
      const calcul = calculer(p, o, moi); calcul.catch(() => 0);
      K.marges({ bottom: 120 }); await K.dessus(1100, true); if (moi !== jeton) return; const image = await K.photo(); if (moi !== jeton) return; K.survoler(true);
      const depart = performance.now(), r = await calcul; if (moi !== jeton) return; $("#l-date").textContent = t("lecture.calcul"); await attendre(Math.max(900, 3600 - (performance.now() - depart))); if (moi !== jeton) return;
      r.photo = image; r.qui = qui; resultat = r; afficher(r, true); r.courrier = { etat: !qui.mail ? "sans" : R.ENVOI ? "part" : "eteint" }; courrier(); if (R.ENVOI) envoyer(r);
    } catch (err) { if (moi !== jeton) return; console.error(err); K.retirer(); etat("question"); K.marges(cadre()); K.dessus(); dire(err.pourUtilisateur || t("lecture.panne")); }
  };
  function etat(e) {
    corps.dataset.etat = e; $("#lecture").hidden = e !== "lecture"; $("#resultat").hidden = e !== "resultat"; $("#volet").inert = e !== "question"; if (K.objet) K.ecoute.zoom(K.objet.getZoom());
  }
  function lecture(k, n, im) { $(".fil i").style.width = (n ? 6 + 94 * k / n : 3) + "%"; $("#l-compte").textContent = n ? t("lecture.compte", { k, n }) : ""; if (!n) $("#l-date").textContent = t("lecture.cherche"); if (im) $("#l-date").textContent = t("lecture.passage", { d: jour(im.t) }); }
  async function calculer(p, { campagne, date, espece: esp, hab }, moi) {
    const fin = A.dateCampagne(campagne, A.DATES_PREVISION[date]), pr = provinceDe(p), [lon, lat] = S.centre(p);
    const [images, jours] = await Promise.all([S.imagesParcelle(p, campagne, fin, (k, n, im) => { if (moi === undefined || moi === jeton) lecture(k, n, im); }), S.meteo(lon, lat, campagne, fin)]);
    const serie = S.serieHarmonisee(images, campagne, fin, D.intercalibration), vn = A.variablesNdvi(serie, campagne, fin);
    if (!vn) { const er = new Error("ndvi"); er.pourUtilisateur = t("lecture.nuages", { n: serie.length }); throw er; }
    const variables = { ...vn, ...A.variablesMeteo(jours, campagne, fin) }, mod = D.modeles[date], x = { variables, province: pr.code, dur: esp === "dur" ? 1 : 0, campagne, lat, lon };
    const decalage = hab - D.historique[pr.code][esp].moyenne;         // votre zone produit plus ou moins que la moyenne de la province
    const e = M.expliquer(mod, x, D.saisonMoyenne[pr.code][date], D.suivies), y = Math.max(0, e.arrivee + decalage), demi = mod.demi_intervalle[campagne <= 2024 ? "estimation" : "prevision"];
    return { poly: p, campagne, date, espece: esp, province: pr, ha: S.surfaceHa(p), jours, serie, courbe: A.courbeNdvi(serie, campagne, fin), variables, reference: D.courbes[pr.code], estimation: y * Q, bas: Math.max(0, y - demi) * Q, haut: (y + demi) * Q, habituel: hab * Q,
      explication: { depart: (e.depart + decalage) * Q, arrivee: y * Q, parts: Object.fromEntries(Object.entries(e.parts).map(([k, v]) => [k, v * Q])) } };
  }

  /* ================= le résultat ================= */
  function afficher(r, anime) {
    const e = L().resultat, nul = r.estimation < 2, ecart = r.estimation - r.habituel, ex = r.explication, mot = nul ? e.nul : Math.abs(ecart) < 2 ? e.pareil : remplir(ecart > 0 ? e.plus : e.moins, { e: nb(Math.abs(ecart)) });
    const max = Math.max(r.haut, r.habituel, 40) * 1.02, pc = (v) => (100 * Math.min(1, v / max)).toFixed(1) + "%", h = (x) => x.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    $(".vue .chiffre").innerHTML = `<p class="salut">${remplir(e.bonjour, { prenom: h(r.qui.prenom) })}</p><p class="nombre"><span id="compteur" dir="ltr">${nul ? "&lt;&nbsp;2" : nb(anime && !calme ? 0 : r.estimation)}</span></p><p class="unite">${e.unite}</p>
      <div class="jauge" style="--b:${pc(r.bas)};--h:${pc(r.haut)};--v:${pc(r.estimation)}"><i></i><u></u></div><p class="entre">${remplir(e.entre, { b: nb(r.bas, 0), h: nb(r.haut, 0) })}</p><p class="mot">${mot}${nul ? "" : " " + remplir(e.total, { q: nb(r.estimation * r.ha, 0), ha: nb(r.ha) })}</p>`;
    const g = Math.max(...Object.values(ex.parts).map(Math.abs), 1);
    $(".vue .causes").innerHTML = `<h3>${e.pourquoi}</h3><ul><li><span>${r.campagne <= 2024 ? remplir(e.depart_connu, { a: r.campagne }) : e.depart}</span><b>${nb(ex.depart)}</b></li>${Object.entries(ex.parts).map(([k, v]) => `<li class="${v < 0 ? "moins" : ""}"><span>${e[k]}</span><b dir="ltr">${v >= 0 ? "+" : "−"}${nb(Math.abs(v))}</b><i style="--l:${(100 * Math.abs(v) / g).toFixed(0)}%"></i></li>`).join("")}</ul>`;
    $("#resultat").classList.toggle("anime", !!anime && !calme);
    $("#feuilles").innerHTML = window.Note.svg(window.Note.composer(r, r.qui, L(), r.photo, innerWidth < 760, nomProvince(r.province)), rtl()); courrier();
    $("#b-partager").hidden = !R.ADRESSE; if (!anime) return;
    etat("resultat"); $("#resultat").scrollTop = 0; const large = innerWidth > 760;
    K.pousser(r.estimation, large ? { [rtl() ? "right" : "left"]: Math.round(innerWidth * 0.33), [rtl() ? "left" : "right"]: Math.round(innerWidth * 0.2), top: 90, bottom: 90 } : { left: 10, right: 10, top: Math.round(innerHeight * 0.44), bottom: Math.round(innerHeight * 0.26) });
    if (!nul && !calme) { const c = $("#compteur"), t0 = performance.now() + 700, d = 2600; const f = (x) => { if (resultat !== r || !c.isConnected) return; const k = Math.max(0, Math.min(1, (x - t0) / d)); c.textContent = nb(r.estimation * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  }
  const res = $("#resultat"), papier = $(".papier");
  res.addEventListener("scroll", () => { const k = Math.min(1, res.scrollTop / (innerHeight * 0.8)); $("#voile").style.opacity = (0.62 * k).toFixed(3); res.style.setProperty("--k", k.toFixed(3)); K.reposer(k > 0.9); corps.classList.toggle("lit", k > 0.86); }, { passive: true });
  $("#b-note").onclick = () => { const haut = res.scrollTop > 60; res.scrollTo({ top: haut ? 0 : papier.offsetTop + (innerWidth > 760 ? 4 : -26), behavior: calme ? "auto" : "smooth" }); };
  const nomNote = (r) => `${L().note.fichier}_${r.province.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "_")}_${r.campagne}.pdf`;
  async function document_(r) { await pourNote(); return window.Note.pdf(window.Note.composer(r, r.qui, L(), r.photo, false, nomProvince(r.province)), L().note.titre + ", " + nomProvince(r.province), rtl()); }
  $("#b-pdf").onclick = async () => { const b = $("#b-pdf"); b.classList.add("attend"); try { (await document_(resultat)).save(nomNote(resultat)); } finally { b.classList.remove("attend"); } };
  function quitter() { jeton++; K.retirer(); resultat = null; corps.classList.remove("lit"); $("#voile").style.opacity = 0; etat("question"); K.marges(cadre()); }
  $("#b-changer").onclick = () => { quitter(); montrer(2); K.dessus(); };
  $("#b-autre").onclick = () => { quitter(); K.effacer(); habituelTouche = false; mettre("debut"); montrer(1); K.pays(); };
  $("#b-partager").onclick = async () => { const d = { title: "Sanabil", text: t("resultat.partage"), url: R.ADRESSE }; if (navigator.share) { try { await navigator.share(d); } catch (e) { /* refermé */ } return; } await copier(R.ADRESSE); const b = $("#b-partager"); b.textContent = t("resultat.copie"); setTimeout(() => (b.textContent = t("resultat.partager")), 2200); };
  async function copier(x) { try { await navigator.clipboard.writeText(x); } catch (e) { const a = document.createElement("textarea"); a.value = x; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } }

  /* ================= l'envoi par mail ================= */
  // Le script Google note le visiteur dans la feuille et, s'il a donné son adresse, lui écrit un mail avec la note.
  async function envoyer(r) {
    const d = (v) => Math.round(v * 10) / 10, x = r.explication;
    try {
      const pdf = r.qui.mail ? (await document_(r)).output("datauristring").split(",")[1] : "";
      const rep = await fetch(R.ENVOI, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...r.qui, langue, province: r.province.nom, province_dite: nomProvince(r.province), surface: d(r.ha), total: Math.round(r.estimation * r.ha), espece: r.espece, campagne: r.campagne, date: r.date, estimation: d(r.estimation), bas: Math.round(r.bas), haut: Math.round(r.haut), habituel: d(r.habituel), depart: d(x.depart), vegetation: d(x.parts.vegetation), eau: d(x.parts.eau), chaleur: d(x.parts.chaleur), note: pdf, fichier: nomNote(r) }) }).then((q) => q.json());
      if (r.qui.mail) r.courrier.etat = rep.ok && rep.mail ? "parti" : "refus";
    } catch (e) { console.warn(e); if (r.qui.mail) r.courrier.etat = "refus"; }
    courrier();
  }
  function courrier() { const c = $("#courrier"), r = resultat; if (!r || !r.courrier) return; c.textContent = t("resultat." + r.courrier.etat, { m: r.qui.mail }); c.dataset.etat = r.courrier.etat; }

  /* ================= le nombre de visiteurs ================= */
  // Un navigateur compte une seule fois. Les essais faits depuis un fichier ou un serveur local ne comptent pas.
  let nombre = Number(memoire.lire("sanabil_nombre")) || 0;
  function visites() { $$(".visites").forEach((e) => { e.hidden = !nombre; $("b", e).textContent = nb(nombre, 0); $("span", e).textContent = L().visites[nombre === 1 ? 0 : 1]; }); }
  async function compter() {
    if (!R.ENVOI) return; const enLigne = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname), neuf = enLigne && !memoire.lire("sanabil_venu");
    try {
      const rep = await fetch(R.ENVOI, neuf ? { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "visite", langue }) } : undefined).then((q) => q.json());
      if (neuf && rep.ok) memoire.ecrire("sanabil_venu", "1"); if (rep.visiteurs > 0) { nombre = rep.visiteurs; memoire.ecrire("sanabil_nombre", nombre); visites(); }
    } catch (e) { /* le compteur attendra la prochaine visite */ }
  }

  /* ================= contact ================= */
  $("#lien-site").href = $("#apercu").href = R.SITE;
  if (R.MAIL) { $("#bloc-mail").hidden = false; $("#b-mail b").textContent = R.MAIL; $("#b-mail").onclick = async () => { await copier(R.MAIL); const s = $("#b-mail span"); s.textContent = t("contact.copie"); setTimeout(() => (s.textContent = t("contact.copier")), 2200); }; }
  if (!calme) $("#contact").addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5, a = $("#apercu").style; a.setProperty("--rx", (-9 * y).toFixed(2) + "deg"); a.setProperty("--ry", ((rtl() ? 16 : -16) + 13 * x).toFixed(2) + "deg"); });

  window.Portail = { calculer: (p, c, d, e, h) => calculer(p, { campagne: c, date: d, espece: e, hab: h }), get resultat() { return resultat; }, aller };
  etat("question"); mettre("debut"); parler(langue); compter(); montrer(1); aller(location.hash.slice(1) || "accueil"); requestAnimationFrame(() => corps.classList.add("vit"));
})();
