// One floor, photographed at every stage from the same spot, so each stage can sweep into the next.
import { $, $$, clamp, smooth, mix, still, glide } from '../shared/ui.js';
const film = $('#film'), cv = $('#view'), says = $$('.say'), track = $('#track'), small = Math.min(innerWidth, innerHeight) < 700 && devicePixelRatio < 2.5;
const NAMES = ['Vacant', 'Checked', 'Filmed', 'In 3D', 'Advertised', 'Calls', 'Visits', 'Signed', 'Full'], PIC = [0, 2, 3, 1, 1, 0, 5, 6, 7], N = NAMES.length;
// Where to look at each stage: a point in the picture, where that point sits on screen, and how close. Second row is for phones.
const LOOK = [[.51, .72, .5, .69, .98], [.5, .7, .5, .665, .98], [.52, .72, .5, .69, 1.36], [.5, .7, .5, .67, .98], [.5, .7, .5, .6, 1], [.5, .7, .5, .6, 1], [.72, .74, .56, .745, 1.27], [.73, .56, .55, .69, 1.75], [.5, .7, .5, .675, .97]];
const TALL = [[.5, .72, .5, .72, 1.75], [.34, .7, .5, .7, 2.6], [.52, .7, .5, .7, 2.7], [.42, .7, .5, .7, 2.1], [.5, .7, .5, .6, 1], [.5, .7, .5, .6, 1], [.77, .74, .5, .7, 2.7], [.74, .57, .5, .68, 3.1], [.5, .7, .5, .7, 1.75]];
const G = [0.031291, -0.009135, 0.494405, -0.002504, 0.010711, 0.6842, 0.000329, -0.022901, 1], I = [84.47135, -7.003219, -36.971435, 8.739142, 99.677789, -72.520206, 0.172335, 2.284977, 1];
const pic = (x, z) => { const w = G[6] * x + G[7] * z + 1; return [(G[0] * x + G[1] * z + G[2]) / w, (G[3] * x + G[4] * z + G[5]) / w]; };
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const FS = `#version 300 es
precision highp float; in vec2 s; out vec4 o; uniform sampler2D A, B, M; uniform vec2 res, sway; uniform vec4 view, box; uniform float sweep, dir, brush, lineA, lineB, rad, dark, t, soft, lens, dim;
const mat3 I = mat3(84.47135, 8.739142, .172335, -7.003219, 99.677789, 2.284977, -36.971435, -72.520206, 1.);
vec3 sky(sampler2D T) { return textureLod(T, vec2(.03, .1), 5.).rgb; }
vec3 get(sampler2D T, vec2 u) { vec3 c = texture(T, clamp(u, .004, .996)).rgb; vec2 e = smoothstep(vec2(.0), vec2(.05, .09), u) * smoothstep(vec2(.0), vec2(.05, .03), 1. - u); return mix(sky(T), c, e.x * e.y); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec3 plan(sampler2D T, vec2 u, vec2 w, vec3 c, float k) {
  if (k < .01) return c; vec2 e = 1.2 / vec2(2048., 1152.);
  float a = lum(texture(T, u + e * vec2(-1, -1)).rgb), b = lum(texture(T, u + e * vec2(0, -1)).rgb), d = lum(texture(T, u + e * vec2(1, -1)).rgb), f = lum(texture(T, u + e * vec2(-1, 0)).rgb), g = lum(texture(T, u + e * vec2(1, 0)).rgb), h = lum(texture(T, u + e * vec2(-1, 1)).rgb), i = lum(texture(T, u + e * vec2(0, 1)).rgb), j = lum(texture(T, u + e * vec2(1, 1)).rgb);
  float ed = smoothstep(.09, .5, length(vec2(d + 2. * g + j - a - 2. * f - h, h + 2. * i + j - a - 2. * b - d)));
  vec2 q = abs(fract(w) - .5), fw = fwidth(w) * .9; float on = step(abs(w.x), 11.9) * step(abs(w.y), 6.9), gr = max(smoothstep(.5 - fw.x, .5, q.x), smoothstep(.5 - fw.y, .5, q.y)) * on;
  vec3 p = mix(sky(T), vec3(.93, .96, 1.), on * .75); p = mix(p, vec3(.09, .34, .84), clamp(gr * .3 + ed, 0., 1.)); return mix(c, p, k); }
void main() {
  vec2 px = vec2(s.x * .5 + .5, .5 - s.y * .5), P = px * res; float bx = 0.;
  if (rad >= 0.) { vec2 q = abs(P - box.xy) - box.zw + rad; bx = clamp(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - rad + .5, 0., 1.); }
  vec2 u = (px - view.xy) * view.zw; // to the picture, measured from the point of interest
  vec2 c = vec2(sway.x * (u.y - .7) * .55 + (u.x - .5) * (u.y - .7) * sway.y * .5, (u.x - .5) * sway.x * -.05); u += c;
  vec3 g = I * vec3(u, 1.); vec2 w = g.xy / g.z;
  vec3 a = get(A, u); a = plan(A, u, w, a, lineA); vec3 b = a; float m = 0., rim = 0.;
  if (sweep > .001) { float f = w.x * dir + w.y * .35 * dir; float at = mix(-17.5, 17.5, sweep); m = max(smoothstep(at + soft, at - soft, f), smoothstep(.86, 1., sweep)); rim = exp(-abs(f - at) * 1.7) * smoothstep(0., .04, sweep) * smoothstep(1., .96, sweep); b = get(B, u); b = plan(B, u, w, b, lineB); }
  if (brush > .001) { float k = texture(M, clamp(u, 0., 1.)).r; float n = smoothstep(.30, .5, k); m = n * brush; rim = (smoothstep(.2, .4, k) - smoothstep(.4, .62, k)) * .55 * brush; b = get(B, u); }
  if (lens > .001) { float f = w.x - sway.x * 0. - dim; m = smoothstep(.1, -.1, f) * lens; rim = exp(-abs(f) * 2.2) * lens; a = plan(A, u, w, get(A, u), 1.); b = get(A, u); }
  vec3 col = mix(a, b, m); float floorOn = smoothstep(13.4, 12., abs(w.x)) * smoothstep(8.4, 7., abs(w.y)); col = mix(col, vec3(.55, .76, 1.), rim * .75 * mix(.12, 1., floorOn));
  if (bx > 0.) { vec3 bg = sky(A) + (px.y - .3) * -.03; col = mix(col, bg, bx); }
  o = vec4(col, 1.); }`;
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; out vec2 s; void main() { s = p; gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); { const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }
const U = new Proxy({}, { get: (o, n) => n in o ? o[n] : o[n] = gl.getUniformLocation(pr, n) }); ['A', 'B', 'M'].forEach((n, i) => gl.uniform1i(U[n], i));
const tex = {}; const wrap = () => { for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); };
const load = n => (tex[n] ??= { p: (async () => { const im = await createImageBitmap(await (await fetch(`../../img/floor/${n}${small ? '-s' : ''}.webp`)).blob()), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, im.width, im.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); wrap(); im.close(); tex[n].t = t; })() }).p;
const bind = (u, n) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, tex[n]?.t || tex[0].t); };
// The brush: a small picture of where the pointer has been, fading slowly.
const bc = document.createElement('canvas'); bc.width = 224; bc.height = 126; const bx = bc.getContext('2d', { willReadFrequently: true }), mt = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bc); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); wrap();
function dab(x, z, r) { const [u, v] = pic(x, z), k = 1.15 + z * .035, a = u * 224, b = v * 126 - 6, R = r * 224 * k; bx.save(); bx.translate(a, b); bx.scale(1, .82); const g = bx.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.55, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); bx.fillStyle = g; bx.fillRect(-R, -R, 2 * R, 2 * R); bx.restore(); }
let W = 1, H = 1; const size = () => { W = film.clientWidth; H = film.clientHeight; const R = Math.min(devicePixelRatio || 1, 2, 2400 / Math.max(W, H)); cv.width = W * R; cv.height = H * R; gl.viewport(0, 0, cv.width, cv.height); }; addEventListener('resize', size); size();

const steps = $('#steps'); steps.innerHTML = NAMES.map(n => `<button aria-label="${n}"><span>${n}</span></button>`).join('');
const len = () => track.offsetHeight - H, HOLD = .46; let pos = 0, raf;
const walkTo = i => { const to = (i + (i ? .16 : 0)) / (N - 1 + .5) * len(), from = scrollY, a = performance.now(), T = still ? 1 : 1100 + 420 * Math.min(4, Math.abs(i - pos)); cancelAnimationFrame(raf); const f = n => { const x = clamp((n - a) / T), e = x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2; scrollTo(0, mix(from, to, e)); if (x < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
[...steps.children].forEach((b, i) => b.onclick = () => walkTo(i)); $('#go').onclick = () => walkTo(1); for (const e of ['wheel', 'touchstart']) addEventListener(e, () => cancelAnimationFrame(raf), { passive: true });

const ptr = { x: 0, sx: 0, wx: 0, wz: 0, in: 0, t: -9, px: 0, py: 0 }; let V = null;
film.addEventListener('pointermove', e => { const r = film.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; ptr.x = x / W * 2 - 1; ptr.px = x; ptr.py = y; if (!V) return; const u = (x / W - V[0]) * V[2], v = (y / H - V[1]) * V[3], w = I[6] * u + I[7] * v + 1; ptr.wx = (I[0] * u + I[1] * v + I[2]) / w; ptr.wz = (I[3] * u + I[4] * v + I[5]) / w; ptr.in = Math.abs(ptr.wx) < 14 && Math.abs(ptr.wz) < 9.5; if (ptr.in) ptr.t = performance.now() / 1000; });
const scr = (x, z, h = 0) => { const [u, v] = pic(x, z); return [(u / V[2] + V[0]) * W, ((v - h * (.085 + z * .0016)) / V[3] + V[1]) * H]; };

const dims = $$('#dims path'), dimT = $$('.dim'), cam = $('#cam'), phone = $('#phone'), calls = $$('#calls li'), deed = $('#deed'), day = $('#day'), dayIn = $('#day input'), hint = $('#hint');
let kind = 7, was = 7, swap = 1, hour = 0, hourT = 0, shown = 0, night = null, read = null, demo = 0, picked = false;
$$('#kind button').forEach(b => { b.onpointerenter = () => load(+b.dataset.k).catch(() => { }); b.onclick = async () => { const k = +b.dataset.k; if (k === kind) return; picked = true; $$('#kind button').forEach(q => q.setAttribute('aria-pressed', q === b)); await load(k); was = kind; kind = k; swap = 0; dayIn.value = 0; hourT = 0; }; });
dayIn.oninput = () => { hourT = dayIn.value / 1000; }; const move = (el, x, y) => { el.style.transform = `translate(${x}px,${y}px)`; };
load(0).then(() => load(7)).then(async () => { for (const n of [2, 3, 1, 5, 6, 8]) await load(n); });

const boxAt = tall => { const h = tall ? Math.min(H * .5, 460) : Math.min(H * .6, 620), w = h * .5; return [W * (tall ? .5 : .5), tall ? H * .66 : H * .585, w / 2, h / 2]; };
glide({
  target: () => clamp(scrollY / len()) * (N - 1 + .5),
  step(p, time, dt) {
    pos = p; const over = scrollY - len(); if ((over > H * .8) !== read) { read = over > H * .8; document.body.classList.toggle('read', read); } if (over > H * 1.05 || !tex[0]?.t) return;
    const i = Math.min(N - 1, Math.floor(p)), x = i === N - 1 ? 0 : p - i, tall = W / H < .9, e = smooth(HOLD, 1, x), L = tall ? TALL : LOOK, a = L[i], b = L[Math.min(N - 1, i + 1)], mv = smooth(HOLD - .06, .96, x), l = a.map((q, n) => mix(q, b[n], mv));
    ptr.sx += ((still ? 0 : tall ? Math.sin(time * .3) * .5 : ptr.x) - ptr.sx) * Math.min(1, dt * 3);
    // Fit the picture: as wide as the window, and never taller than the floor needs.
    let fw = Math.max(1, Math.min(1.12, H / W * 1.78 * (tall ? .56 : 1))); if (!tall && W / H > 1.9) fw = Math.max(.72, 1.9 / (W / H));
    const sc = l[4] * fw, vw = 1 / sc, vh = H / W * 16 / 9 / sc; let fx = l[0]; if (tall && (i === 0 || i === N - 1)) fx += Math.sin(time * .28) * .16 * (i === 0 ? 1 - mv : 1) * (still ? 0 : 1);
    // Phone: the picture shrinks into an advertisement and stays there while the calls come in.
    const inP = i === 3 ? smooth(HOLD, .98, x) : i === 4 || i === 5 ? 1 - (i === 5 ? smooth(HOLD, .95, x) : 0) : 0, bt = boxAt(tall); let box = [0, 0, 0, 0], rad = -1, cx = l[2], cy = l[3], z = 1;
    if (inP > .001) { const k = inP; box = [mix(W / 2, bt[0], k), mix(H / 2, bt[1], k), mix(W / 2 + 2, bt[2], k), mix(H / 2 + 2, bt[3], k)]; rad = mix(0, bt[2] * .2, k); cx = mix(cx, bt[0] / W, k); cy = mix(cy, (bt[1] - bt[3] * .06) / H, k); z = mix(1, (tall ? 1.5 : .62) , k); fx = mix(fx, .5 + Math.sin(time * .35) * .13 * (still ? 0 : 1), k); }
    V = [0, 0, vw / z, vh / z]; V[0] = cx - fx / V[2]; V[1] = cy - l[1] / V[3];
    const full = i === N - 1, sw = still ? 0 : ptr.sx * .16 * (1 - inP);
    // Hero brush
    const br = i === 0 ? 1 - smooth(HOLD - .1, HOLD + .1, x) : 0;
    if (br > 0) { bx.globalCompositeOperation = 'source-over'; bx.fillStyle = `rgba(0,0,0,${clamp(dt * .85, .012, .06)})`; bx.fillRect(0, 0, 224, 126); const idle = time - ptr.t > 2.2; demo += dt; if (idle && !still) { const q = demo * .62; dab(Math.sin(q) * 8.5, Math.sin(q * 2.13 + .6) * 3.6, .115); } else if (!idle) dab(ptr.wx, ptr.wz, .135); if (still) { bx.fillStyle = '#fff'; bx.fillRect(112, 0, 112, 126); } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bc);
      const [hx, hy] = scr(Math.sin(demo * .62) * 8.5, Math.sin(demo * 1.32 + .6) * 3.6, 2); hint.style.opacity = idle && !still && !picked && x < .1 && time > 3 ? 1 : 0; hint.textContent = tall ? 'Slide across the floor' : 'Move across the floor'; move(hint, clamp(hx - 80, 10, W - 180), hy - 40); } else hint.style.opacity = 0;
    hour += (hourT - hour) * Math.min(1, dt * 5); if (swap < 1) swap = Math.min(1, swap + dt / (still ? .01 : 1.3));
    let A = PIC[i], B = full ? 8 : PIC[i + 1], sweep = full ? 0 : e, dir = i % 2 ? -1 : 1, lineA = i === 3 ? 1 : 0, lineB = i === 2 ? 1 : 0;
    if (i === 3) { B = 1; sweep = 0; lineA = 1 - smooth(.42, .66, x); } if (i === 4) { sweep = smooth(.7, 1, x); }
    if (full) { A = kind; if (swap < 1) { A = was; B = kind; sweep = smooth(0, 1, swap); dir = 1; } else if (kind === 7) { sweep = hour; dir = -1; } }
    const drag = i === 3 && x < .42, sx3 = still ? 1 : tall || performance.now() / 1000 - ptr.t > 3 ? Math.sin(time * .55) * 9 : clamp(ptr.wx, -13, 13); ptr.l3 = (ptr.l3 ?? 0) + (sx3 - (ptr.l3 ?? 0)) * Math.min(1, dt * 6);
    bind(0, br > .001 ? 0 : A); bind(1, br > .001 ? 7 : B);
    gl.uniform2f(U.res, W, H); gl.uniform2f(U.sway, sw, 0); gl.uniform4f(U.view, V[0], V[1], V[2], V[3]); gl.uniform4f(U.box, ...box); gl.uniform1f(U.rad, rad); gl.uniform1f(U.brush, br > .001 && tex[7]?.t ? br : 0); gl.uniform1f(U.sweep, br > .001 && x < HOLD ? 0 : i === 0 ? smooth(HOLD + .1, 1, x) : sweep); gl.uniform1f(U.dir, dir); gl.uniform1f(U.lineA, lineA); gl.uniform1f(U.lineB, lineB); gl.uniform1f(U.soft, full && swap === 1 ? 5 : .16); gl.uniform1f(U.lens, drag ? smooth(0, .06, x) * (1 - smooth(.34, .42, x)) : 0); gl.uniform1f(U.dim, ptr.l3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Words and buttons
    const s = x < HOLD + .02 ? i : x > .9 ? i + 1 : -1; if (s !== shown) { shown = s; says.forEach(q => q.classList.toggle('on', +q.dataset.s === s)); } day.classList.toggle('on', kind === 7);
    [...steps.children].forEach((q, n) => { const f = n < i ? 1 : n === i && !full ? x : 0; q.style.setProperty('--f', f); q.classList.toggle('now', n === i); q.classList.toggle('was', n < i || (n === i && x > .55)); }); const nt = full && kind === 7 && hour > .55; if (nt !== night) { night = nt; document.body.classList.toggle('night', nt); }
    const vis = (n, c = .04, d = HOLD + .04) => i === n ? smooth(c, c + .06, x) * (1 - smooth(d - .06, d, x)) : 0;
    { const o = vis(1, .02), g = smooth(.04, .3, x); dims.forEach((q, n) => { q.style.opacity = o; if (!o) return; const f = n ? [scr(13.2, 7.3), scr(13.2, -7.3)] : [scr(-12, 8.4), scr(12, 8.4)]; q.setAttribute('d', `M${f[0]}L${f[1]}`); q.style.setProperty('--o', 1 - g); const t = dimT[n], m = [mix(f[0][0], f[1][0], .5), mix(f[0][1], f[1][1], .5)]; t.textContent = Math.round((n ? 46 : 79) * g) + ' ft'; move(t, clamp(m[0] - t.offsetWidth / 2, 8, W - t.offsetWidth - 8), m[1] - t.offsetHeight / 2); }); dimT.forEach(t => t.style.opacity = o); }
    { const o = vis(2, .03); cam.style.opacity = o; if (o) { const a = scr(-2.6, 3.2), b = scr(6, -3, 1.6), g = 26 - 26 * smooth(.03, .22, x); cam.style.width = b[0] - a[0] + 40 + g * 2 + 'px'; cam.style.height = a[1] - b[1] + 30 + g * 2 + 'px'; move(cam, a[0] - 20 - g, b[1] - 10 - g); } }
    { phone.style.opacity = smooth(.86, 1, inP); if (inP > .8) { phone.style.width = box[2] * 2 + 'px'; phone.style.height = box[3] * 2 + 'px'; phone.style.setProperty('--r', rad + 'px'); const ring = i === 5 && x < HOLD && !still ? Math.sin(time * 38) * 1.6 * Math.max(0, Math.sin(time * 2.4)) : 0; move(phone, box[0] - box[2] + ring, box[1] - box[3]); } }
    calls.forEach((q, n) => { const st = .02 + n * .055, o = i === 5 ? smooth(st, st + .05, x) * (1 - smooth(HOLD - .02, HOLD + .08, x)) : 0; q.style.opacity = o * (n < 4 && x > .3 ? .5 : 1); q.classList.toggle('no', n < 4 && x > .27); if (!o) return; const w = q.offsetWidth, side = n % 2 ? 1 : -1, k = 1 - (1 - smooth(st, st + .1, x)) ** 2; let X, Y; if (tall) { X = [16, W - w - 16, 16, W - w - 16, (W - w) / 2][n]; Y = bt[1] - bt[3] + [30, 90, 150, 210, 285][n]; } else { X = bt[0] + side * (bt[2] + [70, 90, 150, 60, 56][n]) - (side < 0 ? w : 0); Y = bt[1] - bt[3] * [.62, .5, .12, .02, -.42][n]; } move(q, mix(bt[0] - w / 2, X, k), mix(bt[1], Y, k) + Math.sin(time * .9 + n * 2) * 4 * (still ? 0 : 1)); });
    { const o = vis(7, .04); deed.style.opacity = o; if (o) { const a = scr(3.8, -1.2, 1.2); move(deed, clamp(a[0] - deed.offsetWidth - (tall ? -40 : 50), 14, W), a[1] - deed.offsetHeight * (tall ? -.6 : .4) + (1 - o) * 20); deed.style.setProperty('--o', 1 - smooth(.08, .34, x)); } }
  },
}, 6.5);
window.floor = { walkTo, len, at: t => scrollTo(0, t / (N - 1 + .5) * len()), get pos() { return pos; }, cost(n = 60) { const b = new Uint8Array(4), a = performance.now(); for (let i = 0; i < n; i++) { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } return (performance.now() - a) / n; } };
