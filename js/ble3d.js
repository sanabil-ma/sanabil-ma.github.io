/* Le blé qui pousse sur le champ du visiteur : quelques dizaines de milliers de tiges dessinées
   par la carte graphique, dans la couche personnalisée de MapLibre. Hauteur et densité suivent
   le rendement estimé. */
(function (racine) {
  "use strict";
  const PROFIL = [[0, 0.30], [0.25, 0.26], [0.50, 0.24], [0.60, 0.32], [0.67, 0.92], [0.76, 1.0], [0.84, 0.66], [0.88, 0.24], [1, 0.02]];
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_v;            // hauteur 0..1, largeur, côté -1 ou 1
  layout(location=1) in vec2 a_p;            // place de la tige, en mètres
  layout(location=2) in vec4 a_r;            // hasard : taille, phase, penché, teinte
  uniform mat4 u_m; uniform vec2 u_cote; uniform float u_t, u_h, u_l, u_pousse, u_mur, u_rayon;
  out float v_t; out float v_c; out float v_vent; out float v_teinte; out float v_mur;
  void main() {
    float loin = length(a_p) / u_rayon;
    float p = smoothstep(0., 1., clamp(u_pousse * 1.75 - loin * .55 - a_r.y * .2, 0., 1.));
    v_mur = smoothstep(0., 1., clamp(u_mur * 1.8 - loin * .5 - a_r.x * .3, 0., 1.));
    float t = a_v.x, h = u_h * (.74 + .42 * a_r.x) * p;
    vec2 d = normalize(vec2(.86, .5));
    float s = dot(a_p, d) / u_rayon, q = dot(a_p, vec2(-d.y, d.x)) / u_rayon;
    float vent = sin(s * 7.5 - u_t * 1.5 + q * 2.2) * .6 + sin(s * 15. - u_t * 2.3 - q * 4.1) * .28 + sin(u_t * 3.1 + a_r.y * 6.283) * .12;
    vec2 pli = d * (.16 + .17 * vent) * h * t * t + vec2(a_r.z - .5, a_r.w - .5) * .34 * h * t;
    vec2 xy = a_p + pli + u_cote * a_v.z * a_v.y * u_l * (.35 + .65 * p) * (.8 + .4 * a_r.w);
    gl_Position = u_m * vec4(xy, h * t, 1.);
    v_t = t; v_c = a_v.z; v_vent = vent; v_teinte = a_r.w;
  }`;
  const FS = `#version 300 es
  precision highp float;
  in float v_t; in float v_c; in float v_vent; in float v_teinte; in float v_mur;
  uniform float u_vigueur; out vec4 o;
  void main() {
    vec3 vb = vec3(.10,.15,.05), vm = vec3(.30,.42,.13), vh = vec3(.62,.72,.30);
    vec3 ob = vec3(.24,.16,.06), om = vec3(.66,.47,.17), oh = vec3(.96,.80,.43);
    vec3 vert = v_t < .6 ? mix(vb, vm, v_t / .6) : mix(vm, vh, (v_t - .6) / .4);
    vec3 orr = v_t < .6 ? mix(ob, om, v_t / .6) : mix(om, oh, (v_t - .6) / .4);
    orr = mix(orr * vec3(.80,.78,.74), orr, u_vigueur);
    vec3 c = mix(vert, orr, v_mur);
    c *= .84 + .30 * v_teinte; c *= 1. + .16 * v_vent * v_t; c *= .90 + .14 * v_c;
    o = vec4(c, 1.);
  }`;

  function dans(poly, x, y) { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, e] = poly[j]; if ((b > y) !== (e > y) && x < (c - a) * (y - b) / (e - b) + a) d = !d; } return d; }

  /* poly en mètres autour du centre ; q : rendement en quintaux */
  function semer(poly, q) {
    let a = 0, L = 0, ang = 0;
    poly.forEach(([x0, y0], i) => { const [x1, y1] = poly[(i + 1) % poly.length], l = Math.hypot(x1 - x0, y1 - y0); a += x0 * y1 - x1 * y0; if (l > L) { L = l; ang = Math.atan2(y1 - y0, x1 - x0); } });
    const aire = Math.abs(a) / 2, cote = Math.sqrt(aire), v = Math.max(0, Math.min(1, q / 40));
    const n = 62000 * (0.22 + 0.78 * Math.min(1, v * 1.5)), ligne = cote / 144, pied = aire / n / ligne * 0.93;
    const c = Math.cos(ang), s = Math.sin(ang), t = poly.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
    const x0 = Math.min(...t.map((p) => p[0])), x1 = Math.max(...t.map((p) => p[0])), y0 = Math.min(...t.map((p) => p[1])), y1 = Math.max(...t.map((p) => p[1]));
    let g = 7; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    const d = [], rangs = Math.round((y1 - y0) / ligne);
    for (let j = 0; j <= rangs; j++) {
      const k = j % 36; if (k === 8 || k === 9 || k === 14 || k === 15) continue;               // les deux traces du tracteur
      for (let x = x0 + alea() * pied; x < x1; x += pied) {
        const u = x + (alea() - 0.5) * pied, w = y0 + j * ligne + (alea() - 0.5) * ligne * 0.8;
        if (dans(t, u, w)) d.push(u * c - w * s, u * s + w * c, alea(), alea(), alea(), alea());
      }
    }
    // ordre mélangé : dessiner les k premières tiges suffit à éclaircir le champ partout de la même façon
    const m = d.length / 6; for (let i = m - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); for (let k = 0; k < 6; k++) { const a = d[i * 6 + k]; d[i * 6 + k] = d[j * 6 + k]; d[j * 6 + k] = a; } }
    return { d: new Float32Array(d), n: m, h: cote * 0.055 * (0.30 + 0.70 * v), l: cote * 0.0043 * (0.75 + 0.25 * v), rayon: Math.max(...poly.map(([x, y]) => Math.hypot(x, y))), v };
  }

  class Ble {
    constructor(centre, polyM, q) { this.id = "ble"; this.type = "custom"; this.renderingMode = "3d"; this.centre = centre; this.s = semer(polyM, q); this.debut = null; this.anime = true; this.duree = 3400; this.part = 1; this.dt = []; }
    onAdd(carte, gl) {
      this.carte = carte;
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const p = (this.p = gl.createProgram()); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
      this.u = {}; for (const n of ["m", "cote", "t", "h", "l", "pousse", "mur", "rayon", "vigueur"]) this.u[n] = gl.getUniformLocation(p, "u_" + n);
      const v = []; PROFIL.forEach(([t, w]) => v.push(t, w, -1, t, w, 1)); this.nv = PROFIL.length * 2;
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      this.b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.b1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.vertexAttribDivisor(0, 0);
      this.b2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.b2); gl.bufferData(gl.ARRAY_BUFFER, this.s.d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 24, 8); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      const o = racine.maplibregl.MercatorCoordinate.fromLngLat(this.centre, 0); this.o = o; this.e = o.meterInMercatorCoordinateUnits();
    }
    onRemove(_, gl) { gl.deleteProgram(this.p); gl.deleteBuffer(this.b1); gl.deleteBuffer(this.b2); gl.deleteVertexArray(this.vao); }
    alleger(t) {                                                       // moins de tiges si la carte graphique peine, pour rester fluide
      if (this.avant) this.dt.push(t - this.avant); this.avant = t; if (this.dt.length < 24) return;
      const m = this.dt.sort((a, b) => a - b)[12]; this.dt = []; if (m > 30 && m < 400 && this.part > 0.51) this.part = Math.max(0.5, this.part * 0.8);
    }
    render(gl, args) {
      const now = performance.now(); if (this.debut == null) this.debut = now; this.alleger(now);
      const k = this.fige ? 1 : Math.min(1, (now - this.debut) / this.duree), M = args.defaultProjectionData.mainMatrix, e = this.e, o = this.o, m = new Float32Array(16);
      for (let i = 0; i < 4; i++) { m[i] = M[i] * e; m[4 + i] = -M[4 + i] * e; m[8 + i] = M[8 + i] * e; m[12 + i] = M[i] * o.x + M[4 + i] * o.y + M[8 + i] * o.z + M[12 + i]; }
      const b = this.carte.getBearing() * Math.PI / 180, u = this.u;
      gl.useProgram(this.p); gl.bindVertexArray(this.vao);
      gl.uniformMatrix4fv(u.m, false, m); gl.uniform2f(u.cote, Math.cos(b), -Math.sin(b)); gl.uniform1f(u.t, this.fige ? 2 : now / 1000);
      gl.uniform1f(u.h, this.s.h); gl.uniform1f(u.l, this.s.l / Math.sqrt(this.part)); gl.uniform1f(u.rayon, this.s.rayon); gl.uniform1f(u.vigueur, Math.min(1, this.s.v * 1.6));
      gl.uniform1f(u.pousse, Math.min(1, k / 0.72)); gl.uniform1f(u.mur, Math.max(0, (k - 0.42) / 0.58));
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.nv, Math.round(this.s.n * this.part));
      gl.bindVertexArray(null); gl.enable(gl.BLEND);
      if (this.anime && !this.fige) this.carte.triggerRepaint();
    }
  }
  racine.Ble = Ble;
})(window);
