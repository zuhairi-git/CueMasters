// The city screen: one stage, twenty cities, an arrival flight for each and a show when the cup is won.
import { Stage, ease } from '../../src/cities/engine.js'; import { load } from './cities.js';
// World, name and country. The games won are only for show.
const places = {
  helsinki: ["premium", "Helsinki", "Finland"],
  stockholm: ["premium", "Stockholm", "Sweden"],
  copenhagen: ["premium", "Copenhagen", "Denmark"],
  berlin: ["premium", "Berlin", "Germany"],
  london: ["premium", "London", "United Kingdom"],
  sheffield: ["arena", "Sheffield", "England"],
  manila: ["arena", "Manila", "Philippines"],
  doha: ["arena", "Doha", "Qatar"],
  shanghai: ["arena", "Shanghai", "China"],
  vegas: ["arena", "Las Vegas", "United States"],
  sunnybay: ["cartoon", "Sunny Bay", "Beach Boardwalk"],
  jungle: ["cartoon", "Jellybean Jungle", "Treetop Village"],
  canyon: ["cartoon", "Cactus Canyon", "Wild West"],
  summit: ["cartoon", "Snowcone Summit", "Frosty Peaks"],
  rocket: ["cartoon", "Rocket City", "Outer Space"],
  pier: ["neon", "Pixel Pier", "Boardwalk Arcade"],
  cassette: ["neon", "Cassette Row", "Record District"],
  lanes: ["neon", "Laser Lanes", "Midnight Bowl"],
  heights: ["neon", "Hologram Heights", "Uptown"],
  mainframe: ["neon", "The Mainframe", "City Core"],
};
const info = Object.fromEntries(Object.entries(places).map(([id, [world, name, land]], i) => { const won = [10, 7, 4, 2, 0][i % 5]; return [id, { world, name, land, final: null, won, status: won === 10 ? 'Completed' : 'Unlocked', cta: 'View games' }]; }));
const ids = Object.keys(info), $ = s => document.querySelector(s), q = new URLSearchParams(location.search), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('#stage'), veil = $('#veil'); let st, id = q.get('city') || 'helsinki', t0 = 0, burstAt = -1, held = null, busy = false, scale = 1, slow = 0, last = 0;
const now = () => performance.now() / 1000;
function words() {
  const c = info[id], r = document.documentElement; r.dataset.world = c.world; $('#land').textContent = c.land; $('#name').textContent = c.name; $('#status').textContent = c.status; $('#status').dataset.s = c.status;
  $('#final').textContent = c.final ? `${c.final} · ${c.champion}` : ''; $('#count').textContent = `${c.won}/10 games cleared`; $('#pips').innerHTML = Array.from({ length: 10 }, (_, i) => `<i${i < c.won ? ' class="on"' : ''}></i>`).join('');
  $('#play').firstChild.textContent = c.cta + ' '; document.querySelectorAll('#dots button').forEach((b, i) => b.setAttribute('aria-current', ids[i] === id)); const p = $('#panel'); p.classList.remove('in'); void p.offsetWidth; p.classList.add('in');
}
/** The old city closes down to a ball and rolls away as the camera drops into the next one. */
async function go(next) {
  if (busy || next === id) return; busy = true; burstAt = -1; veil.width = canvas.width; veil.height = canvas.height; veil.getContext('2d').drawImage(canvas, 0, 0); veil.hidden = false; const dir = ids.indexOf(next) > ids.indexOf(id) ? -1 : 1; id = next; await new Promise(r => requestAnimationFrame(r)); st.load(load(id)); t0 = now(); words();
  const R = Math.hypot(innerWidth, innerHeight) / 2, b = Math.min(innerWidth, innerHeight) * .13; const a = still ? veil.animate([{ opacity: 1 }, { opacity: 0 }], 250) : veil.animate([{ clipPath: `circle(${R}px at 50% 46%)`, transform: 'none', filter: 'brightness(1)' }, { clipPath: `circle(${b}px at 50% 46%)`, transform: 'none', filter: 'brightness(1.15)', offset: .5, easing: 'cubic-bezier(.5,0,.9,.4)' }, { clipPath: `circle(${b}px at 50% 46%)`, transform: `translateX(${dir * 75}%) rotate(${dir * 300}deg)`, filter: 'brightness(1.1)' }], { duration: 1150, easing: 'cubic-bezier(.6,0,.2,1)' });
  await a.finished; veil.hidden = true; busy = false;
}
function frame() {
  const n = now(); const t = held ?? (still ? 14 : n - t0); st.render(t, { burst: burstAt < 0 ? -1 : n - burstAt });
  // Hold the frame rate: step the resolution, then the blur samples, down on slower devices.
  const ms = (n - last) * 1000; last = n; if (t > 2 && ms < 250) { slow = slow * .95 + ms * .05; if (slow > 26 && scale > .5) { scale *= .85; st.scale = scale; st.taps = 36; slow = 17; } }
  if (held === null) requestAnimationFrame(frame);
}
try {
  st = new Stage(canvas); window.stage = st; $('#dots').innerHTML = ids.map(i => `<button aria-label="${info[i].name}"></button>`).join(''); document.querySelectorAll('#dots button').forEach((b, i) => b.onclick = () => go(ids[i])); st.load(load(id)); t0 = last = now(); words();
  const step = d => go(ids[(ids.indexOf(id) + d + ids.length) % ids.length]); $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#cup').onclick = () => { burstAt = now(); }; $('#replay').onclick = () => { t0 = now(); words(); }; addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  let down = null; canvas.onpointerdown = e => { down = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }; canvas.onpointermove = e => { st.pointer = [(e.clientX / innerWidth - .5) * 2, (e.clientY / innerHeight - .5) * 2]; }; canvas.onpointerup = e => { if (down && Math.abs(e.clientX - down[0]) > 60) step(e.clientX < down[0] ? 1 : -1); down = null; };
  addEventListener('deviceorientation', e => { if (e.gamma !== null) st.pointer = [Math.max(-1, Math.min(1, e.gamma / 28)), Math.max(-1, Math.min(1, (e.beta - 45) / 28))]; });
  window.hold = (t, o = {}) => { held = t; if (o.city && o.city !== id) { id = o.city; st.load(load(id)); words(); } st.look = [0, 0]; st.pointer = [0, 0]; if (o.scale) st.scale = o.scale; $('#panel').getAnimations({ subtree: true }).forEach(a => a.finish()); st.render(t, o); };
  frame();
} catch (e) { document.body.classList.add('failed'); $('#name').textContent = 'This device cannot draw the 3D cities'; console.error(e); }
