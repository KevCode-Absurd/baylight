const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const form = $('#form'), done = $('#done'), err = $('#err'), drop = $('#drop'), pick = $('#photos'), thumbs = $('#thumbs'), bays = $('#bays'), send = form.querySelector('[type=submit]');
const MODES = {
  property: ['Tell us about your property', "It takes about three minutes. Skip anything you don't know yet.", 'Send my property'],
  space: ['Tell us what you need', 'Describe the space your business is looking for, and we will look for a match.', 'Send my requirement'],
  question: ['Ask us anything', 'Leave your number and we will call you back.', 'Send my question'],
};
let photos = [], live = false;
const val = n => { const e = form.elements[n]; return (e?.value ?? '').trim(); }, digits = s => s.replace(/\D/g, ''), inr = s => Number(s).toLocaleString('en-IN');

function mode() {
  const m = val('intent'), i = Object.keys(MODES).indexOf(m); $('#list-h').textContent = MODES[m][0]; $('#list-p').textContent = MODES[m][1]; send.textContent = MODES[m][2];
  $$('.part').forEach(p => p.hidden = !p.dataset.for.split(' ').includes(m)); $$('[data-l]').forEach(s => { const o = s.dataset.l.split('|'); s.textContent = o[i] ?? o[0]; }); brief();
}
// Reads the form back as one plain sentence while it is filled in.
function brief() {
  const m = val('intent'), b = $('#brief'); b.replaceChildren(); if (m === 'question') { b.hidden = true; return; } b.hidden = false;
  const add = (s, hot) => { const n = hot ? document.createElement('mark') : document.createTextNode(s); if (hot) n.textContent = s; b.append(n); };
  const size = digits(val('size')), rent = digits(val('rent')), type = val('type').toLowerCase(), fo = val('fitout').toLowerCase(), pk = val('parking');
  add(m === 'space' ? 'Looking for ' : ''); if (size) { add(`${inr(size)} sq ft`, 1); add(' of '); } else add(m === 'space' ? (type === 'office' ? 'an ' : 'a ') : type === 'office' ? 'An ' : 'A ');
  add(type + (size ? ' space' : ''), 1); add(' in '); add([val('area'), val('city')].filter(Boolean).join(', '), 1);
  if (fo) { add(', '); add(fo, 1); } if (pk) { add(', '); add({ None: 'no parking', 'Bikes only': 'bike parking', 'Cars and bikes': digits(val('bays')) ? `parking for ${inr(digits(val('bays')))} cars` : 'car and bike parking', Trucks: 'truck loading' }[pk], 1); }
  if (rent) { add(m === 'space' ? ', up to ' : ', at '); add(`₹${inr(rent)} a month`, 1); } add('.');
  bays.hidden = pk !== 'Cars and bikes';
}
form.addEventListener('input', e => { if (['size', 'rent', 'bays'].includes(e.target.name)) { const d = digits(e.target.value).slice(0, 10); e.target.value = d ? inr(d) : ''; } e.target.removeAttribute('aria-invalid'); e.target.name === 'intent' ? mode() : brief(); });
$$('[data-intent]').forEach(a => a.addEventListener('click', () => { const r = form.querySelector(`[name=intent][value=${a.dataset.intent}]`); r.checked = true; if (a.dataset.type) form.querySelector(`[name=type][value=${a.dataset.type}]`).checked = true; if (a.dataset.city) form.elements.city.value = a.dataset.city; again(); mode(); }));

const say = s => { err.textContent = s; err.hidden = !s; };
function addPhotos(list) {
  const bad = []; for (const f of list) { if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 10485760) bad.push(f.name); else if (photos.length < 12) photos.push({ f, u: URL.createObjectURL(f) }); else bad.push(f.name); }
  say(bad.length ? `Not added: ${bad.join(', ')}. Use up to 12 JPG, PNG or WebP photos, each under 10 MB.` : ''); draw();
}
function draw() { thumbs.replaceChildren(...photos.map((p, i) => { const li = document.createElement('li'), im = new Image(), b = document.createElement('button'); im.src = p.u; im.alt = p.f.name; b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', `Remove ${p.f.name}`); b.onclick = () => { URL.revokeObjectURL(p.u); photos.splice(i, 1); draw(); }; li.append(im, b); return li; })); }
pick.onchange = () => { addPhotos(pick.files); pick.value = ''; };
for (const n of ['dragenter', 'dragover']) drop.addEventListener(n, e => { e.preventDefault(); drop.classList.add('over'); }); for (const n of ['dragleave', 'drop']) drop.addEventListener(n, e => { e.preventDefault(); drop.classList.remove('over'); }); drop.addEventListener('drop', e => addPhotos(e.dataTransfer.files));

function again() { done.hidden = true; form.hidden = false; }
done.querySelector('button').onclick = () => { again(); photos.forEach(p => URL.revokeObjectURL(p.u)); photos = []; form.reset(); draw(); mode(); form.scrollIntoView({ block: 'start' }); };
form.addEventListener('submit', async e => {
  e.preventDefault(); const n = form.elements.name, p = form.elements.phone; say('');
  const badN = !n.value.trim(), badP = !/^\+?[\d\s-]{10,16}$/.test(p.value.trim()); n.toggleAttribute('aria-invalid', badN); p.toggleAttribute('aria-invalid', badP); if (badN) n.setAttribute('aria-invalid', 'true'); if (badP) p.setAttribute('aria-invalid', 'true');
  if (badN || badP) { say(badN && badP ? 'Add your name and a phone number we can call.' : badN ? 'Add your name.' : 'Add a phone number with at least 10 digits.'); (badN ? n : p).focus(); return; }
  if (live) {
    send.disabled = true; const d = new FormData(form); d.delete('photos'); for (const k of ['size', 'rent', 'bays']) d.set(k, digits(val(k))); if (val('intent') === 'property') photos.forEach(x => d.append('photos', x.f, x.f.name));
    try { const r = await fetch(new URL('../api/enquiries', import.meta.url), { method: 'POST', body: d }), j = await r.json(); if (!r.ok) throw Error(j.error); } catch (x) { say(x instanceof TypeError ? 'We could not reach the server. Check your connection and send it again.' : x.message); return; } finally { send.disabled = false; }
  }
  const h = done.querySelector('h3'), t = done.querySelector('p'); h.textContent = live ? 'We have it' : 'That is how it will feel'; t.textContent = live ? `Thank you, ${n.value.trim()}. We will call ${p.value.trim()} to take it from here.` : 'This is a design preview, so nothing was saved or sent. On the finished site, we would now call you back.';
  form.hidden = true; done.hidden = false; done.focus(); done.scrollIntoView({ block: 'center' });
});
// GitHub Pages has no database; the closing message says so after sending.
(async () => { if (!/\.github\.io$/.test(location.hostname)) try { live = (await fetch(new URL('../api/enquiries', import.meta.url), { method: 'HEAD' })).status === 204; } catch { /* stays a preview */ } })();
mode();
