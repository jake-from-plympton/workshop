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
const IMAGES = {
  hero: null,    // e.g. 'hero.jpg'   wide picture under the title (replaces the dunking donut)
  badge: null,   // e.g. 'badge.png'  small round badge above the title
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
if (IMAGES.badge) addImg(IMAGES.badge, 'badge-img', (i) => document.querySelector('.hero').prepend(i));
if (IMAGES.hero) {
  document.querySelector('.donut-stage').hidden = true;
  addImg(IMAGES.hero, 'hero-img', (i) => document.querySelector('.tagline').after(i));
}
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
