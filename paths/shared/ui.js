// The listing form (one copy, kept on the main page) and the path switcher.
const here = new URL('.', import.meta.url), root = new URL('../../', here);
const PATHS = [['floor', 'The floor'], ['lift', 'The lift'], ['yours', 'Your building'], ['walk', 'The walk']];
let dlg, loading;
async function build() {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('sheet.css', here); const ready = new Promise(r => { css.onload = css.onerror = r; }); document.head.append(css);
  const doc = new DOMParser().parseFromString(await (await fetch(new URL('index.html', root))).text(), 'text/html'), sec = doc.querySelector('#list');
  dlg = document.createElement('dialog'); dlg.id = 'sheet'; dlg.setAttribute('aria-labelledby', 'list-h'); dlg.innerHTML = '<div class="x"><button type="button">Close</button></div>'; dlg.append(document.adoptNode(sec)); document.body.append(dlg);
  dlg.querySelector('.x button').onclick = () => dlg.close(); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  await ready; await import(new URL('js/form.js', root));
}
export async function list(fill = {}) {
  await (loading ??= build()); const f = dlg.querySelector('form');
  for (const [k, v] of Object.entries(fill)) { const e = f.elements[k]; if (!e || v === undefined) continue; if (e instanceof RadioNodeList) { const o = [...e].find(x => x.value === v); if (o) o.checked = true; } else e.value = v; }
  f.elements.intent[0].dispatchEvent(new Event('input', { bubbles: true })); for (const n of ['size', 'rent', 'bays']) if (fill[n]) f.elements[n].dispatchEvent(new Event('input', { bubbles: true }));
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
document.addEventListener('click', e => { const a = e.target.closest('[data-list]'); if (!a) return; e.preventDefault(); list(a.dataset.list ? JSON.parse(a.dataset.list) : { intent: 'property' }); });
addEventListener('pointerover', function warm(e) { if (e.target.closest?.('[data-list]')) { removeEventListener('pointerover', warm); loading ??= build(); } });
const now = location.pathname.split('/').filter(x => x && x !== 'index.html').at(-1), nav = document.createElement('nav'); nav.id = 'sw'; nav.setAttribute('aria-label', 'Compare the four paths');
nav.innerHTML = PATHS.map(([p, n], i) => `<a href="../${p}/" title="${n}" aria-label="Path ${i + 1}: ${n}"${p === now ? ' aria-current="page"' : ''}>${i + 1}</a>`).join('') + '<a class="all" href="../">All paths</a>'; document.body.append(nav);
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Scroll position that glides instead of stepping with the wheel.
export function glide(fn, k = 7) { let cur = null, last = 0; const tick = now => { requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; const to = fn.target(); if (cur === null || still || window.snapTo) cur = to; const d = to - cur; cur += Math.abs(d) < 0.0004 ? d : d * (1 - Math.exp(-k * dt)); fn.step(cur, now / 1000, dt); }; requestAnimationFrame(tick); }
