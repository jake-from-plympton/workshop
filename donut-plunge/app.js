// ===== Event details: edit these =====
// Leave a value as null to show it as "to be announced" on the page.
const EVENT = {
  date: '2027-01-01',     // New Year's Day
  time: null,             // e.g. '10:00' (24-hour, Mountain Time)
  spot: null,             // e.g. 'South Bay swim beach'
  donuts: null,           // e.g. 'A dozen of the good ones, on me'
  timeZoneOffset: '-07:00' // Mountain Standard Time in January
};

// Optional pictures. Drop a file in this folder and put its name here.
// Until then the page uses its built-in donut and waves.
// (The round badge, badge.webp, is already in the page under the title.)
const IMAGES = {
  hero: null,    // e.g. 'hero.jpg'   wide picture, shown under the badge
  footer: null   // e.g. 'footer.jpg' wavy strip at the bottom
};
// =====================================

const $ = (id) => document.getElementById(id);

function tbd(el, text) {
  el.textContent = text;
  el.classList.add('tbd');
}

function fmtTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = ((h + 11) % 12) + 1;
  return m ? `${h12}:${String(m).padStart(2, '0')} ${ampm}` : `${h12} ${ampm}`;
}

// Pictures
function addImg(file, cls, place) {
  const img = new Image();
  img.src = file; img.alt = ''; img.className = cls;
  img.onerror = () => img.remove();
  place(img);
}
if (IMAGES.hero) addImg(IMAGES.hero, 'hero-img', (i) => document.querySelector('.badge-hero').after(i));
if (IMAGES.footer) addImg(IMAGES.footer, 'footer-img', (i) => document.querySelector('footer').before(i));

// Facts
if (EVENT.time) $('when-time').textContent = fmtTime(EVENT.time);
else tbd($('when-time'), 'Time: coming soon');

if (EVENT.spot) $('where-spot').textContent = EVENT.spot;
else tbd($('where-spot'), 'Exact spot: coming soon');

if (EVENT.donuts) $('donuts').textContent = EVENT.donuts;
else $('donuts').textContent = 'Waiting for you on shore';

// Countdown: to the plunge time, or to the start of Jan 1 until a time is set
const target = new Date(`${EVENT.date}T${EVENT.time || '00:00'}:00${EVENT.timeZoneOffset}`);
if (!EVENT.time) $('countdown-label').textContent = 'New Year\u2019s Day in';

function tick() {
  let ms = target - Date.now();
  if (ms <= 0) {
    $('countdown-label').textContent = EVENT.time ? 'It\u2019s plunge time!' : 'It\u2019s Plunge Day!';
    $('clock').hidden = true;
    return;
  }
  const s = Math.floor(ms / 1000);
  $('d').textContent = Math.floor(s / 86400);
  $('h').textContent = Math.floor(s / 3600) % 24;
  $('m').textContent = Math.floor(s / 60) % 60;
  $('s').textContent = s % 60;
  setTimeout(tick, 1000 - (Date.now() % 1000));
}
tick();

// Share: phone share sheet, else copy the link
$('share').addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  const text = 'New Year\u2019s Day Donut Plunge at Horsetooth. Take a dunk, get a donut. You in? 🍩🥶';
  try {
    if (navigator.share) { await navigator.share({ title: 'The Donut Plunge', text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`);
    flash($('share'), '✓ Link copied');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    window.prompt('Copy this link:', url);
  }
});

function flash(btn, label) {
  const old = btn.textContent;
  btn.textContent = label;
  setTimeout(() => (btn.textContent = old), 2200);
}

// Calendar file, only once a time is set
if (EVENT.time) {
  const cal = $('cal');
  cal.hidden = false;
  cal.addEventListener('click', () => {
    const start = target;
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const z = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const where = ['Horsetooth Reservoir', EVENT.spot].filter(Boolean).join(', ');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Donut Plunge//EN', 'BEGIN:VEVENT',
      `UID:donut-plunge-${EVENT.date}@workshop`, `DTSTAMP:${z(new Date())}`,
      `DTSTART:${z(start)}`, `DTEND:${z(end)}`,
      'SUMMARY:Donut Plunge 🍩🥶', `LOCATION:${where.replace(/,/g, '\\,')}`,
      'DESCRIPTION:Take a dunk\\, get a donut. Bring a towel and warm layers.',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'donut-plunge.ics';
    a.click();
  });
}

// Falling sprinkles
(function sprinkles() {
  const box = document.querySelector('.sprinkles');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ff7eb6', '#ffe066', '#7ce0ff', '#9dffa4', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + 'vw';
    s.style.background = colors[i % colors.length];
    s.style.animationDuration = 7 + Math.random() * 8 + 's';
    s.style.animationDelay = -Math.random() * 15 + 's';
    s.style.transform = `rotate(${Math.random() * 180}deg)`;
    box.appendChild(s);
  }
})();

// ===== RSVP (saved in the workshop Supabase project) =====
const SB = { url: 'https://uvvszkfotfieaejosrde.supabase.co', key: 'sb_publishable_EFZcHtd1SmANdgmjLy5HSQ_8nOrAZNE' };
async function rpc(fn, body) {
  const res = await fetch(SB.url + '/rest/v1/rpc/' + fn, {
    method: 'POST', headers: { apikey: SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { /* not json */ }
  if (!res.ok) throw new Error((data && data.message) || ('HTTP ' + res.status));
  return data;
}

const CHOICES = {
  plunge: { name: 'The Plunge', line: 'You\u2019re plunging! A donut has your name on it. 🍩', tally: 'plunging', btn: 'I\u2019m plunging! 🥶' },
  warm: { name: 'Stay Warm', line: 'You\u2019re on towel duty. Your friends thank you. 🧣', tally: 'staying warm', btn: 'Count me in, warmly 🧣' },
  maybe: { name: 'Game-Time Decision', line: 'Game-time decision. We\u2019ll see you on the shore! 🤷', tally: 'deciding on the shore', btn: 'I\u2019ll decide there 🤷' }
};

function deviceId() {
  let id = null;
  try { id = localStorage.getItem('dp_device'); } catch (e) {}
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 32);
    try { localStorage.setItem('dp_device', id); } catch (e) {}
  }
  return id;
}
const DEVICE = deviceId();
const form = $('rsvp-form');
const btn = $('rsvp-btn');

function selected() { const r = form.querySelector('input[name=choice]:checked'); return r ? r.value : null; }
function syncButton() {
  const c = selected();
  form.querySelectorAll('.choice').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked));
  btn.disabled = !c;
  btn.textContent = c ? CHOICES[c].btn : 'Pick one above';
}
form.addEventListener('change', syncButton);

function showTally(c) {
  if (!c) return;
  const parts = ['plunge', 'warm', 'maybe'].filter((k) => c[k] > 0).map((k) => `${c[k]} ${CHOICES[k].tally}`);
  $('tally').textContent = parts.length ? parts.join(' · ') : 'Be the first to say you\u2019re in!';
}

function showDone(name, choice) {
  $('done-line').textContent = `${name}: ${CHOICES[choice].line}`;
  form.hidden = true;
  $('rsvp-done').hidden = false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const choice = selected();
  const name = $('name').value.trim();
  if (!choice) return;
  if (!name) { $('rsvp-msg').textContent = 'Add your name so Jake knows who\u2019s coming.'; $('name').focus(); return; }
  btn.disabled = true; $('rsvp-msg').textContent = 'Saving…';
  try {
    const counts = await rpc('dp_rsvp', { p_device: DEVICE, p_name: name, p_choice: choice });
    $('rsvp-msg').textContent = '';
    showTally(counts);
    showDone(name, choice);
  } catch (err) {
    $('rsvp-msg').textContent = 'That didn\u2019t save. Check your signal and try again.';
  } finally { syncButton(); }
});

$('rsvp-change').addEventListener('click', () => {
  $('rsvp-done').hidden = true; form.hidden = false; syncButton();
});

(async function loadRsvp() {
  try {
    const [mine, counts] = await Promise.all([rpc('dp_mine', { p_device: DEVICE }), rpc('dp_counts')]);
    showTally(counts);
    if (mine && mine.choice) {
      $('name').value = mine.name;
      const r = form.querySelector(`input[value="${mine.choice}"]`);
      if (r) r.checked = true;
      syncButton();
      showDone(mine.name, mine.choice);
    }
  } catch (e) { /* counts are a nice-to-have */ }
})();

// Host view: open the page with ?host=KEY
const HOST_KEY = new URLSearchParams(location.search).get('host');
async function loadHost() {
  try {
    const data = await rpc('dp_host', { p_key: HOST_KEY });
    const c = data.counts;
    $('host').hidden = false;
    const box = $('host-counts'); box.textContent = '';
    [['plunge', '🍩 Plunging'], ['warm', '🧣 Warm'], ['maybe', '🤷 Maybe']].forEach(([k, label]) => {
      const d = document.createElement('div');
      const b = document.createElement('b'); b.textContent = c[k];
      const sp = document.createElement('span'); sp.textContent = label;
      d.append(b, sp); box.appendChild(d);
    });
    const low = c.plunge, high = c.plunge + c.maybe;
    $('donut-plan').textContent = low === high ? `Donuts: plan for ${low}.` : `Donuts: plan for ${low} to ${high} (plungers, plus the maybes).`;
    const list = $('host-list'); list.textContent = '';
    ['plunge', 'warm', 'maybe'].forEach((k) => {
      const names = data.people.filter((p) => p.choice === k).map((p) => p.name);
      if (!names.length) return;
      const g = document.createElement('div'); g.className = 'host-group';
      const h = document.createElement('h3'); h.textContent = `${CHOICES[k].name} (${names.length})`;
      const p = document.createElement('p'); p.textContent = names.join(', ');
      g.append(h, p); list.appendChild(g);
    });
  } catch (e) { /* wrong key: show nothing */ }
}
if (HOST_KEY) { loadHost(); $('host-refresh').addEventListener('click', loadHost); }
