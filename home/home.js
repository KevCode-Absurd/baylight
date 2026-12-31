import * as THREE from 'three';
import { World, ROOMS, lightPane, stepPanes, clamp, smooth, mix } from './world.js';
import '../js/form.js';
import './page.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V = (x, y, z) => new THREE.Vector3(x, y, z);
const film = $('#film'), walk = $('#walk'), caps = $$('#caps>li'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SEG = [1.45, 1.25, 1.35, 1.55, 1.3, 1.45, 1.25, 1.45, 1.3, 1.5], R = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8], N = 9;
let gl = null; try { if (!still) gl = document.createElement('canvas').getContext('webgl2'); } catch { /* falls back to pictures */ }
if (!gl) document.documentElement.classList.add('flat'); else { gl.getExtension('WEBGL_lose_context')?.loseContext(); start(); }

function start() {
  const w = new World($('#view')), vh = () => film.clientHeight; let p = 0, near = 0, mx = 0, my = 0, px = -1, py = -1, touch = false, drag = 0, yaw = 0, yawTo = 0, model = null, last = 0, t0 = 0, active = -1, cam = w.cam;
  const size = () => { walk.style.height = `calc(${SEG.reduce((a, b) => a + b, 0) * 100}svh + 100svh)`; w.resize(); }; size();
  let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw || !matchMedia('(pointer:coarse)').matches) { lw = innerWidth; size(); } });
  const at = y => { let q = (y - walk.offsetTop) / vh(); for (let i = 0; i < SEG.length; i++) { if (q < SEG[i] || i === SEG.length - 1) return clamp(i + q / SEG[i], 0, SEG.length); q -= SEG[i]; } }, top = i => walk.offsetTop + SEG.slice(0, i).reduce((a, b) => a + b, 0) * vh() + (i === N ? SEG[N] * vh() * 0.96 : 0);

  /* ---------- Things that live inside the rooms ---------- */
  const board = (txt, W, H, paint) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); paint(x, txt); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }, plain = map => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, k: { value: 1 } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb * k, 1.); }' });
  const let1 = (x, s) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 720, 300); x.strokeStyle = '#7c4a22'; x.lineWidth = 16; x.strokeRect(8, 8, 704, 284); x.fillStyle = s === 'Let' ? '#1d6b45' : '#b51a55'; x.font = '178px Marcellus'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 360, 160); };
  const signs = {}; (document.fonts?.load('40px Marcellus') ?? Promise.resolve()).catch(() => {}).then(() => { signs.a = board('To let', 720, 300, let1); signs.b = board('Let', 720, 300, let1); for (const [i, k] of [[0, 'hero'], [8, 'end']]) { const r = ROOMS[i], m = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.62), plain(signs.a)); m.position.set(0, 7.1, (r.cap.z - r.D * 1) + 0.12); if (i) m.material.uniforms.k.value = 0.8; w.rooms[i].G.add(m); signs[k] = m; } });
  w.need(0).then(() => { document.documentElement.classList.add('ready'); return w.leaves(); }).then(() => { document.documentElement.classList.add('leafy'); return w.need(1); }).then(async () => { for (let i = 2; i < ROOMS.length; i++) await w.need(i); await new Promise(r => (window.requestIdleCallback ?? setTimeout)(r)); wake(); });
  let waking; const wake = () => waking ??= import('./model.js').then(m => { model = new m.Model(w.scene); model.get('office'); window.__m = model; });

  // Measuring lines
  const r1 = ROOMS[1], laser = new THREE.Group(), lm = new THREE.MeshBasicMaterial({ color: '#ff2f6e' }), beams = [0, 1, 2, 3].map(() => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lm); laser.add(b); return b; }), dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), lm), ends = [0, 1, 2, 3].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), lm); laser.add(b); return b; }); laser.add(dot); w.rooms[1].G.add(laser); const tags = $$('#tape b'), P = V(0, 1, r1.cap.z - 10), Pt = P.clone();
  function measure(t, k) {
    laser.visible = k > 0.02; $('#tape').style.opacity = k; if (!laser.visible) return; let g = px >= 0 && !touch || touch && t - tapAt < 6 ? w.ground(px, py) : null; if (!g || cam.position.z - g.z > 26 || cam.position.z - g.z < 0) g = g && cam.position.z - g.z > 26 ? V(clamp(g.x * 26 / (cam.position.z - g.z), -5, 5), 0, cam.position.z - 26) : px >= 0 && !touch ? V((px / w.W - 0.5) * 18, 0, cam.position.z - 20) : V(Math.sin(t * 0.5) * 2.6, 0, r1.cap.z - 12 - Math.sin(t * 0.37) * 3);
    Pt.set(clamp(g.x, -5.2, 5.2), 1.05, clamp(g.z, r1.zd + 2, r1.zs - 3)); P.lerp(Pt, 0.14); dot.position.copy(P); const W = r1.w, far = r1.zd, up = Math.min(r1.H, 7.6), G = smooth(0, 1, k), th = 0.028;
    const set = (i, a, b, axis, ft) => { const m = beams[i], L = a.distanceTo(b) * G; m.scale.set(th, th, th); m.scale[axis] = L; m.position.copy(a).lerp(b, G / 2); ends[i].position.copy(a).lerp(b, G); if (tags[i]) { const q = w.px(a.clone().lerp(b, i === 2 ? 0.32 : 0.6)); tags[i].style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`; tags[i].textContent = Math.round(ft * 3.281) + ' ft'; tags[i].style.visibility = q.ok && q.x > 20 && q.x < w.W - 20 ? '' : 'hidden'; } };
    set(0, P, V(-W, P.y, P.z), 'x', P.x + W); set(1, P, V(W, P.y, P.z), 'x', W - P.x); set(3, P, V(P.x, P.y, far), 'z', P.z - far); set(2, P, V(P.x, up, P.z), 'y', up);
  }

  // Posters that carry the visitor's own photograph
  const pc = document.createElement('canvas'); pc.width = 600; pc.height = 960; const pt = new THREE.CanvasTexture(pc); pt.anisotropy = 8; let shotIm = null;
  function poster() { const x = pc.getContext('2d'); x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 600, 960); x.fillStyle = '#b51a55'; x.font = '168px Marcellus'; x.fillText('To let', 34, 168); x.fillStyle = '#12303a'; x.font = '500 40px Hanken, sans-serif'; x.fillText('Bright floor in Coimbatore', 40, 240); if (shotIm) { const s = Math.max(600 / shotIm.width, 680 / shotIm.height), W = shotIm.width * s, H = shotIm.height * s; x.save(); x.beginPath(); x.rect(0, 280, 600, 680); x.clip(); x.drawImage(shotIm, (600 - W) / 2, 280 + (680 - H) / 2, W, H); x.restore(); } pt.needsUpdate = true; }
  { const im = new Image(); im.onload = () => { shotIm ??= im; poster(); }; im.src = new URL('../img/home/3-s.webp', import.meta.url); const r = ROOMS[3], G = w.rooms[3].G, m = plain(pt), un = (fx, fy, W) => { const d = W / (Math.abs(fx - 0.5) * 16 / 9); return V(Math.sign(fx - 0.5) * (W - 0.03), r.e + (r.h - fy) * d, r.cap.z - d); };
    for (const s of [0, 1]) { const q = s ? [[0.8833, 0.5686], [0.9624, 0.5651], [0.9624, 0.2161], [0.8833, 0.2734]] : [[0.0386, 0.5651], [0.1191, 0.5686], [0.1191, 0.2734], [0.0386, 0.2161]]; G.add(new THREE.Mesh(w.quad(...q.map(c => un(c[0], c[1], r.w)), 6), m)); }
    const wood = new THREE.MeshBasicMaterial({ color: '#7a4a28' }); for (const [x, d, ry] of [[-2.05, 8.1, 0.32], [2.35, 9.8, -0.34]]) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.86), m), f = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.96, 0.05), wood); b.position.set(0, 1.22, 0.032); f.position.set(0, 1.22, 0); for (const lx of [-0.5, 0.5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.05), wood); l.position.set(lx, 0.12, 0); g.add(l); } g.add(b, f); g.position.set(x, 0, r.cap.z - d); g.rotation.y = ry; G.add(g); } document.fonts?.ready.then(poster); }

  /* ---------- Camera ---------- */
  const EY = [4.5, 1.6, 2.9, 2.9, 1.6, 1.6, 1.6, 1.6, 1.6, 4.5], HZ = R.map(i => ROOMS[i].h); let S = []; const plan = () => { S = R.map(i => w.stopZ(i)); S[3] = S[2] - 1.5; S[9] = ROOMS[8].zs - 6; }; plan();
  const qa = new THREE.Quaternion(), q0 = new THREE.Quaternion(), mt = new THREE.Matrix4(), pos = V(0, 0, 0);
  function pose(p, t) {
    plan(); const i = Math.min(N, Math.floor(p)), f = p - i, e = f - 0.12 * Math.sin(2 * Math.PI * f); let z, y, h, T; const a = R[i], b = R[Math.min(N, i + 1)];
    if (i < N) { z = mix(S[i], S[i + 1], i === 0 ? mix(e, f * f, 0.25) : e); y = mix(EY[i], EY[i + 1], i === 0 ? smooth(0.1, 0.9, e) : e); h = mix(HZ[i], HZ[i + 1], e); T = mix(w.tv(a), w.tv(b), e); if (i === 0) h += 0.2 * (1 - smooth(0, 0.42, f)); }
    if (i === N - 1) { const zd = ROOMS[7].zd - 0.7; y = mix(1.6, 4.5, smooth(0, 6, zd - z)); } if (i === N) { const k = smooth(0, 0.86, f); z = mix(S[N], ROOMS[8].cap.z, k); y = 4.5; h = mix(0.54, 0.74, k); T = w.tv(8); }
    const m = smooth(2.4, 2.86, p) * (1 - smooth(3.2, 3.62, p)), s = y / 1.6; w.lean.x += ((touch ? Math.sin(t * 0.4) * 0.4 : mx) - w.lean.x) * 0.05; w.lean.y += ((touch ? 0 : my) - w.lean.y) * 0.05;
    pos.set(w.lean.x * 0.26 * s * (i === N ? 1.6 : 1), y - w.lean.y * 0.09 * s + Math.sin(p * 40) * 0.006, z); q0.identity();
    if (m > 0) { yaw += (yawTo + (touch ? Math.sin(t * 0.25) * 0.25 : mx * 0.55) - yaw) * 0.06; const c = V(0, 0.6, ROOMS[2].cap.z - 17), el = 0.72, D = mix(31, 54, w.port), o = V(Math.sin(yaw) * Math.cos(el) * D, Math.sin(el) * D, c.z + Math.cos(yaw) * Math.cos(el) * D); mt.lookAt(o, c, V(0, 1, 0)); qa.setFromRotationMatrix(mt); pos.lerp(o, m); q0.slerp(qa, m); h = mix(h, w.port > 0.5 ? 0.42 : 0.43, m); T = mix(T, 0.5, m); }
    cam.position.copy(pos); cam.quaternion.copy(q0); cam.updateMatrixWorld(); w.lens(T, h); return { m, i, f };
  }
  const inside = z => { let c = 0; while (c < 8 && z <= ROOMS[c].zd - 0.7) c++; return c; };

  /* ---------- Pointer ---------- */
  let tapAt = -9; const free = e => !e.target.closest('a,button,input,label,canvas#pen,#deed,form,.sheet'), overFilm = () => scrollY < walk.offsetTop + walk.offsetHeight - vh() * 0.4;
  addEventListener('pointermove', e => { touch = e.pointerType === 'touch'; px = e.clientX; py = e.clientY; if (!touch) { mx = px / w.W * 2 - 1; my = py / w.H * 2 - 1; } if (drag) { yawTo += (e.clientX - drag) * 0.007; drag = e.clientX; } }, { passive: true });
  addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; px = e.clientX; py = e.clientY; tapAt = now; if (free(e) && overFilm() && p > 2.6 && p < 3.4) drag = e.clientX; }, { passive: true }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => drag = 0); document.addEventListener('pointerleave', () => { px = -1; });
  addEventListener('click', e => { if (!free(e) || !overFilm()) return; if (p > 1.62 && p < 2.4) snap = true; });
  let snap = false, shots = 0; const prints = $('#prints'), finder = $('#finder');
  function photo() { snap = false; const c = document.createElement('canvas'), k = w.gl.domElement.width / w.W, b = finder.getBoundingClientRect(), f = film.getBoundingClientRect(); c.width = 480; c.height = 600; c.getContext('2d').drawImage(w.gl.domElement, (b.left - f.left) * k, (b.top - f.top) * k, b.width * k, b.height * k, 0, 0, 480, 600); shotIm = c; poster(); shots++; const el = $('#flash'); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); c.style.setProperty('--r', `${(shots * 47 % 13) - 6}deg`); prints.append(c); while (prints.children.length > 4) prints.firstChild.remove(); $('#adtext').textContent = 'That is the photo you took, on the street. The ads reach businesses looking for space in your city.'; }

  /* ---------- Words over the picture ---------- */
  const bubble = $('#say'), calls = $$('#calls li'), notes = $$('#notes li'), noteAt = notes.map(n => +n.dataset.at), doors = $('#doors'), deed = $('#deed'), auto = $('#ink path'); let hot = null, sticky = null;
  const names = ['The empty building', 'Measured', 'Filmed', 'In 3D', 'Advertised', 'Calls answered', 'Visits', 'Signed', 'Moved in', 'Let']; doors.append(...names.map((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i></i><span>${n}</span>`; b.onclick = () => jump(top(i), R[i]); return b; })); const db = [...doors.children];
  const veil = $('#veil'); window.jump = jump; async function jump(y, need) { const far = Math.abs(y - scrollY) > vh() * 1.7; if (!far) return scrollTo({ top: y, behavior: 'smooth' }); veil.classList.add('on'); await new Promise(r => setTimeout(r, 330)); scrollTo({ top: y, behavior: 'instant' }); p = at(y); if (need !== undefined) await Promise.race([w.need(need), new Promise(r => setTimeout(r, 4000))]); await new Promise(r => setTimeout(r, 90)); veil.classList.remove('on'); }
  $('#go').onclick = () => scrollTo({ top: top(1), behavior: 'smooth' });
  calls.forEach(li => li.querySelector('button').onclick = () => { const o = li.classList.contains('open'); calls.forEach(x => x.classList.remove('open')); li.classList.toggle('open', !o); });
  $$('#fits input').forEach(r => r.onchange = async () => { await wake(); model.kind = r.value; });
  // Signing
  { const pen = $('#pen'), x = pen.getContext('2d'); let on = false, lx, ly; const pt = e => { const b = pen.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * pen.width, (e.clientY - b.top) / b.height * pen.height]; };
    pen.addEventListener('pointerdown', e => { e.preventDefault(); if (!deed.classList.contains('own')) { deed.classList.add('own'); } pen.setPointerCapture(e.pointerId); on = true; [lx, ly] = pt(e); }); pen.addEventListener('pointermove', e => { if (!on) return; const [a, b] = pt(e); x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1b3fa0'; x.beginPath(); x.moveTo(lx, ly); x.lineTo(a, b); x.stroke(); lx = a; ly = b; deed.classList.add('done'); $('#deed small').textContent = 'Signed. Now, and only now, we are paid.'; }); for (const n of ['pointerup', 'pointercancel']) pen.addEventListener(n, () => on = false); }

  /* ---------- Every frame ---------- */
  let now = 0, slow = 0, frames = 0, nextGlow = 1.6; window.__w = { w, get p() { return p; }, top, jump, get ms() { return slow; } };
  function tick(ts) {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (ts - last) / 1000 || 0.016), raw = ts - last; last = ts; if (scrollY > walk.offsetTop + walk.offsetHeight) { document.body.classList.add('past'); return; } document.body.classList.toggle('past', scrollY > walk.offsetTop + walk.offsetHeight - vh() * 1.02 - 40 + vh());
    now += dt; const to = at(scrollY), d = to - p; p += window.snapTo || Math.abs(d) < 0.0002 ? d : d * (1 - Math.exp(-dt * 6.5));
    if (raw < 100) { slow += (raw - slow) * 0.03; if (++frames > 240 && slow > 25 && (w.slow ?? 1) > 0.6) { w.slow = (w.slow ?? 1) * 0.82; w.resize(); frames = 0; } }
    const { m, i, f } = pose(p, now), z = cam.position.z, c = p >= 9 ? 8 : m > 0 ? 2 : inside(z); if (c !== near) { near = c; w.need(c); w.need(c + 1); } if (p > 1.9 && p < 4) wake();
    w.gl.setClearColor(m > 0.5 ? '#d5e8f4' : c === 2 ? '#e8f1f6' : '#0d74e8'); w.rooms[2].mat.uniforms.ink.value = m; w.rooms[0].mat.uniforms.close.value = smooth(27, 14, z - ROOMS[0].zd); if (w.rooms[8].apron) w.rooms[8].apron.visible = p >= 8.98; const lit = smooth(9.12, 9.86, p); w.rooms[8].mat.uniforms.lit.value = lit;
    if (signs.end) { const k = smooth(9.5, 9.72, p); signs.end.rotation.x = k * Math.PI * 2; signs.end.material.uniforms.map.value = k > 0.25 ? signs.b : signs.a; signs.end.material.uniforms.k.value = mix(0.62, 1, lit); }
    model?.step(smooth(0.45, 1, m), dt); measure(now, smooth(0.62, 0.92, p) * (1 - smooth(1.2, 1.42, p)));
    w.pet.material.uniforms.amt.value = m > 0 ? 0 : p < 1 ? 0.12 : p > 8.6 ? 0.3 : 0.12;
    if (w.fol) for (const l of w.fol) { const a = p < 5 ? 1 : 0, k = p < 5 ? smooth(0, 0.5, p) : 1 - smooth(9.35, 9.95, p); l.m.visible = (a && p < 0.62) || (!a && l.end && p > 9.3); if (!l.m.visible) continue; const D = l.d, T = p < 5 ? w.tv(0) : w.tv(8), s = mix(1, 0.62, w.port), hz = p < 5 ? mix(0.74, 0.54, k) : mix(0.54, 0.74, 1 - k); l.m.scale.y = l.h * s; l.m.scale.x = l.h * s * l.m.material.uniforms.map.value.ar; const ex = 1 + k * 0.9; l.m.position.set(cam.position.x * 0.35 + l.sx * T * w.asp * D * ex, cam.position.y + (l.sy > 0 ? 2 * hz : 2 * (hz - 1)) * T * D * (l.sy > 0 ? 1 + k * 0.5 : 1 + k * 0.8), z - D); l.m.rotation.z = l.sx * (Math.sin(now * 0.7 + l.i) * 0.022 + Math.sin(now * 1.7 + l.i * 2) * 0.008) + w.lean.x * 0.02; l.m.material.uniforms.tint.value.set(...(p < 5 ? [1, 1, 1] : [0.62, 0.5, 0.72])); }
    if (c === 0 && w.evening) { const k = px >= 0 && (!touch || now - tapAt < 1.2) ? w.pane(px, py) : -1; if (k >= 0) { nextGlow = now + 5; for (const d of [0, 1, -1]) if ((k % 9) + d >= 0 && (k % 9) + d < 9) lightPane(k + d, d ? 1.1 : 2.6); } else if (now > nextGlow) { nextGlow = now + 0.9 + Math.random() * 0.9; lightPane(Math.floor(Math.random() * 54), 2.4); } stepPanes(dt); }
    w.render(now, { i: c, model: m, show: k => k === c || (k === c + 1 && m < 0.02), hide: k => k === 2 ? 1 - smooth(0, 0.35, m) : 1 }); if (snap) photo();

    // Captions, notices, doors
    const n = p > 9.25 ? 9 : Math.min(8, Math.round(p)); caps.forEach((el, k) => { const o = k === 9 ? smooth(9.5, 9.72, p) : k === 0 ? 1 - smooth(0.06, 0.24, p) : (p < k ? smooth(-0.13, -0.03, p - k) : 1 - smooth(0.24, 0.38, p - k)); el.style.opacity = o; el.style.visibility = o > 0.02 ? 'visible' : 'hidden'; el.style.setProperty('--y', `${((k ? k - p : -p) * (k === 9 ? 0 : 26)).toFixed(2)}px`); });
    document.body.classList.toggle('ink', m > 0.5); $('#shade').style.opacity = (1 - m) * smooth(0.6, 0.95, p) * (1 - smooth(8.5, 8.9, p)); $('#haze').style.opacity = p < 1 ? 1 - smooth(0.04, 0.26, p) : p > 9 ? smooth(9.4, 9.7, p) * 0.7 : 0;
    if (n !== active) { active = n; db.forEach((b, k) => { b.classList.toggle('on', k === n); b.classList.toggle('was', k < n); b.toggleAttribute('aria-current', k === n); if (k === n) b.setAttribute('aria-current', 'step'); }); }
    let q = -1; noteAt.forEach((v, k) => { if (p >= v) q = k; }); notes.forEach((el, k) => { const s = p > 9.3 ? 'old' : k > q ? 'next' : q - k > 2 ? 'old' : String(q - k); if (el.dataset.s !== s) el.dataset.s = s; });
    // Finder
    const fk = smooth(1.68, 1.86, p) * (1 - smooth(2.16, 2.3, p)); finder.style.opacity = fk; prints.style.opacity = smooth(1.6, 1.7, p) * (1 - smooth(2.3, 2.42, p)); if (fk > 0) { const F = finder, bw = F.offsetWidth / 2, bh = F.offsetHeight / 2, gx = px >= 0 && (!touch || now - tapAt < 8) ? px : w.W * (0.5 + Math.sin(now * 0.5) * 0.12), gy = px >= 0 && (!touch || now - tapAt < 8) ? py : w.H * (0.4 + Math.sin(now * 0.37) * 0.05); F._x = mix(F._x ?? gx, clamp(gx, bw + 8, w.W - bw - 8), 0.14); F._y = mix(F._y ?? gy, clamp(gy, bh + 80, w.H - bh - 8), 0.14); F.style.transform = `translate(${F._x - bw}px,${F._y - bh}px)`; }
    $('#fits').classList.toggle('on', p > 2.78 && p < 3.24); film.style.cursor = fk > 0.5 ? 'none' : p > 2.7 && p < 3.3 ? 'grab' : '';
    // What people say
    const h = px >= 0 && m < 0.02 && !(c === 1 && false) ? w.hit(px, py, c) : null, cur = touch ? (now - tapAt < 3.5 ? (sticky = h ?? sticky) : (sticky = null)) : h; if (cur !== hot) { if (hot) hot.on = 0; hot = cur; if (hot) { hot.on = 1; bubble.firstChild.textContent = hot.say; } } bubble.classList.toggle('on', !!hot && (hot.fade ?? 0) > 0.5); if (hot) { const s = w.px(V(hot.x, hot.h * 1.04, hot.z)); bubble.style.transform = `translate(${clamp(s.x, 120, w.W - 120)}px,${Math.max(110, s.y)}px)`; }
    // Calls
    const ck = c === 4 || c === 3; calls.forEach((li, k) => { const o = ck ? smooth(4.66 + k * 0.06, 4.76 + k * 0.06, p) * (1 - smooth(5.24, 5.36, p)) : 0; li.style.visibility = o > 0.02 ? 'visible' : 'hidden'; if (o <= 0.02) return; const who = w.rooms[4].people[k % 2], no = k < 3 ? smooth(5.04 + k * 0.03, 5.12 + k * 0.03, p) : 0; const s = w.px(V(who.x + (k % 2 ? 0.25 : -0.25), who.h, who.z)); li.style.opacity = o * (li.classList.contains('open') ? 1 : 1 - no * 0.68); const wide = w.W > 800, x = wide ? s.x + (k > 1 ? (k % 2 ? 90 : -70) : 0) : w.W * (k % 2 ? 0.62 : 0.38), y = (wide ? s.y : w.H * 0.43) - (k > 1 ? (wide ? 118 : 74) : 14) - (wide ? 0 : k % 2 ? 0 : 150); li.style.transform = `translate(${clamp(x, 130, w.W - 130)}px,${y}px) translate(-50%,-100%) scale(${mix(0.8, 1, o)})`; });
    // Paper
    const dk = smooth(6.66, 6.9, p) * (1 - smooth(7.22, 7.36, p)); deed.style.opacity = dk; deed.style.visibility = dk > 0.02 ? 'visible' : 'hidden'; deed.style.setProperty('--in', 1 - dk); if (!deed.classList.contains('own')) auto.style.strokeDashoffset = 1 - smooth(6.92, 7.2, p);
  }
  requestAnimationFrame(tick);
}
