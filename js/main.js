import { clamp, smooth, mix } from './kit.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const storyEnd = () => $('#empty').offsetTop, header = $('#top'), veil = $$('.veil'), dusk = $('#dusk'), lows = $$('.low'), rail = $('#rail'), marks = $('#marks'), explore = $('#explore'), scenes = $$('[data-scene]'), steps = $$('[data-step]');

steps.forEach(s => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = s.dataset.step; b.onclick = () => s.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); li.append(b); rail.append(li); });

// Labels that sit on the model
const el = (html, id, cls) => { const d = document.createElement('div'); d.innerHTML = html; if (id) d.id = id; if (cls) d.className = cls; marks.append(d); return d; };
const tags = [
  [2, 0, 0, 8.3, '24 m', 'dim'], [2, 13.6, 0, 0, '14 m', 'dim'], [2, 0, 0, 0, '3,600 sq ft', 'dim'],
  [3, 2.6, 1.2, 7.4, '<i></i>Access'], [3, -11.2, 1.4, -5, '<i></i>Power'], [3, 9, 1.2, -3.5, '<i></i>Floor area'], [3, 11, 0.6, 13, '<i></i>Parking'],
  [7, 0, 0, 0, '<i></i>Right size', '', 2], [7, 0, 0, 0, '<i></i>Right budget', '', 4], [7, 0, 0, 0, '<i></i>Ready to move', '', 9],
].map(([s, x, y, z, h, c = '', who]) => ({ s, x, y, z, who, e: el(h, '', 'tag ' + c) }));
const finder = el('<img src="img/empty.webp" alt=""><div id="flash"></div>', 'finder'), phone = el('<div><small>Vacant to Signed<span>Sponsored</span></small><img src="img/fitted.webp" alt=""><b>Office to let, Coimbatore</b><p>3,600 sq ft with parking</p><em>Walk through in 3D</em></div>', 'phone');
const deed = el('<b>Lease agreement</b><u></u><u></u><u style="width:62%"></u><svg viewBox="0 0 170 56"><path pathLength="1" d="M6 40C18 10 30 4 30 18S14 52 26 44s16-24 24-22-8 20 2 19 10-16 17-15-4 17 5 14 8-13 14-13 0 14 8 12 18-34 24-34-12 36-2 35 20-20 44-22"/></svg><span>Signed</span>', 'deed');

let W = innerWidth, H = innerHeight, world, raw = 0, t = 0, centres = [], shotDone = false, lastDraw = 0, slow = 0, frames = 0, px = 0, py = 0;
const place = (e, x, y, o) => { e.style.opacity = o; e.style.visibility = o > 0.01 ? 'visible' : 'hidden'; if (o > 0.01) e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; };
const near = (s, a = 0.22, b = 0.46) => 1 - smooth(a, b, Math.abs(t - s));

function measure() { W = $('#stage').clientWidth; H = $('#stage').clientHeight; centres = scenes.map(s => s.classList.contains('hero') && !s.classList.contains('end') ? 0 : s.offsetTop + (s.offsetParent === document.body ? 0 : s.offsetParent.offsetTop) + s.offsetHeight / 2 - innerHeight / 2); world?.resize(W, H); }
function scrollScene() { const y = scrollY; let i = 0; while (i < centres.length - 2 && y > centres[i + 1]) i++; raw = i + clamp((y - centres[i]) / (centres[i + 1] - centres[i])); }

function overlay() {
  const tall = W < 800;
  for (const g of tags) {
    let o = near(g.s), p = g; if (g.who !== undefined) { o = smooth(7.16, 7.3, t) * (1 - smooth(7.4, 7.5, t)); p = world.people[g.who].position; }
    if (!o) { place(g.e, 0, 0, 0); continue; }
    const [x, y] = world.project(p.x, g.who !== undefined ? 2.1 : g.y, p.z); place(g.e, x, y - (g.e.classList.contains('dim') ? 0 : 38), o);
  }
  const f = near(4), w = tall ? W * 0.86 : W * 0.5, h = tall ? H * 0.36 : H * 0.62;
  finder.style.width = w + 'px'; finder.style.height = h + 'px'; place(finder, tall ? W / 2 : W * 0.33, tall ? H * 0.33 : H * 0.5, f);
  $('#flash').style.opacity = smooth(3.72, 3.76, t) * (1 - smooth(3.77, 3.88, t)); finder.firstChild.style.cssText = `opacity:${smooth(3.75, 3.765, t)};object-position:${mix(20, 85, clamp((t - 3.75) / 0.7))}% 50%`;
  const a = near(6), r = tall ? [W * 0.5, H * 0.31] : [W * 0.3, H * 0.5]; place(phone, r[0], r[1] + (1 - a) * 70, a);
  const d = smooth(8.86, 9.0, t) * (1 - smooth(9.2, 9.42, t)); place(deed, tall ? W * 0.68 : W * 0.83, (tall ? H * 0.2 : H * 0.28) + (1 - d) * 40, d); deed.style.setProperty('--s', 1 - smooth(8.92, 9.16, t));
}
function railState() {
  const on = t > 1.5 && t < 9.55 && scrollY < storyEnd() - H * 0.9; rail.classList.toggle('on', on); if (!on) return;
  [...rail.children].forEach((li, i) => { const s = i + 2; li.className = Math.round(t) === s ? 'now' : t > s ? 'past' : ''; li.style.setProperty('--p', clamp(t - s + 1) * 100 + '%'); });
}

// Explorer: drag to turn, slide to fit out
const orbit = $('#orbit'), fill = $('#fill'), aim = { yaw: 0.55, pitch: 0.68, vy: 0.0, fill: 0 }; let look = '3d', held = null, touched = false;
const setFill = () => { fill.style.setProperty('--v', fill.value + '%'); aim.fill = mix(-13, 13, fill.value / 100); }; fill.oninput = () => { touched = true; setFill(); }; setFill();
$$('[name=fit]').forEach(i => i.onchange = () => { if (!world) return; world.fit(i.value); world.view.fit = i.value; world.view.fill = -13; if (+fill.value < 30) { fill.value = 100; setFill(); } });
$$('[name=look]').forEach(i => i.onchange = () => { look = i.value; explore.classList.toggle('inside', look === 'in'); if (world) world.view.look = look; if (look === 'in') { aim.yaw = 0.35; aim.pitch = 0.05; fill.value = 100; setFill(); } else if (look === '3d') { aim.yaw = 0.55; aim.pitch = 0.68; } world && Object.assign(world.view, { yaw: aim.yaw, pitch: aim.pitch }); });
orbit.onpointerdown = e => { held = [e.clientX, e.clientY]; touched = true; orbit.setPointerCapture(e.pointerId); };
orbit.onpointermove = e => { if (!held) return; const s = look === 'in' ? 0.0032 : -0.0062; aim.yaw += (e.clientX - held[0]) * s * (look === 'in' ? -1 : 1); if (e.pointerType !== 'touch') aim.pitch = clamp(aim.pitch + (e.clientY - held[1]) * (look === 'in' ? -0.0026 : 0.0045), look === 'in' ? -0.5 : 0.25, look === 'in' ? 0.6 : 1.3); held = [e.clientX, e.clientY]; };
orbit.onpointerup = orbit.onpointercancel = () => held = null;
orbit.onkeydown = e => { const k = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); touched = true; aim.yaw += k[0]; aim.pitch = clamp(aim.pitch + k[1], look === 'in' ? -0.5 : 0.25, 1.3); };

// The menu turns solid over white sections. Photographs move a little slower than the page.
const sheets = $$('.sheet, #cities > p'), empty = $('#empty'), cityPics = $$('.city img');
function onScroll() {
  header.classList.toggle('solid', sheets.some(s => { const b = s.getBoundingClientRect(); return b.top < 44 && b.bottom > 44; }));
  const b = empty.getBoundingClientRect(), p = clamp(-b.top / (b.height - innerHeight));
  if (b.top < innerHeight && b.bottom > 0) { const w = smooth(0.3, 0.8, p); empty.style.setProperty('--w', w * 100 + '%'); empty.style.setProperty('--e', w > 0.002 && w < 0.998 ? 1 : 0); if (!calm) empty.style.setProperty('--z', 1.1 - 0.1 * clamp((innerHeight - b.top) / (b.height + innerHeight))); bill(w > 0.55); }
  if (!calm) for (const i of cityPics) { const c = i.parentElement.getBoundingClientRect(); if (c.top < innerHeight && c.bottom > 0) i.style.setProperty('--y', ((c.top + c.height / 2) / innerHeight - 0.5) * -c.height * 0.09 + 'px'); }
}
addEventListener('scroll', onScroll, { passive: true });

// What an empty floor costs, worked out from the owner's own numbers
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN'), rent = $('#c-rent'), mon = $('#c-mon'), sum = $('#c-sum'); let isLet = false, shown = 360000, goal = 360000, roll = 0;
function count() { shown += (goal - shown) * 0.16; if (Math.abs(goal - shown) < 50 || calm) shown = goal; sum.textContent = inr(shown); roll = shown === goal ? 0 : requestAnimationFrame(count); }
function sums() { for (const r of [rent, mon]) r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min) * 100 + '%'); $('#o-rent').textContent = inr(+rent.value); $('#o-mon').textContent = mon.value; goal = isLet ? +rent.value : rent.value * mon.value; roll ||= requestAnimationFrame(count); }
function bill(on) { if (on === isLet) return; isLet = on; $('#em-h').textContent = on ? 'The same floor, once it is let' : 'What is an empty floor costing you?'; $('#c-say').textContent = on ? 'coming in, every month' : 'in rent you have not earned'; mon.closest('label').style.opacity = on ? 0.35 : 1; sums(); }
rent.oninput = mon.oninput = sums; sums();

const panels = $$('.panels li');
for (const li of panels) { const b = li.querySelector('button'), open = () => panels.forEach(o => { o.classList.toggle('on', o === li); o.querySelector('button').setAttribute('aria-expanded', o === li); }); b.onclick = open; b.onpointerenter = e => { if (e.pointerType === 'mouse') open(); }; }
onScroll();
addEventListener('resize', measure);
if (matchMedia('(hover: hover)').matches && !calm) addEventListener('pointermove', e => { px = e.clientX / W - 0.5; py = e.clientY / H - 0.5; }, { passive: true });

let prev = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.12, (now - prev) / 1000), gap = now - prev; prev = now;
  const ex = explore.getBoundingClientRect(), inEx = ex.top < H && ex.bottom > 0, inStory = scrollY < storyEnd();
  if (!inEx && !inStory) return;
  scrollScene(); const k = calm ? 1 : 1 - Math.exp(-dt * 7), v = world.view; const moving = Math.abs(raw - t) > 0.0005 || held; t += (raw - t) * k;
  v.t = t; v.px += (px - v.px) * k * 0.4; v.py += (py - v.py) * k * 0.4; v.mode = inEx && !inStory ? 'explore' : 'story';
  if (v.mode === 'explore') { if (!touched && !calm && look === '3d') aim.yaw -= dt * 0.05; v.yaw += (aim.yaw - v.yaw) * k; v.pitch += (aim.pitch - v.pitch) * k; v.fill += (aim.fill - v.fill) * (calm ? 1 : 1 - Math.exp(-dt * 4)); }
  // Settle to a gentler rate when nothing is moving.
  if (!moving && v.mode === 'story' && now - lastDraw < 30) return; if (calm && !moving && now - lastDraw < 250) return; lastDraw = now;
  world.render(now / 1000);
  const sd = v.mode === 'story' && W >= 800 ? world.side : 0; veil[0].style.opacity = clamp(sd); veil[1].style.opacity = clamp(-sd);
  dusk.style.display = v.mode === 'story' ? '' : 'none';
  if (v.mode === 'story') { const a = 1 - smooth(0.03, 0.2, t), b = smooth(9.72, 9.95, t); dusk.style.opacity = Math.max(a, b); lows[0].style.setProperty('--o', a); lows[1].style.setProperty('--o', b); overlay(); railState(); marks.style.visibility = ''; } else { marks.style.visibility = 'hidden'; rail.classList.remove('on'); }
  if (moving && gap < 200 && document.visibilityState === 'visible') { frames++; if (gap > 30) slow++; if (frames >= 45) { if (slow > 27) world.ease(); frames = slow = 0; } }
}

async function begin() {
  try {
    const { createScene } = await import('./scene.js'); await document.fonts.load('400 40px Newsreader');
    world = createScene($('#view'), { small: Math.min(innerWidth, innerHeight) < 700, still: calm });
  } catch (e) { console.warn('3D view unavailable', e); document.body.classList.add('flat'); marks.remove(); explore.hidden = true; rail.remove(); return; }
  measure(); scrollScene(); t = raw; world.view.t = t;
  let up = null; const pics = () => { const n = W / H < 0.8; if (n === up) return; const first = up === null; up = n; const s = n ? '-p' : ''; setTimeout(() => world.photo(10, `img/gold${s}.webp`, n), first ? 1200 : 0); return world.photo(0, `img/dawn${s}.webp`, n); };
  await pics(); addEventListener('resize', pics);
  world.view.fit = $('[name=fit]:checked').value; world.render(0); document.body.classList.add('ready'); requestAnimationFrame(frame);
  // Prepare the other three fit-outs while the reader is still on the first screens.
  const rest = ['showroom', 'warehouse', 'factory'], idle = window.requestIdleCallback || (f => setTimeout(f, 400)); const go = () => { const n = rest.shift(); if (n) { world.fit(n); idle(go); } }; setTimeout(() => idle(go), 2500);
  document.fonts.ready.then(measure); new ResizeObserver(measure).observe(document.querySelector('main')); window.baylight = world;
}
begin();
