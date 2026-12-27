import { PitchDetector } from "./pitchy.js";
import { STRINGS, IN_TUNE_CENTS, nearestNote, pickString, advice, PitchSmoother } from "./tuner-core.js";

const $ = (id) => document.getElementById(id);
const app = $("app");
const els = {
  note: $("note"), sub: $("sub"), advice: $("advice"), cents: $("cents"), needle: $("needle"),
  start: $("start"), error: $("error"), hint: $("hint"), strings: $("strings"),
};

// ---------- Gauge drawing ----------
const CX = 150, CY = 150, R = 126;
const MAX_CENTS = 50, MAX_DEG = 80;
const degFor = (cents) => (Math.max(-MAX_CENTS, Math.min(MAX_CENTS, cents)) / MAX_CENTS) * MAX_DEG;
const pt = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
};
function arcPath(fromDeg, toDeg, r) {
  const [x1, y1] = pt(fromDeg, r), [x2, y2] = pt(toDeg, r);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
document.querySelector(".arc").setAttribute("d", arcPath(-MAX_DEG - 4, MAX_DEG + 4, R));
$("zone").setAttribute("d", arcPath(degFor(-IN_TUNE_CENTS), degFor(IN_TUNE_CENTS), R));
const ticks = $("ticks");
for (let c = -50; c <= 50; c += 10) {
  const big = c === 0 || Math.abs(c) === 50;
  const [x1, y1] = pt(degFor(c), R - 16), [x2, y2] = pt(degFor(c), R - (big ? 32 : 26));
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("class", big ? "tick big" : "tick");
  line.setAttribute("x1", x1); line.setAttribute("y1", y1);
  line.setAttribute("x2", x2); line.setAttribute("y2", y2);
  ticks.appendChild(line);
}

// ---------- String buttons ----------
let lockedId = null;
const tuned = new Set();
const buttons = {};
for (const s of STRINGS) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "string";
  b.innerHTML = `${s.id}<small>${s.note}</small>`;
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => {
    lockedId = lockedId === s.id ? null : s.id;
    smoother.clear();
    renderStrings(lockedId);
    els.hint.textContent = lockedId
      ? `Locked to ${s.id}. Tap ${s.id} again to go back to auto.`
      : "Picks the closest string for you. Tap one to lock it.";
  });
  els.strings.appendChild(b);
  buttons[s.id] = b;
}
function renderStrings(activeId) {
  for (const s of STRINGS) {
    const b = buttons[s.id];
    b.classList.toggle("locked", lockedId === s.id);
    b.classList.toggle("active", activeId === s.id);
    b.classList.toggle("tuned", tuned.has(s.id));
    b.setAttribute("aria-pressed", String(lockedId === s.id));
  }
}
renderStrings(null);

// ---------- Needle animation ----------
let needleTarget = 0, needleNow = 0;
function animate() {
  needleNow += (needleTarget - needleNow) * 0.25;
  els.needle.setAttribute("transform", `rotate(${needleNow.toFixed(2)} ${CX} ${CY})`);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// ---------- Audio ----------
const params = new URLSearchParams(location.search);
const testTone = parseFloat(params.get("tone")); // ?tone=440 plays a silent test tone instead of the mic
const smoother = new PitchSmoother(5);
let ctx = null, analyser = null, stream = null, osc = null, detector = null, buf = null;
let running = false, loopId = 0, lastHeard = 0, inTuneSince = 0, inTuneId = null, wakeLock = null;

// Shared with automated tests.
window.tuner = { reading: null };

function showError(msg) {
  els.error.textContent = msg;
  els.error.hidden = !msg;
}

async function start() {
  showError("");
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = ctx || new AC();
    await ctx.resume();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;

    if (Number.isFinite(testTone)) {
      osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = testTone;
      osc.connect(analyser); // not connected to the speakers, so it stays silent
      osc.start();
    } else {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error("no mic"), { name: "NoMicSupport" });
      }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      ctx.createMediaStreamSource(stream).connect(analyser);
    }

    detector = PitchDetector.forFloat32Array(analyser.fftSize);
    detector.minVolumeDecibels = -50;
    buf = new Float32Array(detector.inputLength);
    running = true;
    app.dataset.state = "listening";
    els.start.textContent = "Stop";
    els.start.classList.add("stop");
    els.sub.textContent = "Listening… pluck a string";
    keepAwake();
    loop();
  } catch (err) {
    stop();
    if (err.name === "NotAllowedError" || err.name === "SecurityError") {
      showError("The mic is blocked. In Safari, tap the aA button, then Website Settings, set Microphone to Allow, and tap Start again.");
    } else if (err.name === "NotFoundError") {
      showError("No microphone was found on this device.");
    } else if (err.name === "NoMicSupport") {
      showError("This browser can't use the mic here. Try Safari or Chrome.");
    } else {
      showError("Couldn't start the mic. Tap Start to try again.");
    }
  }
}

function stop() {
  running = false;
  cancelAnimationFrame(loopId);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  try { osc?.stop(); } catch {}
  osc = null;
  ctx?.suspend();
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  smoother.clear();
  app.dataset.state = "idle";
  delete app.dataset.reading;
  els.start.textContent = "Start";
  els.start.classList.remove("stop");
  els.sub.textContent = "Tap Start, then pluck a string";
  els.advice.innerHTML = "&nbsp;";
  els.cents.innerHTML = "&nbsp;";
  needleTarget = 0;
  renderStrings(null);
}

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
}

function loop() {
  if (!running) return;
  analyser.getFloatTimeDomainData(buf);
  const [pitch, clarity] = detector.findPitch(buf, ctx.sampleRate);
  const now = performance.now();

  if (clarity > 0.9 && pitch > 150 && pitch < 1000) {
    lastHeard = now;
    show(smoother.push(pitch), now);
  } else if (now - lastHeard > 900 && app.dataset.state === "hearing") {
    // The note has died away.
    smoother.clear();
    app.dataset.state = "listening";
    delete app.dataset.reading;
    els.sub.textContent = "Listening… pluck a string";
    els.advice.innerHTML = "&nbsp;";
    els.cents.innerHTML = "&nbsp;";
    needleTarget = 0;
    inTuneId = null;
    renderStrings(lockedId);
    window.tuner.reading = null;
  }
  loopId = requestAnimationFrame(loop);
}

function show(freq, now) {
  const pick = pickString(freq, lockedId);
  const { string, cents } = pick;
  const tip = advice(cents);
  const heard = nearestNote(freq);

  app.dataset.state = "hearing";
  app.dataset.reading = tip.state;
  els.note.textContent = string.id;
  const heardName = `${heard.name}${heard.octave}`;
  els.sub.textContent = heardName === string.note
    ? `${freq.toFixed(1)} Hz · aiming for ${string.freq} Hz`
    : `Hearing ${heardName} (${freq.toFixed(0)} Hz) · aiming for ${string.note}`;
  els.advice.textContent = tip.text;
  const rounded = Math.round(cents);
  els.cents.textContent = `${rounded > 0 ? "+" : ""}${rounded} cents`;
  needleTarget = degFor(cents);

  // A string counts as tuned once it stays in the green for half a second.
  if (tip.state === "in") {
    if (inTuneId !== string.id) { inTuneId = string.id; inTuneSince = now; }
    else if (now - inTuneSince > 500) tuned.add(string.id);
  } else {
    inTuneId = null;
  }
  renderStrings(string.id);
  window.tuner.reading = { freq, string: string.id, cents, state: tip.state, heard: heardName };
}

els.start.addEventListener("click", () => (running ? stop() : start()));

// Stop listening when the page is hidden, to save battery and release the mic.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running) stop();
});

