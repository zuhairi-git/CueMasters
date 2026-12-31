// The city stage: one WebGL2 canvas, no libraries. Draws a mirrored pass for the water, the city in HDR,
// then bloom, light shafts and a film-like finish.
import * as S from './shaders.js';

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const ortho = (l, r, b, t, n, f) => new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
const N3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, X3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, t, up = [0, 1, 0]) => { const z = N3(e.map((v, i) => v - t[i])), x = N3(X3(up, z)), y = X3(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -D3(x, e), -D3(y, e), -D3(z, e), 1]), x, y, z }; };
const inv = m => { const o = new Float32Array(16), a = m; const b = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6], a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
  return o.set([(a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d, (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d, (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d, (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d, (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d, (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d, (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d, (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d, (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d, (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d, (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d, (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d, (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d, (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d, (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d, (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d]), o; };
export const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** Model matrix from position, heading, roll and scale. */
export const place = (x, y, z, ry = 0, rz = 0, s = 1) => { const c = Math.cos(ry), n = Math.sin(ry), a = Math.cos(rz), b = Math.sin(rz); return new Float32Array([c * a * s, b * s, -n * a * s, 0, -c * b * s, a * s, n * b * s, 0, n * s, 0, c * s, 0, x, y, z, 1]); };
export const ease = k => { k = Math.min(1, Math.max(0, k)); return 1 - Math.pow(1 - k, 4); };
export { defaults } from './defaults.js';

export class Stage {
  /** `strict` refuses a device that would draw this in software; `keep` lets the last frame be copied from the canvas. */
  constructor(canvas, { scale = 1, msaa = 4, strict = false, keep = true } = {}) {
    this.canvas = canvas; this.scale = scale;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: keep, failIfMajorPerformanceCaveat: strict });
    if (!gl) throw new Error('This device cannot draw the 3D city.');
    if (![gl.getExtension('EXT_color_buffer_float'), gl.getExtension('EXT_color_buffer_half_float')].some(Boolean)) throw new Error('This device cannot draw in high dynamic range.');
    gl.getExtension('OES_texture_float_linear'); this.msaa = msaa; this.mostSamples = (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] || 0;
    this.vaoEmpty = gl.createVertexArray(); this.progs = {};
    const P = (n, v, f) => this.progs[n] = this.compile(n, v, f);
    P('sky', S.QUAD_VS, S.SKY_FS); P('layer', S.QUAD_VS, S.LAYER_FS); P('city', S.CITY_VS, S.CITY_FS); P('water', S.WATER_VS, S.WATER_FS); P('sprite', S.SPRITE_VS, S.SPRITE_FS); P('flake', S.FLAKE_VS, S.FLAKE_FS);
    P('depth', S.SHADOW_VS, S.SHADOW_FS); P('splat', S.SPLAT_VS, S.SPLAT_FS); P('blur', S.QUAD_VS, S.BLUR_FS); P('down', S.QUAD_VS, S.DOWN_FS); P('up', S.QUAD_VS, S.UP_FS); P('rays', S.QUAD_VS, S.RAYS_FS); P('final', S.QUAD_VS, S.FINAL_FS); P('ink', S.QUAD_VS, S.INK_FS); P('zcity', S.CITY_VS, S.Z_FS); P('zwater', S.WATER_VS, S.Z_FS); P('half', S.QUAD_VS, S.HALF_FS); P('dof', S.QUAD_VS, S.DOF_FS); P('fill', S.QUAD_VS, S.FILL_FS); P('ao', S.QUAD_VS, S.AO_FS); P('streak', S.QUAD_VS, S.STREAK_FS);
    const nz = new Uint8Array(256 * 256 * 4); let sd = 1234567; for (let i = 0; i < nz.length; i++) { sd = Math.imul(sd ^ sd >>> 13, 1597334677) + 12345 | 0; nz[i] = (sd >>> 11) & 255; }
    this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, nz); this.texp(gl.LINEAR, gl.REPEAT);
    this.shadow = this.target(2048, 2048, { depthOnly: true }); this.lightT = this.target(512, 512, {}); this.heightA = this.target(512, 512, { depth: true, near: true }); this.heightB = this.target(512, 512, {}); this.heightC = this.target(512, 512, {});
    this.pointer = [0, 0]; this.look = [0, 0]; this.dyn = gl.createBuffer(); this.dynVao = this.spriteVao(this.dyn);
  }
  texp(f, w) { const gl = this.gl; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); }
  /** Starts a program compiling. Asking how it went would make the page wait, so `finish` asks later. */
  compile(name, vs, fs) {
    const gl = this.gl, p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; });
    gl.linkProgram(p); return { name, p, shaders };
  }
  finish() {
    if (this.compiled) return; this.compiled = true; const gl = this.gl;
    for (const P of Object.values(this.progs)) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error(P.name + ': ' + (P.shaders.map(o => gl.getShaderInfoLog(o)).join('') || gl.getProgramInfoLog(P.p)));
      P.shaders.forEach(o => gl.deleteShader(o)); P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), k = a.name.replace('[0]', ''); P.u[k] = { l: gl.getUniformLocation(P.p, a.name), t: a.type }; }
    }
  }
  /** Resolves once the device has compiled the shaders, leaving the page free to scroll meanwhile. */
  async ready() {
    const gl = this.gl, x = gl.getExtension('KHR_parallel_shader_compile'); if (x) while (!gl.isContextLost() && Object.values(this.progs).some(P => !gl.getProgramParameter(P.p, x.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 16));
    this.finish(); return this;
  }
  /** Hands the memory back to the device at once instead of whenever the page is tidied up. */
  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 1; }
  use(name, vals, ...more) {
    const gl = this.gl, P = this.progs[name]; gl.useProgram(P.p); let unit = 0;
    for (const set of [vals, ...more]) for (const k in set) { const u = P.u[k]; if (!u) continue; const v = set[k];
      switch (u.t) { case gl.FLOAT: gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; default: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, unit++); } }
  }
  target(w, h, { depth, depthOnly, zOnly, near, ms } = {}) {
    const gl = this.gl, f = { w, h, fb: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
    if (ms) { f.crb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, f.crb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, f.crb); f.drb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, f.drb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, f.drb); return f; }
    if (!depthOnly && !zOnly) { f.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); this.texp(near ? gl.NEAREST : gl.LINEAR, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.tex, 0); }
    if (depth || depthOnly || zOnly) { f.dt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, f.dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); this.texp(depthOnly ? gl.LINEAR : gl.NEAREST, gl.CLAMP_TO_EDGE); if (depthOnly) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, f.dt, 0); }
    if (zOnly) gl.drawBuffers([gl.NONE]);
    return f;
  }
  free(f) { const gl = this.gl; if (!f) return; gl.deleteFramebuffer(f.fb); f.tex && gl.deleteTexture(f.tex); f.dt && gl.deleteTexture(f.dt); f.crb && gl.deleteRenderbuffer(f.crb); f.drb && gl.deleteRenderbuffer(f.drb); }
  resize() {
    const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale, w = Math.max(2, Math.round(c.clientWidth * dpr)), h = Math.max(2, Math.round(c.clientHeight * dpr)); if (this.W === w && this.H === h && this.samples === this.msaa) return;
    this.samples = this.msaa; this.tick = 0;
    this.W = c.width = w; this.H = c.height = h; for (const k of ['ms', 'hdr', 'refl', 'rays', 'soft', 'half', 'dofA', 'aoA', 'aoB', 'flA', 'flB', 'skyA', 'skyB']) this.free(this[k]); (this.mips || []).forEach(m => this.free(m)); (this.ups || []).forEach(m => this.free(m));
    this.ms = this.target(w, h, { ms: Math.min(this.msaa, this.mostSamples) || 1 }); this.hdr = this.target(w, h, {}); const hw = w >> 1, hh = h >> 1; this.refl = this.target(hw, hh, { depth: true }); this.skyA = this.target(Math.ceil(w / 3), Math.ceil(h / 3), {}); this.skyB = this.target(Math.ceil(w / 6), Math.ceil(h / 6), {}); this.rays = this.target(w >> 2, h >> 2, {});
    this.mips = []; this.ups = []; let a = hw, b = hh; for (let i = 0; i < 7 && Math.min(a, b) > 4; i++) { this.mips.push(this.target(a, b, {})); this.ups.push(this.target(a, b, {})); a >>= 1; b >>= 1; } this.soft = this.target(hw, hh, {}); this.half = this.target(hw, hh, {}); this.dofA = this.target(hw, hh, {}); this.aoA = this.target(hw, hh, {}); this.aoB = this.target(hw, hh, {}); this.flA = this.target(w >> 3, h >> 3, {}); this.flB = this.target(w >> 3, h >> 3, {});
  }
  vao(data) { const gl = this.gl, v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); [[3, 0], [3, 12], [4, 24], [2, 40], [4, 48]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 64, o); }); gl.bindVertexArray(null); return { v, b, n: data.length / 16 }; }
  spriteVao(b) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return v; }
  /** Uploads a city and bakes what never changes: shadows, the pools of lamp light and the height map. */
  load(city) {
    this.finish(); const gl = this.gl; if (this.city) { const o = this.gpu; for (const p of this.city.glowParts || []) if (p.g) { gl.deleteVertexArray(p.g.v); gl.deleteBuffer(p.g.b); p.g = null; } for (const m of [o.base, o.glow, ...o.parts.map(p => p.g)]) if (m) { gl.deleteVertexArray(m.v); gl.deleteBuffer(m.b); } gl.deleteBuffer(o.sb); gl.deleteVertexArray(o.sv); }
    this.city = city; const g = this.gpu = { base: this.vao(city.mesh.data()), glow: city.glow && city.glow.n ? this.vao(city.glow.data()) : null, parts: (city.parts || []).map(p => ({ ...p, g: this.vao(p.mesh.data()) })) };
    const sp = new Float32Array(city.sprites || []); g.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.sb); gl.bufferData(gl.ARRAY_BUFFER, sp, gl.STATIC_DRAW); g.sv = this.spriteVao(g.sb); g.sn = sp.length / 8;
    const R = city.span / 2, k = N3(city.sky.uKeyDir), e = k.map(v => v * 700); e[0] += city.origin[0]; e[2] += city.origin[1]; const V = look(e, [city.origin[0], 0, city.origin[1]]); const SR = city.shadowR || R * .72; this.shadowVP = mul(ortho(-SR, SR, -SR, SR, 10, 1500), V.m);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb); gl.viewport(0, 0, 2048, 2048); gl.drawBuffers([gl.NONE]); gl.clear(gl.DEPTH_BUFFER_BIT); this.use('depth', { uVP: this.shadowVP, uModel: ID }); gl.bindVertexArray(g.base.v); gl.drawArrays(gl.TRIANGLES, 0, g.base.n);
    // Seen from straight above, z running down the texture.
    const T = new Float32Array([1 / R, 0, 0, 0, 0, 0, -.001, 0, 0, 1 / R, 0, 0, 0, 0, 0, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.heightA.fb); gl.viewport(0, 0, 512, 512); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.use('depth', { uVP: T, uModel: ID }); gl.drawArrays(gl.TRIANGLES, 0, g.base.n);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vaoEmpty); this.quad('blur', this.heightB, { uTex: this.heightA.tex, uDir: [1.4 / 512, 0] }); this.quad('blur', this.heightC, { uTex: this.heightB.tex, uDir: [0, 1.4 / 512] });
    const L = city.lights || [], ld = new Float32Array(L.length * 7); L.forEach((l, i) => ld.set([l[0], l[1], l[2], l[3], ...l[4]], i * 7)); const b = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, ld, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(0, 1); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lightT.fb); gl.viewport(0, 0, 512, 512); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.use('splat', { uSpan: city.span }); if (L.length) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); gl.disable(gl.BLEND); gl.deleteBuffer(b); gl.deleteVertexArray(va);
    this.tick = 0; this.triangles = (g.base.n + g.parts.reduce((s, p) => s + p.g.n, 0)) / 3;
  }
  quad(name, dst, ...vals) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null); gl.viewport(0, 0, dst ? dst.w : this.W, dst ? dst.h : this.H); gl.bindVertexArray(this.vaoEmpty); this.use(name, ...vals); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  /** Where the camera is at `t` seconds after arriving. */
  camera(t) {
    const c = this.city, wide = this.W / this.H, C = wide < .95 && c.tall ? { ...c.cam, ...c.tall } : wide > 1.95 && c.wide ? { ...c.cam, ...c.wide } : c.cam, k = ease(t / c.arrive), q = 1 - k, I = c.intro || {};
    const az = C.az + (I.az ?? -.7) * q + Math.sin(t * .11) * (C.sway ?? .055) + this.look[0] * .09, el = C.el + (I.el ?? .32) * q + Math.sin(t * .083 + 1) * .008 + this.look[1] * .05, ds = C.dist * (1 + (I.dist ?? .9) * q) * (1 - .035 * Math.sin(t * .061)), T = C.target.map((v, i) => v + (I.lift ? I.lift[i] * q : 0));
    const e = [T[0] + Math.sin(az) * Math.cos(el) * ds, Math.max(2.2, T[1] + Math.sin(el) * ds), T[2] + Math.cos(az) * Math.cos(el) * ds];
    let fy = C.fov; if (wide < 1 && !c.tall) fy = 2 * Math.atan(Math.tan(C.fov / 2) * Math.min(1.7, 1.25 / wide)); return { e, T, fy: fy * (1 + .12 * q) };
  }
  /** Draws one frame, waits for the graphics chip to finish it and says how many milliseconds that took. */
  time(t) { const gl = this.gl, from = performance.now(); this.render(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.probe ||= new Uint8Array(4)); return performance.now() - from; }
  /** `calm` is for a camera at rest: the clouds and the reflections are then refreshed in turn, each on every second frame. */
  render(t, { power, fade = 1, burst = -1, calm = false } = {}) {
    this.resize(); const gl = this.gl, c = this.city, g = this.gpu, W = this.W, H = this.H; for (let i = 0; i < 2; i++) this.look[i] += (this.pointer[i] - this.look[i]) * .045;
    const cam = this.camera(t), V = look(cam.e, cam.T), { lift, zoom } = { lift: W / H < .95 ? .2 : 0, zoom: 1, ...this.frame }, tall = Math.tan(cam.fy / 2) * zoom, P = persp(2 * Math.atan(tall), W / H, 1.5, 6000); P[9] = -lift; /* lifts the picture clear of what the page lays over its foot */ const VP = mul(P, V.m); const MV = V.m.slice(); for (const i of [4, 5, 6]) MV[i] = -MV[i]; const RVP = mul(P, MV), me = [cam.e[0], -cam.e[1], cam.e[2]];
    const d = new Date(), pw = power ?? Math.min(1, Math.max(0, (t - .5) / (c.arrive * .8)));
    const base = { uNoise: this.noise, uTime: t + (c.t0 || 20), uPower: pw, uClock: d.getHours() * 60 + d.getMinutes(), uCam: cam.e, uFogTint: [1, 1, 1], uFlood: [1, .9, .7], uAuroraA: [0, 0, 0, 0], uAuroraB: [0, 0, 0, 0], uCloudLit: [1, 1, 1], uCloudDark: [0, 0, 0], uCityGlow: [0, 0, 0], uKeySize: .03, uToon: 0, uSkyH: 1, uSun: 0, ...c.sky, uKeyDir: N3(c.sky.uKeyDir), uFwd: V.z.map(v => -v), uDisc: N3(c.sky.uDisc || c.sky.uKeyDir), uSunA: c.sky.uSunA || [.8, .10, .34], uSunB: c.sky.uSunB || [1, .40, .16], uHero: c.hero || [0, 0, 1e4, 1], uLens: c.lens || [260, 200, .5], uSkyCoc: c.skyBlur ?? .35 };
    base.uFocus = D3([base.uHero[0] - cam.e[0], cam.T[1] - cam.e[1], base.uHero[1] - cam.e[2]], base.uFwd);
    const mat = { uLight: this.lightT.tex, uHeight: this.heightC.tex, uShadow: this.shadow.dt, uShadowVP: this.shadowVP, uSpan: c.span, uLampH: c.lampH, uGroundY: c.groundY, uAO: c.uAO, uOrigin: [c.origin[0], 0, c.origin[1]], uLed1: [0, 0, 0], uLed2: [0, 0, 0], uLed3: [0, 0, 0], uFloodDir: N3([.42, -.42, .80]), uSway: .7, uAdd: 1, uExtra: 0, ...(c.mat || {}) };
    const frame = c.frame ? c.frame(base.uTime, t, pw) : {}; let sp = frame.sprites || []; if (burst >= 0 && c.fireworks) sp = sp.concat(fireworks(burst, c.fireworks)); if (sp.length) { gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sp), gl.DYNAMIC_DRAW); }
    const layered = c.sky.uAurora > 0 || c.sky.uCloud > 0; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const turn = calm && this.tick > 1 ? this.tick & 1 : -1; this.tick++;
    if (layered && turn !== 1) { this.quad('layer', this.skyA, base, { uInvVP: inv(VP), uMirror: 0 }); this.quad('layer', this.skyB, base, { uInvVP: this.mirrorInv(P, V), uMirror: 1 }); }
    const solids = vp => {
      this.use('zcity', base, mat, { uVP: vp, uModel: ID }); gl.bindVertexArray(g.base.v); gl.drawArrays(gl.TRIANGLES, 0, g.base.n);
      const L = this.progs.zcity.u.uModel.l; for (const p of g.parts) { const ms = p.at(base.uTime, t); gl.bindVertexArray(p.g.v); for (const m of Array.isArray(ms) ? ms : [ms]) if (m) { gl.uniformMatrix4fv(L, false, m); gl.drawArrays(gl.TRIANGLES, 0, p.g.n); } }
    };
    const pass = (vp, mirror, clip, fb, w, h) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = { uVP: vp, uClip: clip, uModel: ID, uMirror: mirror ? 1 : 0, uRight: V.x, uUp: V.y };
      // Depth first: what stands behind something else is then never lit or textured.
      if (!mirror) { gl.colorMask(false, false, false, false); solids(vp); gl.colorMask(true, true, true, true); }
      this.use('city', base, mat, u); gl.bindVertexArray(g.base.v); gl.drawArrays(gl.TRIANGLES, 0, g.base.n);
      const L = this.progs.city.u.uModel.l; for (const p of g.parts) { const ms = p.at(base.uTime, t); for (const m of Array.isArray(ms) ? ms : [ms]) { if (!m) continue; gl.uniformMatrix4fv(L, false, m); gl.bindVertexArray(p.g.v); gl.drawArrays(gl.TRIANGLES, 0, p.g.n); } }
      if (!mirror && !c.dry) { this.use('water', base, { uVP: vp, uRect: c.water.rect || [-2500, -2500, 2500, 900], uRefl: this.refl.tex, uLight: this.lightT.tex, uHeight: this.heightC.tex, uRes: [W, H], uWave: .1, uIce: 0, uWet: 0, uSpan: c.span, uReflect: .3, uDeep: [.004, .012, .02], uShoreZ: 0, uBoat: frame.boats || new Float32Array(12), ...c.water }); gl.bindVertexArray(this.vaoEmpty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.bindVertexArray(this.vaoEmpty); this.use('sky', base, { uInvVP: mirror ? this.mirrorInv(P, V) : inv(vp), uMirror: mirror ? 1 : 0, uLayer: (mirror ? this.skyB : this.skyA).tex, uFull: [w, h] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      if (g.glow) { this.use('city', base, mat, u); gl.bindVertexArray(g.glow.v); gl.drawArrays(gl.TRIANGLES, 0, g.glow.n); }
      for (const p of c.glowParts || []) { p.g ||= this.vao(p.mesh.data()); if (p.sharp && !mirror) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ZERO); this.use('city', base, mat, u); const ms = p.at(base.uTime, t); for (const m of Array.isArray(ms) ? ms : [ms]) { gl.uniformMatrix4fv(L, false, m); gl.bindVertexArray(p.g.v); gl.drawArrays(gl.TRIANGLES, 0, p.g.n); } gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); }
      if (g.sn) { this.use('sprite', base, u, { uGate: 1 }); gl.bindVertexArray(g.sv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.sn); }
      if (sp.length) { this.use('sprite', base, u, { uGate: 0 }); gl.bindVertexArray(this.dynVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sp.length / 8); }
      if (!mirror) for (const f of c.flakes || []) { this.use('flake', base, u, f); gl.bindVertexArray(this.vaoEmpty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.count); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    if (!c.dry && turn !== 0) pass(RVP, true, -.3, this.refl.fb, this.refl.w, this.refl.h);
    pass(VP, false, -50, this.ms.fb, W, H);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdr.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Depth once more by itself: at full size for ink outlines, half of it for the shading in corners.
    const zw = c.toon ? W : W >> 1, zh = c.toon ? H : H >> 1; if (!this.zb || this.zb.w !== zw || this.zb.h !== zh) { this.free(this.zb); this.zb = this.target(zw, zh, { zOnly: true }); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.zb.fb); gl.viewport(0, 0, zw, zh); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); solids(VP);
    if (!c.dry) { this.use('zwater', { uVP: VP, uRect: c.water.rect || [-2500, -2500, 2500, 900] }); gl.bindVertexArray(this.vaoEmpty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.DEPTH_TEST); const post = { uBloomAmt: .035, uExpo: 1, uSat: 1.08, uVig: .5, uBars: 0, uFlareCol: [.02, .035, .06], uContrast: .25, uLift: [0, 0, 0], uGain: [1, 1, 1], uKnee: .9, uLine: 1.5 * Math.min(W, H) / 900 + .35, uRayAmt: 0, uToon: 0, ...c.post }; if (burst >= 0) { const k = ease(burst / 1.2) * (1 - ease((burst - 13) / 2)); post.uExpo *= 1 - (c.toon ? .35 : .5) * k; } // the city dims for the show
    let src = this.hdr; this.mips.forEach((m, i) => { this.quad('down', m, { uTex: src.tex, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1, uKnee: post.uKnee }); src = m; });
    // The lens. Aperture closes a little on arrival, as a focus puller would.
    const pull = 1 + 1.1 * (1 - ease((t - .6) / (c.arrive * .95)));
    let pic = this.hdr; if (c.toon) { this.inkT ||= this.target(W, H, {}); if (this.inkT.w !== W || this.inkT.h !== H) { this.free(this.inkT); this.inkT = this.target(W, H, {}); } pic = this.inkT; this.quad('ink', pic, base, { uTex: this.hdr.tex, uDepth: this.zb.dt, uInvVP: inv(VP), uRes: [W, H], uLine: post.uLine }); }
    {
      this.quad('half', this.half, { uTex: pic.tex, uPx: [1 / W, 1 / H] }); this.quad('dof', this.dofA, { uTex: this.half.tex, uPx: [2 / W, 2 / H], uMax: (post.uBlur ?? 9) * Math.min(W, H * 1.2) / 1080 * pull, uTaps: this.taps || 44 }); this.quad('fill', this.soft, { uTex: this.dofA.tex, uPx: [2 / W, 2 / H] });
      this.quad('ao', this.aoA, { uDepth: this.zb.dt, uPx: [1 / zw, 1 / zh], uTan: [tall * W / H, tall], uNear: 1.5, uFar: 6000, uRad: post.uAoR ?? 2.2, uStr: post.uAoS ?? 1.5 }); this.quad('fill', this.aoB, { uTex: this.aoA.tex, uPx: [2 / W, 2 / H] });
      const f = this.mips[Math.min(2, this.mips.length - 1)]; this.quad('streak', this.flA, { uTex: f.tex, uStep: .0035 }); this.quad('streak', this.flB, { uTex: this.flA.tex, uStep: .014 });
    }
    let last = this.mips.length - 1, prev = this.mips[last]; for (let i = last - 1; i >= 0; i--) { this.quad('up', this.ups[i], { uTex: prev.tex, uPx: [1 / prev.w, 1 / prev.h], uGain: 1 }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.quad('up', this.ups[i], { uTex: this.mips[i].tex, uPx: [.5 / this.mips[i].w, .5 / this.mips[i].h], uGain: 1 }); gl.disable(gl.BLEND); prev = this.ups[i]; }
    const k = N3(c.sky.uKeyDir), sx = VP[0] * k[0] + VP[4] * k[1] + VP[8] * k[2], sy = VP[1] * k[0] + VP[5] * k[1] + VP[9] * k[2], sw = VP[3] * k[0] + VP[7] * k[1] + VP[11] * k[2];
    if (sw <= 0) post.uRayAmt = 0;
    if (post.uRayAmt > 0) this.quad('rays', this.rays, { uTex: this.hdr.tex, uDepth: this.zb.dt, uSun: [sx / sw * .5 + .5, sy / sw * .5 + .5] });
    this.quad('final', null, { uTex: pic.tex, uBloom: prev.tex, uSoft: this.soft.tex, uAoT: this.aoB.tex, uFlare: this.flB.tex, uRays: this.rays.tex, uRes: [W, H], uTime: t, uFade: fade, uSharp: this.scale < .98 ? .16 : .05 }, post);
  }
  mirrorInv(P, V) { const m = V.m.slice(); for (const i of [4, 5, 6]) m[i] = -m[i]; const r = mul(P, m); return inv(r); }
}

/** Rockets over the skyline when a cup is won. Every burst is worked out from its age, so nothing is stored. */
function fireworks(t, o) {
  const out = [], G = 9; const R = s => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 26; i++) {
    const start = i * .42 + R(i) * .3, a = t - start; if (a < 0 || a > 4.6) continue; const x = o.x + (R(i + 3) - .5) * o.w, y = o.y + R(i + 5) * o.h, z = o.z + (R(i + 9) - .5) * 60, c = o.colors[i % o.colors.length], up = .9;
    if (a < up) { const k = a / up, q = 1 - (1 - k) * (1 - k); for (let j = 0; j < 7; j++) { const m = Math.max(0, q - j * .025); out.push(x, 4 + (y - 4) * m, z, 1.3 - j * .12, 3 * (1 - j / 8), 2 * (1 - j / 8), 1 * (1 - j / 8), 3); } continue; }
    const b = a - up, life = Math.max(0, 1 - b / 3.4), n = 90, sp = 34 + R(i + 12) * 22; if (b < .22) out.push(x, y, z, 42, c[0] * 1.2 * (1 - b / .22), c[1] * 1.2 * (1 - b / .22), c[2] * 1.2 * (1 - b / .22), 2);
    for (let j = 0; j < n; j++) { const u = 1 - 2 * (j + .5) / n, r = Math.sqrt(1 - u * u), th = j * 2.399963, v = sp * (.86 + .14 * R(j + i * 7)), e = (1 - Math.exp(-b * 1.9)) / 1.9 * 1.7, fl = b > 1.6 ? .5 + .5 * Math.sin(b * 30 + j * 5) : 1;
      for (let q = 0; q < 3; q++) { const e2 = (1 - Math.exp(-Math.max(0, b - q * .07) * 1.9)) / 1.9 * 1.7, l = Math.pow(life, 1.7) * fl * (1 - q * .33) * 5.5; if (l < .02) continue; out.push(x + r * Math.cos(th) * v * e2, y + u * v * e2 - G * b * b * .42, z + r * Math.sin(th) * v * e2, 1.15 - q * .22, c[0] * l, c[1] * l, c[2] * l, 3); } }
  } return out;
}
