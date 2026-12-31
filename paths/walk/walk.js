// One unbroken walk. Every photograph has an open door in it, and the next photograph is what you see through the door.
import { $, $$, clamp, smooth, mix, still, glide } from '../shared/ui.js';
const ROOMS = [ // photo, doorway in the photo (left, top, right, bottom), where to look on a narrow screen
  { n: 1, d: [0.4639, 0.6415, 0.5366, 0.7908], look: [0, 0] }, { n: 2, d: [0.4648, 0.395, 0.5312, 0.5677], look: [-0.34, 0.34] }, { n: 3, d: [0.4629, 0.4288, 0.5337, 0.6467], look: [-0.37, 0.36] }, { n: 7, d: [0.4678, 0.4349, 0.5317, 0.599], look: [-0.2, 0], line: 1 },
  { n: 5, d: [0.4707, 0.467, 0.5269, 0.6528], look: [-0.34, 0.36] }, { n: 6, d: [0.4556, 0.3663, 0.5439, 0.6224], look: [-0.36, 0.35] }, { n: 7, d: [0.4678, 0.4349, 0.5317, 0.599], look: [-0.3, 0.3] }, { n: 8, d: [0.4585, 0.3125, 0.54, 0.5677], look: [-0.34, 0.34] }, { n: 9, d: null, look: [-0.3, 0.3] },
];
const N = ROOMS.length, film = $('#film'), cv = $('#view'), items = $$('#rooms li'), caps = $$('.cap'), small = Math.min(innerWidth, innerHeight) < 700 && devicePixelRatio < 2.5;
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const VS = `#version 300 es
in vec2 p; out vec2 s; void main() { s = p; gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 s; out vec4 o; uniform sampler2D A, B; uniform vec2 res, look, cur; uniform vec4 dA; uniform float warp, z, k, t, lineA, lineB, open, seen, panA, panB, have;
const float AR = 1.77778;
vec2 cover() { float a = res.x / res.y; return a > AR ? vec2(1., AR / a) : vec2(a / AR, 1.); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec3 draw(sampler2D T, vec2 u, vec3 c, float amt, vec2 at) {
  if (amt < .01) return c; vec2 e = 1.35 / vec2(2048., 1152.);
  float a = lum(texture(T, u + e * vec2(-1, -1)).rgb), b = lum(texture(T, u + e * vec2(0, -1)).rgb), d = lum(texture(T, u + e * vec2(1, -1)).rgb), f = lum(texture(T, u + e * vec2(-1, 0)).rgb), g = lum(texture(T, u + e * vec2(1, 0)).rgb), h = lum(texture(T, u + e * vec2(-1, 1)).rgb), i = lum(texture(T, u + e * vec2(0, 1)).rgb), j = lum(texture(T, u + e * vec2(1, 1)).rgb);
  float ed = length(vec2(d + 2. * g + j - a - 2. * f - h, h + 2. * i + j - a - 2. * b - d)); ed = smoothstep(.10, .62, ed);
  vec2 q = abs(fract(u * vec2(48., 27.)) - .5); float gr = smoothstep(.47, .5, max(q.x, q.y)) * .10;
  vec3 paper = mix(vec3(.90, .945, .975), vec3(.80, .88, .94), length(u - .5)); vec3 ink = mix(paper, vec3(.05, .30, .52), clamp(ed + gr, 0., 1.));
  float r = distance((u - at) * vec2(AR, 1.), vec2(0.)); float hole = smoothstep(.20, .17, r); ink = mix(ink, vec3(.05, .40, .70), smoothstep(.012, .0, abs(r - .185)) * .8);
  return mix(c, mix(ink, c, hole), amt); }
void main() {
  vec2 cv = cover(), sc = vec2(s.x, -s.y), D = (dA.xy + dA.zw) * .5, hs = (dA.zw - dA.xy) * .5;
  // Things near you move faster than the door: part zoom, part walk.
  vec2 base = vec2(.5 + panA, .5), Ds = (D - base) / cv * 2., m = sc - look * .02;
  vec2 q = m - Ds; float r = max(abs(q.x) * res.x / res.y, abs(q.y)) + 1e-4, u1 = r / z, r0 = .34, bx = r < r0 * z ? u1 : 1. / (1. / r + (1. - 1. / z) / r0); float rr = mix(u1, bx, warp);
  vec2 uA = base + (Ds + q * (rr / r)) * cv * .5 / 1.045; uA = mix(D, uA, 1.);
  vec3 a = texture(A, uA).rgb; a = draw(A, uA, a, lineA, cur);
  vec2 dd = abs(uA - D) - hs; vec2 px = fwidth(uA) + 1e-5; float ins = (1. - smoothstep(-px.x, px.x, dd.x)) * (1. - smoothstep(-px.y, px.y, dd.y)) * have;
  if (ins > .001) {
    vec2 c0 = mix(Ds, vec2(0.), open); vec2 uB = vec2(.5 + panB, .5) + (m - c0) / k * cv * .5 / 1.045; vec3 b = texture(B, clamp(1. - abs(1. - abs(uB)), .001, .999)).rgb; b = draw(B, uB, b, lineB, vec2(9.));
    vec3 light = vec3(1., .985, .95); float edge = max(dd.x / hs.x, dd.y / hs.y); b = mix(light, b, seen * smoothstep(-.0, -.35 * (1. - open) - .001, edge) + 0.); a = mix(a, b, ins); }
  float gd = length(max(dd * vec2(AR, 1.), 0.)); a += vec3(1., .95, .84) * exp(-gd * 13. / sqrt(z)) * .34 * have * (1. - open * .9) * (1. - ins) * (1. - lineA);
  o = vec4(a, 1.); }`;
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
const U = new Proxy({}, { get: (o, n) => o[n] ??= gl.getUniformLocation(pr, n) }); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
const tex = {}, ext = gl.getExtension('EXT_texture_filter_anisotropic');
async function load(n) {
  if (tex[n]) return tex[n].p; const o = tex[n] = { t: null };
  return o.p = (async () => { const b = await (await fetch(`../../img/walk/${n}${small ? '-s' : ''}.webp`)).blob(), im = await createImageBitmap(b); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA8, im.width, im.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); im.close(); o.t = t; })();
}
let W = 1, H = 1, R = 1; const size = () => { W = film.clientWidth; H = film.clientHeight; R = Math.min(devicePixelRatio || 1, 2, 2300 / Math.max(W, H)); cv.width = W * R; cv.height = H * R; gl.viewport(0, 0, cv.width, cv.height); }; addEventListener('resize', size); size();

// The row of doors is the way around.
const doors = $('#doors'), NAMES = ['Outside', 'Checked', 'Filmed', 'In 3D', 'Advertised', 'Calls', 'Visits', 'Signed', 'Full']; doors.innerHTML = NAMES.map(n => `<button aria-label="${n}" title="${n}"><i></i></button>`).join('');
let starts = []; const measure = () => { starts = items.map(l => l.offsetTop + $('#rooms').offsetTop); }; addEventListener('resize', measure); measure();
const span = i => (starts[i + 1] ?? starts[i] + H) - starts[i];
let auto = null; function walkTo(i, frac = 0.2) { const to = starts[i] + (i ? span(i) * frac : 0), from = scrollY, t0 = performance.now(), T = still ? 1 : 1200 + 900 * Math.min(4, Math.abs(i - pos)); cancelAnimationFrame(auto); const f = n => { const x = clamp((n - t0) / T), e = x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2; scrollTo(0, mix(from, to, e)); if (x < 1) auto = requestAnimationFrame(f); }; auto = requestAnimationFrame(f); }
[...doors.children].forEach((b, i) => b.onclick = () => walkTo(i)); $('#go').onclick = () => walkTo(1); for (const e of ['wheel', 'touchstart']) addEventListener(e, () => cancelAnimationFrame(auto), { passive: true });

// Looking around
const ptr = { x: 0, y: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight * 0.4 }; addEventListener('pointermove', e => { ptr.px = e.clientX; ptr.py = e.clientY; if (e.pointerType === 'mouse') { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; } });
let pos = 0, S = { i: 0, x: 0, z: 1, pan: 0 }, shotReq = null, shots = 0;
const cover = () => { const a = W / H, k = 16 / 9; return a > k ? [1, k / a] : [a / k, 1]; };
// Where a point of the photograph is on screen right now.
function at(u, v, r = ROOMS[S.i]) {
  const c = cover(), D = r.d ? [(r.d[0] + r.d[2]) / 2, (r.d[1] + r.d[3]) / 2] : [0.5, 0.5], bx = 0.5 + S.pan, Ds = [(D[0] - bx) / c[0] * 2, (D[1] - 0.5) / c[1] * 2], q = [(u - bx) * 2 / c[0] * 1.045 - Ds[0], (v - 0.5) * 2 / c[1] * 1.045 - Ds[1]], rr = Math.max(Math.abs(q[0]) * W / H, Math.abs(q[1])) + 1e-4, wp = S.i ? 0.32 : 0;
  let lo = 0, hi = 40; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, u1 = m / S.z, b = m < 0.34 * S.z ? u1 : 1 / (1 / m + (1 - 1 / S.z) / 0.34); if (mix(u1, b, wp) < rr) lo = m; else hi = m; }
  const f = lo / rr; return [((Ds[0] + q[0] * f + ptr.sx * 0.02) + 1) / 2 * W, ((Ds[1] + q[1] * f + ptr.sy * 0.02) + 1) / 2 * H];
}
// Lay a flat poster on to four corners.
function quad(el, w, h, P) {
  const [a, b, c, d] = P, dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1], n = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / n, i = (dx1 * sy - sx * dy1) / n;
  el.style.transform = `matrix3d(${(b[0] - a[0] + g * b[0]) / w},${(b[1] - a[1] + g * b[1]) / w},0,${g / w},${(d[0] - a[0] + i * d[0]) / h},${(d[1] - a[1] + i * d[1]) / h},0,${i / h},0,0,1,0,${a[0]},${a[1]},0,1)`;
}
const pa = $('#pa'), pb = $('#pb'), PA = [[81, 247], [247, 314], [247, 654], [81, 652]], PB = [[1811, 313], [1973, 248], [1973, 652], [1811, 653]], tape = $('#tape'), finder = $('#finder'), prints = $('#prints'), calls = $$('#calls li'), ink = $('#ink'), CALLS = [[0.1, 0.5], [0.22, 0.42], [0.8, 0.44], [0.86, 0.36]];
for (const im of $$('.poster img')) im.src = '../../img/walk/7-s.webp';
film.addEventListener('click', e => { if (S.i === 2 && S.x < 0.6) shotReq = [e.clientX, e.clientY - film.getBoundingClientRect().top]; });
function snap([x, y]) {
  const b = finder.offsetWidth, h = b * 1.25, c = document.createElement('canvas'); c.width = 320; c.height = 400; c.getContext('2d').drawImage(cv, clamp(x - b / 2, 0, W - b) * R, clamp(y - h / 2, 0, H - h) * R, b * R, h * R, 0, 0, 320, 400); const u = c.toDataURL('image/jpeg', 0.88), im = new Image(); im.src = u; const r = prints.getBoundingClientRect();
  im.style.setProperty('--r', ((shots++ * 37) % 13 - 6) + 'deg'); im.style.setProperty('--dx', x - r.right + 52 + 'px'); im.style.setProperty('--dy', y - r.top - 60 + 'px'); prints.append(im); while (prints.children.length > 5) prints.firstChild.remove();
  (shots % 2 ? pa : pb).querySelector('img').src = u; if (shots === 1) pb.querySelector('img').src = u; $('#adtext').textContent = 'They reach businesses that are looking for space in your city. That is your photo on the wall.'; const f = $('#flash'); f.classList.remove('go'); f.offsetWidth; f.classList.add('go');
}
let day = null, blue = null, shown = -1, t0 = performance.now();
load(1).then(() => { load(2).then(() => load(3)).then(() => load(7)).then(() => load(5)).then(() => load(6)).then(() => load(8)).then(() => load(9)); });
glide({
  target: () => { const y = scrollY; let i = 0; while (i < N - 1 && y >= starts[i + 1]) i++; return i + clamp((y - starts[i]) / span(i)); },
  step(p, time) {
    pos = p; const past = scrollY > starts[N - 1] + H * 0.55; if (past !== day) { day = past; document.body.classList.toggle('day', past); } doors.style.opacity = scrollY > starts[N - 1] + H * .1 ? 0 : ''; if (scrollY > starts[N - 1] + H * 1.1) return;
    const i = Math.min(N - 1, Math.floor(p)), x = i === N - 1 ? 0 : p - i, r = ROOMS[i], nx = ROOMS[i + 1], c = cover(), tall = W / H < 1.2, e = clamp(0.05 * x + 0.95 * smooth(0.5, 1.02, x) ** 1.25);
    ptr.sx += ((still ? 0 : ptr.x) - ptr.sx) * 0.06; ptr.sy += ((still ? 0 : ptr.y) - ptr.sy) * 0.06;
    let zEnd = 1.3; if (r.d) zEnd = Math.max(c[0] / (r.d[2] - r.d[0]), c[1] / (r.d[3] - r.d[1])) * 1.12; const breathe = still ? 0 : Math.sin(time * 0.35) * 0.006, z = Math.exp(Math.log(zEnd) * e) * (1 + breathe * (1 - e)) + (still ? 0 : 0.09 * Math.exp(-(performance.now() - t0) / 900) * (i === 0));
    const hx = (0.5 - c[0] / 2) * 0.96, pan = q => tall ? (q.look[0] * smooth(0.06, 0.24, x) * (1 - smooth(0.27, 0.45, x)) + q.look[1] * smooth(0.27, 0.45, x) * (1 - smooth(0.5, 0.64, x))) : 0; S = { i, x, z, pan: clamp(pan(r), -hx, hx) }; const drift = i === N - 1 && tall ? Math.sin(time * 0.22) * 0.3 : 0; S.pan += clamp(drift, -hx, hx);
    const A = tex[r.n], B = nx && tex[nx.n]; if (!A?.t) return; cv.style.opacity = 1;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (B?.t) || A.t);
    gl.uniform2f(U.res, W, H); gl.uniform2f(U.look, ptr.sx, ptr.sy); gl.uniform4f(U.dA, ...(r.d || [0.49, 0.49, 0.51, 0.51])); gl.uniform1f(U.z, z); gl.uniform1f(U.warp, i ? 0.32 : 0); gl.uniform1f(U.k, Math.pow(clamp(z / zEnd), 0.48)); gl.uniform1f(U.open, e); gl.uniform1f(U.seen, B?.t ? smooth(0.42, 0.7, x) : 0); gl.uniform1f(U.panA, S.pan); gl.uniform1f(U.panB, 0); gl.uniform1f(U.have, r.d ? 1 : 0);
    gl.uniform1f(U.lineA, r.line ? 1 - smooth(0.74, 0.92, x) : 0); gl.uniform1f(U.lineB, nx?.line ? 1 : 0);
    if (r.line) { const cx = still ? 0.5 : ptr.x || Math.sin(time * 0.6) * 0.6, u = 0.5 + S.pan + (tall ? Math.sin(time * 0.6) * 0.5 : cx) * c[0] * 0.5, v = 0.5 + (tall ? -0.15 : ptr.y * 0.5) * c[1]; gl.uniform2f(U.cur, u, v); } else gl.uniform2f(U.cur, 9, 9);
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (shotReq) { snap(shotReq); shotReq = null; }
    // Captions and props
    const k = i === N - 1 ? i : x < (i ? 0.56 : 0.4) ? i : -1, lead = x > 0.93 ? i + 1 : k; if (lead !== shown) { shown = lead; caps.forEach((q, n) => q.classList.toggle('on', n === lead)); }
    film.style.setProperty('--top', i === 7 ? smooth(0, .1, x) * (1 - smooth(.5, .62, x)) : 0); film.style.setProperty('--sh', r.line ? smooth(0.75, 0.95, x) * 0 : 1 - smooth(0.55, 0.8, x) * 0.7 * !!r.d); const bl = !!r.line && x < 0.9; if (bl !== blue) { blue = bl; document.body.classList.toggle('blue', bl); }
    [...doors.children].forEach((b, n) => { b.classList.toggle('now', n === i); b.firstChild.style.setProperty('--f', n < i ? 1 : n === i ? (r.d ? x : 1) : 0); });
    const vis = (n, a = 0.04, b = 0.6) => i === n ? smooth(a, a + 0.08, x) * (1 - smooth(b - 0.08, b, x)) : 0;
    { const o = vis(1, 0.06, 0.58); tape.style.opacity = o; if (o) { const a = at(0.245, 0.835), b = at(0.782, 0.835), g = smooth(0.1, 0.4, x); tape.style.transform = `translate(${a[0]}px,${a[1]}px)`; tape.style.width = b[0] - a[0] + 'px'; tape.style.setProperty('--w', g); tape.lastChild.textContent = Math.round(48 * g) + ' ft'; } }
    { const o = vis(2, 0.02, 0.6); finder.style.opacity = o; if (o) { const w = finder.offsetWidth, h = w * 1.25, tx = W < 800 ? W / 2 : ptr.px, ty = W < 800 ? H * 0.36 : ptr.py; finder.style.transform = `translate(${clamp(tx - w / 2, 0, W - w)}px,${clamp(ty - h / 2, 0, H - h)}px)`; } prints.style.opacity = i === 2 || (i === 3 && x < 0.3) ? 1 : 0; }
    { const o = vis(4, -0.1, 0.95); for (const [el, P] of [[pa, PA], [pb, PB]]) { el.style.opacity = i === 4 ? o : 0; if (i === 4) quad(el, 200, 480, P.map(q => at(q[0] / 2048, q[1] / 1152))); } }
    calls.forEach((el, n) => { const o = vis(5, 0.06 + n * 0.07, n === 3 ? 0.62 : 0.4 + n * 0.02); el.style.opacity = o * (n === 3 ? 1 : 1); if (o) { let [a, b] = at(...CALLS[n]); if (tall) { a = W * [0.3, 0.62, 0.36, 0.5][n]; b = H * [0.2, 0.27, 0.34, 0.42][n]; } const w = el.offsetWidth; el.style.transform = `translate(${clamp(a - w / 2, 12, W - w - 12)}px,${b - (1 - o) * -16}px)`; } });
    { const o = vis(7, 0.05, 0.9); ink.style.opacity = o; if (o) { const a = at(0.345, 0.822), s = Math.max(0.35, H / 1500) * S.z * (W / H > 16 / 9 ? W / H / (16 / 9) : 1); ink.style.transform = `translate(${a[0]}px,${a[1]}px) scale(${s * 0.62}) rotate(-2deg) skewX(-24deg)`; ink.style.transformOrigin = '0 0'; ink.style.setProperty('--o', 1 - smooth(0.12, 0.42, x)); } }
  },
}, 6);
window.walk = { cost(n = 60) { const b = new Uint8Array(4), a = performance.now(); for (let i = 0; i < n; i++) { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } return (performance.now() - a) / n; }, get S() { return S; }, walkTo, starts: () => starts };
