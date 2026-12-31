import { Stage } from '../../src/cities/engine.js'; import { cities, load } from './cities.js';
const q = new URLSearchParams(location.search), st = new Stage(document.getElementById('c'), { scale: Number(q.get('scale') || 1) });
window.stage = st; window.use = id => { const t0 = performance.now(); st.load(load(id)); return JSON.stringify({ id, ms: Math.round(performance.now() - t0), tris: Math.round(st.triangles) }); };
window.at = (t, o = {}) => { st.look = [o.lx || 0, o.ly || 0]; st.pointer = [...st.look]; st.frame = o.frame; st.render(t, o); st.gl.finish(); return st.gl.getError(); };
window.bench = async (n = 90) => { const g = st.gl, px = new Uint8Array(4); st.render(9); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < n; i++) { st.render(9 + i / 60); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return ((performance.now() - t0) / n).toFixed(1) + ' ms at ' + st.W + 'x' + st.H; };
