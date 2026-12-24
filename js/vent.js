/* La page Contact : le vent passe sur la photo, et le blé se couche sous la main du visiteur. */
(function (racine) {
  "use strict";
  const VS = "attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;varying vec2 u;uniform sampler2D ph,ma;uniform float t;uniform vec2 e,pas;
  float b(vec2 q){return sin(q.x*3.1+q.y*1.7-t*.9)*.5+sin(q.x*6.7-q.y*3.9-t*1.45)*.3+sin(q.x*13.+q.y*8.-t*2.1)*.2;}
  void main(){
    vec2 q=(u-.5)*e+.5;float loin=mix(.35,1.,smoothstep(1.,.0,u.y));
    float m=texture2D(ma,u).r;vec2 g=vec2(texture2D(ma,u+vec2(pas.x,0.)).r-texture2D(ma,u-vec2(pas.x,0.)).r,texture2D(ma,u+vec2(0.,pas.y)).r-texture2D(ma,u-vec2(0.,pas.y)).r);
    float v=b(u*vec2(1.6,2.6));
    vec2 d=vec2(.0034,.0013)*v*loin-g*.045*loin;
    vec3 c=texture2D(ph,q+d).rgb;
    float creux=smoothstep(.15,1.2,v);
    c*=1.+.13*creux*loin-.05*(1.-creux);
    c+=vec3(.95,.72,.34)*(-g.x*.55+g.y*.75)*.85*loin;c*=1.-.20*m;
    gl_FragColor=vec4(c,1.);}`;
  class Vent {
    constructor(toile, src) { this.toile = toile; this.src = src; this.pret = false; this.actif = false; }
    async preparer() {
      if (this.pret) return; this.pret = true;
      const im = new Image(); im.src = this.src; await im.decode(); this.im = im;
      const gl = (this.gl = this.toile.getContext("webgl", { antialias: false })); if (!gl) { this.toile.style.background = `url(${this.src}) center/cover`; return; }
      const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
      const p = (this.p = gl.createProgram()); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      const tex = (u) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); tex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); tex(1);
      this.u = Object.fromEntries(["ph", "ma", "t", "e", "pas"].map((k) => [k, gl.getUniformLocation(p, k)])); gl.uniform1i(this.u.ph, 0); gl.uniform1i(this.u.ma, 1);
      this.main = document.createElement("canvas"); this.main.width = 192; this.main.height = 108; this.g = this.main.getContext("2d"); this.g.fillStyle = "#000"; this.g.fillRect(0, 0, 192, 108); gl.uniform2f(this.u.pas, 1.5 / 192, 1.5 / 108);
      const cible = this.toile.parentElement; cible.addEventListener("pointermove", (e) => { const b = this.toile.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 192, y = (e.clientY - b.top) / b.height * 108; this.toucher(x, y); });
      new ResizeObserver(() => this.taille()).observe(this.toile); this.taille();
    }
    toucher(x, y) { const g = this.g, o = this.der || { x, y }, n = Math.max(1, Math.ceil(Math.hypot(x - o.x, y - o.y) / 3)); for (let i = 1; i <= n; i++) { const a = o.x + (x - o.x) * i / n, b = o.y + (y - o.y) * i / n, r = 13, d = g.createRadialGradient(a, b, 0, a, b, r); d.addColorStop(0, "rgba(255,255,255,.34)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(a - r, b - r, 2 * r, 2 * r); } this.der = { x, y }; clearTimeout(this.fin); this.fin = setTimeout(() => (this.der = null), 160); }
    taille() { const gl = this.gl, k = Math.min(1.5, devicePixelRatio || 1), w = Math.round(this.toile.clientWidth * k), h = Math.round(this.toile.clientHeight * k); if (!w || !h) return; this.toile.width = w; this.toile.height = h; gl.viewport(0, 0, w, h); const r = w / h, i = this.im.width / this.im.height; gl.uniform2f(this.u.e, (r > i ? 1 : r / i) * 0.97, (r > i ? i / r : 1) * 0.97); }
    dessiner(t) { const gl = this.gl, g = this.g; g.fillStyle = "rgba(0,0,0,.035)"; g.fillRect(0, 0, 192, 108); gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.main); gl.uniform1f(this.u.t, t / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    async jouer() { await this.preparer(); if (!this.gl || this.actif) return; this.actif = true; const calme = matchMedia("(prefers-reduced-motion: reduce)").matches; if (calme) { this.dessiner(1500); this.actif = false; return; } const f = (t) => { if (!this.actif) return; this.dessiner(t); requestAnimationFrame(f); }; requestAnimationFrame(f); }
    arreter() { this.actif = false; }
  }
  racine.Vent = Vent;
})(window);
