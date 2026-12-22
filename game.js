/* The Two Trees: The Rematch
   A tiny, fully rigged chase game. No build step, no backend, no trackers.

   ==================================================================
   CONTENT: edit these lists to change the jokes.
   ================================================================== */
const CONTENT = {
  // Jared's taunt texts (first one is always the summit text)
  taunts: [
    "Texting you from the top of Tree #2. Already beat your lap time. Still have the whole loop to go. Ruthless.",
    "Look behind you 👀",
    "Perth. Madison. Colorado. I'm always right behind you.",
    "Pikes Peak flashbacks? 😏",
    "This tree is mine now 🌳",
    "Don't worry, I downgraded to 'easily catching you'."
  ],
  // what happens right after Jared hits send (always bad)
  tauntBackfires: [
    { title: "Texting while running.", line: "Bold strategy. Jake blew right past the moment.", effect: "jakeBoost" },
    { title: "Dropped the phone.", line: "Went back for it. Jake did not wait.", effect: "dropPhone" },
    { title: "Read 6:02 AM.", line: "Jake read it. Jake is now extremely motivated.", effect: "bigBoost" },
    { title: "Autocorrect strikes.", line: "\"Catching you\" became \"crashing, you?\" Jake screenshotted it.", effect: "stun" },
    { title: "Tripped mid-emoji.", line: "The 😏 was not worth it.", effect: "trip" }
  ],
  // Jake's suspiciously convenient escapes (fire right before Jared catches him)
  rigs: [
    { id: "tailwind", title: "TAILWIND!", line: "A suspiciously Jake-shaped gust of Colorado wind." },
    { id: "tree", title: "THE TREE MOVED.", line: "Trees do that sometimes. Jake says it's in the rules." },
    { id: "root", title: "ROOT!", line: "A root grabbed your shoe. Jake swears he didn't plant it." },
    { id: "shortcut", title: "\"SHORTCUT\"", line: "Jake cut straight through the middle. Race officials (Jake) allowed it." },
    { id: "secondwind", title: "SECOND WIND!", line: "And a third. Jake keeps spares in his pocket." },
    { id: "review", title: "UNDER REVIEW", line: "Officials (also Jake) reviewed the footage. Your last 30 yards don't count." }
  ],
  roasts: [
    "Caught. Again. Somewhere, Jake is already writing the group text.",
    "You signed up for the full chase and finished the half. Very on brand.",
    "Jake didn't even need the coffee.",
    "Rematch? Jake will be at the trees. Jake is always at the trees.",
    "Good news: that's your best losing time yet. Probably.",
    "Jake would like it noted that the trees were not paid to move. Much."
  ],
  roastCoffee: [
    "The porta-potty sends its regards.",
    "Coffee: 1. Jared's dignity: 0."
  ],
  roastTaunt: [
    "Pro tip: summit texts work better from an actual summit.",
    "The text said \"ruthless.\" The scoreboard agrees, just not how you meant."
  ],
  roastDowngrade: [
    "You downgraded. Jake did not. Science.",
    "Downgrading on race day: a classic Jared move, now in video game form."
  ]
};

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod1 = (v) => ((v % 1) + 1) % 1;
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- record (localStorage) ---------------- */
  const REC_KEY = "twoTrees.record.v1";
  const MUTE_KEY = "twoTrees.muted";
  function loadRecord() {
    try { const r = JSON.parse(localStorage.getItem(REC_KEY)); if (r && Number.isFinite(r.jake)) return { jake: r.jake, jared: 0 }; } catch (e) {}
    return { jake: 1, jared: 0 }; // Jake 1 for the original chase
  }
  function saveRecord() { try { localStorage.setItem(REC_KEY, JSON.stringify(record)); } catch (e) {} }
  let record = loadRecord();
  function showRecord() {
    document.querySelectorAll(".rec-jake").forEach((el) => (el.textContent = record.jake));
    document.querySelectorAll(".rec-jared").forEach((el) => (el.textContent = record.jared));
  }

  /* ---------------- sound (Web Audio, no files) ---------------- */
  const Sound = (() => {
    let ctx = null, master = null, noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) {}
    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function tone(f, t0, dur, o = {}) {
      const { type = "sine", vol = 0.3, to = null, attack = 0.006 } = o;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t0);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    }
    function noise(t0, dur, o = {}) {
      const { vol = 0.3, freq = 1000, to = null, q = 1, type = "bandpass" } = o;
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(freq, t0);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.05);
    }
    const fx = {
      step: (t) => noise(t, 0.05, { vol: 0.1, freq: 1600 + Math.random() * 800, q: 2.5 }),
      beep: (t) => tone(660, t, 0.18, { type: "square", vol: 0.1 }),
      go: (t) => { tone(988, t, 0.45, { type: "square", vol: 0.11 }); tone(1318, t + 0.04, 0.45, { vol: 0.12 }); },
      slurp: (t) => { noise(t, 0.5, { vol: 0.28, freq: 350, to: 2600, q: 5 }); tone(320, t + 0.42, 0.18, { vol: 0.12, to: 640 }); },
      boost: (t) => { tone(220, t, 0.5, { type: "sawtooth", vol: 0.07, to: 990 }); noise(t, 0.45, { vol: 0.1, freq: 700, to: 4200 }); },
      uhoh: (t) => { tone(392, t, 0.22, { type: "triangle", vol: 0.22 }); tone(311, t + 0.26, 0.45, { type: "triangle", vol: 0.22, to: 262 }); },
      gurgle: (t) => { for (let i = 0; i < 5; i++) tone(rand(90, 160), t + i * 0.08, 0.1, { type: "sine", vol: 0.2, to: rand(60, 220) }); },
      door: (t) => { noise(t, 0.14, { vol: 0.45, freq: 260, type: "lowpass" }); tone(95, t, 0.16, { type: "square", vol: 0.13, to: 50 }); },
      rattle: (t) => noise(t, 0.07, { vol: 0.2, freq: 650, q: 3 }),
      flush: (t) => { noise(t, 1.3, { vol: 0.32, freq: 3200, to: 260, q: 0.7, type: "lowpass" }); tone(480, t + 0.95, 0.3, { vol: 0.07, to: 1200 }); },
      ping: (t) => { tone(1046, t, 0.12, { vol: 0.14 }); tone(1568, t + 0.1, 0.22, { vol: 0.14 }); },
      typing: (t) => { for (let i = 0; i < 6; i++) noise(t + i * 0.09, 0.03, { vol: 0.12, freq: 3000, q: 4 }); },
      sting: (t) => { [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.14, { type: "square", vol: 0.07 })); tone(1046, t + 0.22, 0.35, { type: "square", vol: 0.08 }); },
      wind: (t) => noise(t, 1.5, { vol: 0.28, freq: 450, to: 1600, q: 0.8 }),
      bonk: (t) => tone(210, t, 0.22, { type: "triangle", vol: 0.28, to: 70 }),
      caught: (t) => { [392, 370, 349].forEach((f, i) => tone(f, t + i * 0.34, 0.32, { type: "sawtooth", vol: 0.09 })); tone(330, t + 1.02, 1.0, { type: "sawtooth", vol: 0.09, to: 300 }); },
      cheer: (t) => noise(t, 1.1, { vol: 0.12, freq: 2200, q: 0.5 })
    };
    return {
      play(name) { if (muted) return; const c = ensure(); if (!c || !fx[name]) return; try { fx[name](c.currentTime + 0.01); } catch (e) {} },
      unlock() { ensure(); },
      get muted() { return muted; },
      toggle() { muted = !muted; try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch (e) {} return muted; }
    };
  })();

  /* ---------------- confetti ---------------- */
  const Confetti = (() => {
    const cv = $("confetti"), cx = cv.getContext("2d");
    let parts = [], raf = null;
    function size() { const d = window.devicePixelRatio || 1; cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
    size(); addEventListener("resize", size);
    function burst(n, colors) {
      if (reduceMotion) n = Math.min(n, 30);
      for (let i = 0; i < n; i++) {
        parts.push({ x: innerWidth / 2 + rand(-80, 80), y: innerHeight * 0.35, vx: rand(-7, 7), vy: rand(-12, -4), r: rand(4, 8), c: pick(colors), a: rand(0, 6), va: rand(-0.3, 0.3), life: rand(1.6, 2.6) });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    let last = 0;
    function tick(ts) {
      const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
      cx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter((p) => (p.life -= dt) > 0);
      for (const p of parts) {
        p.vy += 22 * dt; p.x += p.vx * 60 * dt; p.y += p.vy * 60 * dt * 0.5; p.a += p.va;
        cx.save(); cx.globalAlpha = Math.min(1, p.life); cx.translate(p.x, p.y); cx.rotate(p.a);
        cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8); cx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(tick); else { raf = null; last = 0; cx.clearRect(0, 0, innerWidth, innerHeight); }
    }
    return { burst };
  })();

  /* ---------------- track geometry (yards) ---------------- */
  const TREE_DIST = 100;   // the trees are about 100 yards apart
  const R_YD = 18;         // turning radius around each tree
  const PAD_YD = 8;
  const loopLen = (d) => 2 * d + 2 * Math.PI * R_YD;

  // position along the loop (fraction 0..1) -> yards from center
  function trackYd(f, d, lane) {
    const L = loopLen(d);
    let s = mod1(f) * L;
    const h = d / 2, r = R_YD + lane, arc = Math.PI * R_YD;
    if (s < d) return { x: -h + s, y: -r };
    s -= d;
    if (s < arc) { const a = -Math.PI / 2 + s / R_YD; return { x: h + r * Math.cos(a), y: r * Math.sin(a) }; }
    s -= arc;
    if (s < d) return { x: h - s, y: r };
    s -= d;
    const a = Math.PI / 2 + s / R_YD;
    return { x: -h + r * Math.cos(a), y: r * Math.sin(a) };
  }

  /* ---------------- tuning ---------------- */
  const CFG = {
    tapGain: 3.4,      // speed added per tap (yd/s)
    decay: 1.1,        // how fast you slow down without tapping
    maxSpeed: 24,
    jakeBase: 8,
    rigTrigger: 6,     // yards: how close Jared gets before Jake "gets lucky"
    catchDist: 1.4,
    maxRigs: 3,
    finaleAt: 42,      // seconds: Jake ends it no matter what
    coffeeTimes: [6, 23],
    tauntCooldown: 6
  };

  /* ---------------- DOM ---------------- */
  const screens = { title: $("titleScreen"), race: $("raceScreen"), loss: $("lossScreen") };
  const canvas = $("track"), ctx = canvas.getContext("2d");
  const stage = $("stage");
  const banner = $("banner"), bannerTitle = $("bannerTitle"), bannerLine = $("bannerLine");
  const bubble = $("textBubble"), textBody = $("textBody"), textReceipt = $("textReceipt");
  const tapBtn = $("tapBtn"), tauntBtn = $("tauntBtn"), downBtn = $("downBtn"), tapSub = $("tapSub");
  const hudTime = $("hudTime"), gapAheadEl = $("gapAhead"), gapBehindEl = $("gapBehind");
  const meterAhead = $("meterAhead"), meterBehind = $("meterBehind");
  const muteBtn = $("muteBtn");

  function show(name) {
    Object.entries(screens).forEach(([k, el]) => el.classList.toggle("active", k === name));
    current = name;
    if (name === "race") resize();
  }
  let current = "title";

  /* ---------------- canvas sizing ---------------- */
  let W = 0, H = 0, DPR = 1, vertical = false, SC = 1, RS = 16;
  const FONT = getComputedStyle(document.body).fontFamily || "sans-serif";
  function resize() {
    const w = stage.clientWidth || Math.min(innerWidth - 28, 980);
    vertical = w < 600;
    const avail = innerHeight - (vertical ? 330 : 340);
    let h = vertical ? clamp(avail, 240, w * 1.25) : clamp(avail, 240, w * 0.5);
    W = w; H = Math.round(h);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const longYd = TREE_DIST + 2 * (R_YD + PAD_YD), shortYd = 2 * (R_YD + PAD_YD);
    SC = vertical ? Math.min((W - 20) / shortYd, (H - 36) / longYd) : Math.min((W - 24) / longYd, (H - 40) / shortYd);
    RS = clamp(SC * 4.6, 13, 26);
  }
  addEventListener("resize", () => { if (current === "race") resize(); });

  function toPx(p) {
    const cx = W / 2, cy = H / 2 + 6;
    return vertical ? { x: cx + p.y * SC, y: cy + p.x * SC } : { x: cx + p.x * SC, y: cy + p.y * SC };
  }

  /* ---------------- race state ---------------- */
  let S = null;
  function newRace() {
    return {
      t: 0, countdown: 3.6, lastCount: 4, running: false, over: false, overAt: 0,
      fj: 0.5, fk: 0.0,          // opposite sides of the loop
      vj: 0, vk: 0, jakeDir: 1,
      treeDist: TREE_DIST, treeTarget: TREE_DIST,
      jakeMult: 1, jakeMultUntil: 0,
      jaredStunUntil: 0, stunLabel: "",
      coffeeUntil: 0, coffees: [], coffeeSpawned: 0, coffeeCount: 0,
      potty: null, pitStops: 0,
      downgradeUsed: false, downgradeUntil: 0, downgraded: false,
      tauntReadyAt: 0, taunts: 0, tauntOrder: [0, ...shuffle([1, 2, 3, 4, 5])], backfireOrder: shuffle(CONTENT.tauntBackfires.map((_, i) => i)),
      rigs: shuffle(CONTENT.rigs), rigsUsed: 0, rigCooldownUntil: 0, finale: null, finaleSpeed: 16,
      closest: Infinity, taps: 0,
      events: [], dust: [], shortcut: null, wobble: 0,
      phaseJ: 0, phaseK: 0, faceJ: 1, faceK: 1, stepAcc: 0
    };
  }
  const later = (delay, fn) => S.events.push({ at: S.t + delay, fn });

  /* ---------------- banner + text bubble ---------------- */
  let bannerTimer = null;
  function showBanner(title, line = "", kind = "", ms = 2400) {
    banner.className = "banner " + kind;
    bannerTitle.textContent = title; bannerLine.textContent = line;
    void banner.offsetWidth; // restart animation
    banner.classList.remove("hidden");
    clearTimeout(bannerTimer);
    if (ms) bannerTimer = setTimeout(() => banner.classList.add("hidden"), ms);
  }
  let bubbleTimer = null;
  function showBubble(text, receipt) {
    bubble.className = "text-bubble";
    textBody.textContent = text; textReceipt.textContent = receipt;
    void bubble.offsetWidth;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.add("hidden"), 3400);
  }

  /* ---------------- player input ---------------- */
  function tap() {
    if (!S || current !== "race") return;
    Sound.unlock();
    tapBtn.classList.add("pressed"); setTimeout(() => tapBtn.classList.remove("pressed"), 70);
    if (!S.running || S.over) return;
    if (S.potty && S.t >= S.potty.enter && S.t < S.potty.exit) { S.potty.shake = 1; Sound.play("rattle"); return; }
    if (S.t < S.jaredStunUntil) return;
    S.taps++;
    S.vj = Math.min(CFG.maxSpeed, S.vj + CFG.tapGain);
  }

  function taunt() {
    if (!S || !S.running || S.over || S.t < S.tauntReadyAt) return;
    if (S.potty || S.t < S.jaredStunUntil) return;
    Sound.unlock();
    S.taunts++;
    S.tauntReadyAt = S.t + CFG.tauntCooldown;
    const msg = CONTENT.taunts[S.tauntOrder[(S.taunts - 1) % S.tauntOrder.length] % CONTENT.taunts.length];
    const bf = CONTENT.tauntBackfires[S.backfireOrder[(S.taunts - 1) % S.backfireOrder.length]];
    S.jaredStunUntil = S.t + 1.3; S.stunLabel = "typing…"; S.vj *= 0.25;
    Sound.play("typing");
    later(0.7, () => { showBubble(msg, bf.effect === "bigBoost" ? "Read 6:02 AM" : "Delivered"); Sound.play("ping"); });
    later(1.4, () => {
      const L = loopLen(S.treeDist);
      if (bf.effect === "jakeBoost") { boostJake(2.4, 2.2); Sound.play("boost"); }
      else if (bf.effect === "bigBoost") { boostJake(3.0, 2.0); Sound.play("boost"); }
      else if (bf.effect === "dropPhone") { const gbNow = L - mod1(S.fk - S.fj) * L; S.fj = gbNow <= 17 ? mod1(S.fk + 0.5 / L) : mod1(S.fj - 16 / L); S.jaredStunUntil = S.t + 1.0; S.stunLabel = "📱💥"; bubble.classList.add("dropped"); Sound.play("bonk"); }
      else if (bf.effect === "stun") { S.jaredStunUntil = S.t + 1.4; S.stunLabel = "🤦"; Sound.play("uhoh"); }
      else { S.jaredStunUntil = S.t + 1.7; S.stunLabel = "💫"; Sound.play("bonk"); }
      showBanner(bf.title, bf.line, "rig", 2600);
    });
  }

  function downgrade() {
    if (!S || !S.running || S.over || S.downgradeUsed) return;
    Sound.unlock();
    S.downgradeUsed = true; S.downgraded = true;
    S.treeTarget = 45; S.downgradeUntil = S.t + 7;
    showBanner("DOWNGRADED!", "Full loop → half loop. Right on schedule.", "good", 1800);
    Sound.play("sting");
    later(1.9, () => { showBanner("It backfired.", "Shorter loop, same Jake. He's closer behind you now too. And he did NOT downgrade.", "rig", 2800); Sound.play("uhoh"); });
    later(7, () => { S.treeTarget = TREE_DIST; });
  }

  function boostJake(mult, dur) { S.jakeMult = mult; S.jakeMultUntil = S.t + dur; }

  /* ---------------- rigging ---------------- */
  function fireRig() {
    const rig = S.rigs[S.rigsUsed % S.rigs.length];
    S.rigsUsed++;
    S.rigCooldownUntil = S.t + 2.4;
    const L = loopLen(S.treeDist);
    Sound.play("sting");
    switch (rig.id) {
      case "tailwind": boostJake(3.4, 1.9); Sound.play("wind"); break;
      case "tree": S.fk = mod1(S.fk + 42 / L); S.wobble = 1; Sound.play("bonk"); break;
      case "root": S.jaredStunUntil = S.t + 1.6; S.stunLabel = "🌱!"; S.vj *= 0.2; Sound.play("bonk"); break;
      case "shortcut": {
        const from = toPx(trackYd(S.fk, S.treeDist, 2));
        S.fk = mod1(S.fk + 55 / L);
        S.shortcut = { from, until: S.t + 1.6 };
        Sound.play("boost");
        break;
      }
      case "secondwind": boostJake(2.7, 2.4); Sound.play("boost"); break;
      case "review": S.fj = mod1(S.fj - 30 / L); Sound.play("uhoh"); break;
    }
    showBanner(rig.title, rig.line, "rig", 2500);
  }

  function startFinale(ga, gb) {
    if (S.finale) return;
    S.finaleSpeed = Math.max(16, Math.min(ga, gb) / 2.2);
    if (gb < ga) {
      S.finale = "kick";
      showBanner("JAKE'S FINAL KICK", "Where was THIS on Pikes Peak? (Don't answer that.)", "rig", 0);
    } else {
      S.finale = "reverse";
      showBanner("JAKE TURNED AROUND.", "Totally legal. Probably. It's Jake's game.", "rig", 0);
    }
    Sound.play("sting"); Sound.play("wind");
  }

  function caught() {
    S.over = true; S.running = false; S.overAt = performance.now();
    S.vj = 0;
    showBanner("CAUGHT!", "", "rig big", 0);
    Sound.play("caught");
    record.jake++; saveRecord(); showRecord();
    const race = S;
    setTimeout(() => { if (S === race) showLoss(); }, 1500);
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    if (!S) return;
    if (!S.running && !S.over) {
      S.countdown -= dt;
      const n = Math.ceil(S.countdown);
      if (n !== S.lastCount && n >= 0) {
        S.lastCount = n;
        if (n > 0) { showBanner(String(n), n === 3 ? "Catch Jake before Jake catches you." : "", "big", 0); Sound.play("beep"); }
        else { showBanner("GO!", "", "big good", 700); Sound.play("go"); S.running = true; }
      }
      return;
    }
    if (S.over) return;

    S.t += dt;
    // timed events
    for (let i = S.events.length - 1; i >= 0; i--) if (S.t >= S.events[i].at) { const e = S.events.splice(i, 1)[0]; e.fn(); }

    // downgrade: trees slide closer, positions keep their place on the loop
    S.treeDist += (S.treeTarget - S.treeDist) * Math.min(1, dt * 2.5);
    const L = loopLen(S.treeDist);

    // coffee spawns
    if (S.coffeeSpawned < CFG.coffeeTimes.length && S.t >= CFG.coffeeTimes[S.coffeeSpawned] && !S.potty) {
      S.coffeeSpawned++;
      S.coffees.push({ f: mod1(S.fj + rand(26, 38) / L), until: S.t + 12, bob: Math.random() * 6 });
    }

    // potty sequence
    const P = S.potty;
    if (P) {
      if (!P.warned && S.t >= P.warn) { P.warned = true; showBanner("Uh oh.", "The coffee is… working.", "rig", 1400); Sound.play("uhoh"); Sound.play("gurgle"); }
      if (!P.inside && S.t >= P.enter) {
        P.inside = true; S.pitStops++;
        const p = trackYd(S.fj, S.treeDist, -9);
        P.pos = p;
        Sound.play("door");
        showBanner("🚽 EMERGENCY PIT STOP", "Hold on. (He couldn't.)", "rig", 0);
      }
      if (P.inside && !P.out && S.t >= P.exit) {
        P.out = true;
        Sound.play("flush"); later(0.9, () => Sound.play("door"));
        showBanner("Nature called. Jake didn't.", "", "rig", 2200);
      }
      if (P.out && S.t >= P.exit + 1.2) S.potty = null;
      if (P.shake) P.shake = Math.max(0, P.shake - dt * 4);
    }

    // Jared speed
    const inPotty = P && P.inside && !P.out;
    const stunned = S.t < S.jaredStunUntil || inPotty;
    S.vj *= Math.exp(-CFG.decay * dt);
    let vj = stunned ? 0 : S.vj;
    if (S.t < S.coffeeUntil) vj *= 1.65;
    if (P && P.warned && !P.inside) vj *= 0.55; // clenching
    // Jake speed
    let ga = mod1(S.fk - S.fj) * L, gb = L - ga;
    let vk = CFG.jakeBase + Math.min(7, S.t * 0.16) + 1.2 * Math.sin(S.t * 0.8);
    if (S.t < S.jakeMultUntil) vk *= S.jakeMult;
    if (S.t < S.downgradeUntil) vk *= 1.3;
    if (!S.finale && ga > 50 && S.t > 6) vk *= 0.82; // rubber band: keep it close and tense
    if (S.finale === "kick") vk = vj + S.finaleSpeed;
    if (S.finale === "reverse") vk = -S.finaleSpeed;

    S.fj = mod1(S.fj + (vj * dt) / L);
    S.fk = mod1(S.fk + (vk * dt) / L);
    S.vk = vk;

    ga = mod1(S.fk - S.fj) * L; gb = L - ga;

    // coffee pickup
    for (let i = S.coffees.length - 1; i >= 0; i--) {
      const c = S.coffees[i];
      const d = mod1(c.f - S.fj) * L;
      if (d < 2 || d > L - 1) {
        S.coffees.splice(i, 1);
        S.coffeeCount++;
        S.coffeeUntil = S.t + 3;
        S.vj = Math.min(CFG.maxSpeed, S.vj + 6);
        showBanner("☕ COFFEE!", "Jared's favorite fuel. Legs: activated.", "good", 2000);
        Sound.play("slurp"); later(0.35, () => Sound.play("boost"));
        if (!S.potty) S.potty = { warn: S.t + 3.4, enter: S.t + 4.6, exit: S.t + 7.4, warned: false, inside: false, out: false, shake: 0 };
      } else if (S.t > c.until) S.coffees.splice(i, 1);
    }

    // catching logic (it's rigged)
    if (S.finale === "reverse" ? ga <= CFG.catchDist * 1.5 : gb <= CFG.catchDist) { caught(); return; }
    if (!S.finale) {
      S.closest = Math.min(S.closest, ga);
      if (S.t >= CFG.finaleAt) startFinale(ga, gb);
      else if (ga <= CFG.rigTrigger && S.t >= S.rigCooldownUntil) {
        if (S.rigsUsed >= CFG.maxRigs) startFinale(ga, gb); else fireRig();
      }
      // Jared can never actually close the last yard
      if (mod1(S.fk - S.fj) * L < 0.9) S.fj = mod1(S.fk - 0.9 / L);
    }

    // animation
    S.phaseJ += vj * dt * 0.9;
    S.phaseK += Math.abs(vk) * dt * 0.9;
    S.stepAcc += vj * dt;
    if (S.stepAcc > 2.2) { S.stepAcc = 0; Sound.play("step"); }
    if (S.wobble) S.wobble = Math.max(0, S.wobble - dt * 1.2);
    if (S.shortcut && S.t > S.shortcut.until) S.shortcut = null;
    if (!reduceMotion && vj > 12 && Math.random() < 0.6) {
      const p = toPx(trackYd(S.fj, S.treeDist, -2));
      S.dust.push({ x: p.x + rand(-4, 4), y: p.y + rand(-2, 2), r: rand(2, 5), life: 0.5 });
    }
    S.dust = S.dust.filter((d) => (d.life -= dt) > 0);

    // HUD + buttons
    hudTime.textContent = Math.floor(S.t / 60) + ":" + String(Math.floor(S.t % 60)).padStart(2, "0");
    const half = L / 2;
    gapAheadEl.textContent = S.finale === "reverse" ? "INCOMING" : Math.max(0, ga).toFixed(0) + " yd";
    gapBehindEl.textContent = S.finale === "reverse" ? "!!!" : gb.toFixed(0) + " yd";
    gapAheadEl.className = "meter-val" + (ga < 18 ? " hot" : "");
    gapBehindEl.className = "meter-val" + (gb < 40 || S.finale ? " danger" : "");
    meterAhead.style.width = clamp((1 - ga / L) * 100, 0, 100) + "%";
    meterBehind.style.width = clamp((1 - gb / L) * 100, 0, 100) + "%";
    tauntBtn.disabled = S.t < S.tauntReadyAt || !!S.potty;
    downBtn.disabled = S.downgradeUsed;
    tapSub.textContent = inPotty ? "occupied" : stunned ? (S.stunLabel || "…") : S.t < S.coffeeUntil ? "CAFFEINATED" : ga < 18 ? "SO CLOSE" : "tap tap tap tap";
  }

  /* ---------------- drawing ---------------- */
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawGround(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#5fbf5a"); g.addColorStop(1, "#3f9a46");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.05)";
    const band = 34;
    if (vertical) for (let y = 0; y < H; y += band * 2) ctx.fillRect(0, y, W, band);
    else for (let x = 0; x < W; x += band * 2) ctx.fillRect(x, 0, band, H);
    // little flowers
    ctx.fillStyle = "rgba(255,240,160,.6)";
    for (let i = 0; i < 26; i++) circle((i * 97) % W, (i * 53) % H, 1.6);
  }

  function drawTrack() {
    const d = S ? S.treeDist : TREE_DIST;
    const pts = [];
    for (let i = 0; i <= 160; i++) pts.push(toPx(trackYd(i / 160, d, 0)));
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = Math.max(16, 9 * SC) + 6;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + 3) : ctx.moveTo(p.x, p.y + 3))); ctx.stroke();
    ctx.strokeStyle = "#e3bf86"; ctx.lineWidth = Math.max(16, 9 * SC);
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.setLineDash([6, 9]); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawTree(yx, label, t) {
    const p = toPx({ x: yx, y: 0 });
    const r = Math.max(15, 9.5 * SC);
    const wob = S && S.wobble ? Math.sin(t * 40) * S.wobble * 6 : 0;
    ctx.save(); ctx.translate(p.x + wob, p.y);
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.95, r * 1.05, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7a4a2a"; roundRect(-r * 0.16, -r * 0.1, r * 0.32, r * 1.05, 3); ctx.fill();
    ctx.fillStyle = "#2f8f46"; circle(-r * 0.55, -r * 0.25, r * 0.62); circle(r * 0.55, -r * 0.25, r * 0.62);
    ctx.fillStyle = "#3ea556"; circle(0, -r * 0.6, r * 0.8);
    ctx.fillStyle = "#6fd877"; circle(-r * 0.22, -r * 0.85, r * 0.36);
    ctx.restore();
    ctx.font = `800 ${Math.max(10, Math.min(13, SC * 3))}px ${FONT}`;
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(20,40,20,.7)";
    ctx.fillText(label, p.x + wob, p.y + r * 1.55);
  }

  function drawRunner(p, o) {
    const u = RS;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, 0, u * 0.6, u * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(o.face, 1);
    const spd = clamp(o.speed / 14, 0, 1.2);
    const bob = Math.abs(Math.sin(o.phase)) * u * 0.14 * spd;
    ctx.translate(0, -bob);
    if (o.lean) ctx.rotate(0.12 * spd);
    const sw = Math.sin(o.phase) * (0.25 + 0.75 * Math.min(1, spd));
    ctx.lineCap = "round";
    // back arm + leg
    ctx.strokeStyle = o.skinDark; ctx.lineWidth = u * 0.16;
    ctx.beginPath(); ctx.moveTo(0, -u * 1.5); ctx.lineTo(sw * u * 0.45, -u * 1.05); ctx.stroke();
    ctx.strokeStyle = "#2b2440"; ctx.lineWidth = u * 0.2;
    ctx.beginPath(); ctx.moveTo(0, -u * 0.85); ctx.lineTo(-sw * u * 0.35, -u * 0.45); ctx.lineTo(-sw * u * 0.55, 0); ctx.stroke();
    // body
    ctx.fillStyle = o.color; roundRect(-u * 0.3, -u * 1.7, u * 0.6, u * 0.95, u * 0.24); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = `900 ${u * 0.42}px sans-serif`; ctx.textAlign = "center";
    ctx.fillText(o.initial, 0, -u * 1.08);
    // front leg + arm
    ctx.strokeStyle = "#3a3156"; ctx.lineWidth = u * 0.2;
    ctx.beginPath(); ctx.moveTo(0, -u * 0.85); ctx.lineTo(sw * u * 0.35, -u * 0.45); ctx.lineTo(sw * u * 0.6, 0); ctx.stroke();
    ctx.strokeStyle = o.skin; ctx.lineWidth = u * 0.16;
    ctx.beginPath(); ctx.moveTo(0, -u * 1.5); ctx.lineTo(-sw * u * 0.45, -u * 1.05); ctx.stroke();
    // head
    ctx.fillStyle = o.skin; circle(u * 0.04, -u * 2.0, u * 0.32);
    ctx.fillStyle = o.hair; ctx.beginPath(); ctx.arc(u * 0.0, -u * 2.08, u * 0.33, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    if (o.headband) { ctx.fillStyle = o.headband; ctx.fillRect(-u * 0.32, -u * 2.16, u * 0.66, u * 0.11); }
    if (o.cap) { ctx.fillStyle = o.cap; ctx.beginPath(); ctx.arc(0, -u * 2.1, u * 0.34, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -u * 2.14, u * 0.55, u * 0.1); }
    ctx.fillStyle = "#1b1b1b"; circle(u * 0.18, -u * 2.0, u * 0.045);
    ctx.restore();
    // name tag
    ctx.font = `900 ${Math.max(10, u * 0.5)}px ${FONT}`;
    ctx.textAlign = "center";
    const label = o.name, tw = ctx.measureText(label).width + 12, ty = p.y - u * 2.75 - bob;
    ctx.fillStyle = o.color; roundRect(p.x - tw / 2, ty - u * 0.5, tw, u * 0.68, u * 0.3); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(label, p.x, ty);
    if (o.status) { ctx.font = `800 ${Math.max(11, u * 0.55)}px sans-serif`; ctx.fillText(o.status, p.x, ty - u * 0.65); }
  }

  function drawPotty(P, t) {
    const pp = toPx(P.pos), u = RS;
    const shake = (P.shake ? Math.sin(t * 60) * P.shake * 3 : 0) + (P.inside && !P.out ? Math.sin(t * 25) * 1.2 : 0);
    ctx.save(); ctx.translate(pp.x + shake, pp.y);
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, 0, u * 0.8, u * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2f80ff"; roundRect(-u * 0.7, -u * 2.6, u * 1.4, u * 2.6, u * 0.12); ctx.fill();
    ctx.fillStyle = "#1f5fc4"; roundRect(-u * 0.8, -u * 2.85, u * 1.6, u * 0.35, u * 0.16); ctx.fill();
    ctx.fillStyle = "#4b97ff"; roundRect(-u * 0.5, -u * 2.3, u * 1.0, u * 2.2, u * 0.08); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(0, -u * 1.9, u * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4b97ff"; ctx.beginPath(); ctx.arc(u * 0.07, -u * 1.93, u * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.inside && !P.out ? "#ff4d6d" : "#3ddc84"; roundRect(u * 0.18, -u * 1.25, u * 0.24, u * 0.12, 2); ctx.fill();
    ctx.restore();
    if (P.inside && !P.out) {
      ctx.font = `900 ${Math.max(10, u * 0.48)}px sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.fillText("OCCUPIED", pp.x, pp.y - u * 3.1);
    }
  }

  function render(ts) {
    const t = ts / 1000;
    ctx.clearRect(0, 0, W, H);
    drawGround(t);
    drawTrack();
    const d = S ? S.treeDist : TREE_DIST;
    drawTree(-d / 2, "TREE 1", t);
    drawTree(d / 2, "TREE 2", t);
    if (!S) return;

    // shortcut trail
    if (S.shortcut) {
      const to = toPx(trackYd(S.fk, S.treeDist, 2));
      ctx.save(); ctx.globalAlpha = clamp((S.shortcut.until - S.t) / 1.6, 0, 1);
      ctx.setLineDash([4, 6]); ctx.strokeStyle = "#22c3b5"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(S.shortcut.from.x, S.shortcut.from.y); ctx.lineTo(to.x, to.y); ctx.stroke(); ctx.restore();
    }
    // coffee cups
    for (const c of S.coffees) {
      const p = toPx(trackYd(c.f, S.treeDist, -2));
      const bob = Math.sin(t * 4 + c.bob) * 3;
      ctx.fillStyle = "rgba(255,209,102,.35)"; circle(p.x, p.y - RS * 0.6 + bob, RS * 0.75 + Math.sin(t * 6) * 2);
      ctx.font = `${RS * 1.1}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("☕", p.x, p.y - RS * 0.6 + bob); ctx.textBaseline = "alphabetic";
    }
    // dust
    for (const dd of S.dust) { ctx.fillStyle = `rgba(240,215,170,${dd.life * 1.4})`; circle(dd.x, dd.y, dd.r * (1.5 - dd.life)); }

    // runners (draw lower one last)
    const pj = toPx(trackYd(S.fj, S.treeDist, -2));
    const pk = toPx(trackYd(S.fk, S.treeDist, 2));
    const aheadJ = toPx(trackYd(S.fj + 0.004, S.treeDist, -2));
    const aheadK = toPx(trackYd(S.fk + (S.vk >= 0 ? 0.004 : -0.004), S.treeDist, 2));
    const dxJ = vertical ? aheadJ.y - pj.y : aheadJ.x - pj.x;
    const dxK = vertical ? aheadK.y - pk.y : aheadK.x - pk.x;
    if (Math.abs(aheadJ.x - pj.x) > 0.3) S.faceJ = aheadJ.x > pj.x ? 1 : -1;
    if (Math.abs(aheadK.x - pk.x) > 0.3) S.faceK = aheadK.x > pk.x ? 1 : -1;
    void dxJ; void dxK;

    const P = S.potty;
    const hideJ = P && P.inside && !P.out;
    const stunnedJ = S.t < S.jaredStunUntil;
    const jaredSpeed = hideJ || stunnedJ ? 0 : S.vj * (S.t < S.coffeeUntil ? 1.65 : 1);
    const drawJ = () => {
      if (hideJ) return;
      if (S.t < S.coffeeUntil && !reduceMotion) {
        ctx.strokeStyle = "rgba(255,180,80,.8)"; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { const yy = pj.y - RS * (0.6 + i * 0.5); ctx.beginPath(); ctx.moveTo(pj.x - S.faceJ * RS * 0.8, yy); ctx.lineTo(pj.x - S.faceJ * RS * (1.6 + Math.random() * 0.6), yy); ctx.stroke(); }
      }
      drawRunner(pj, { name: "JARED", initial: "J", color: "#ff7a3d", skin: "#f1c9a5", skinDark: "#d9a982", hair: "#5a3a22", headband: "#ffd166", face: S.faceJ, phase: S.phaseJ, speed: jaredSpeed, lean: true, status: stunnedJ ? S.stunLabel : (S.t < S.coffeeUntil ? "⚡" : "") });
    };
    const drawK = () => drawRunner(pk, { name: "JAKE", initial: "J", color: "#22c3b5", skin: "#f3cfae", skinDark: "#dbb08c", hair: "#3b2a1e", cap: "#1d2a4a", face: S.faceK, phase: S.phaseK, speed: Math.abs(S.vk), lean: true, status: S.t < S.jakeMultUntil ? "💨" : (S.finale ? "😈" : "") });
    if (P && P.pos) drawPotty(P, t);
    if (pj.y > pk.y) { drawK(); drawJ(); } else { drawJ(); drawK(); }
  }

  /* ---------------- loss screen ---------------- */
  function showLoss() {
    let pool = CONTENT.roasts.slice();
    if (S.pitStops) pool = pool.concat(CONTENT.roastCoffee, CONTENT.roastCoffee);
    if (S.taunts) pool = pool.concat(CONTENT.roastTaunt, CONTENT.roastTaunt);
    if (S.downgraded) pool = pool.concat(CONTENT.roastDowngrade, CONTENT.roastDowngrade);
    $("roast").textContent = pick(pool);
    const closest = Number.isFinite(S.closest) ? S.closest.toFixed(1) + " yd" : "–";
    const stats = [
      [Math.floor(S.t) + "s", "Race time"],
      [closest, "Closest you got"],
      [String(S.pitStops), "Pit stops"],
      [String(S.taunts), "Taunts sent"]
    ];
    const box = $("stats"); box.innerHTML = "";
    for (const [v, l] of stats) {
      const d = document.createElement("div"); d.className = "stat";
      const b = document.createElement("b"); b.textContent = v;
      const s = document.createElement("span"); s.textContent = l;
      d.append(b, s); box.append(d);
    }
    banner.classList.add("hidden"); bubble.classList.add("hidden");
    show("loss");
    Confetti.burst(110, ["#22c3b5", "#1d2a4a", "#ffd166", "#ffffff"]);
    Sound.play("cheer");
  }

  /* ---------------- flow ---------------- */
  function startRace() {
    Sound.unlock();
    S = newRace();
    banner.classList.add("hidden"); bubble.classList.add("hidden");
    tauntBtn.disabled = false; downBtn.disabled = false;
    hudTime.textContent = "0:00";
    gapAheadEl.textContent = "–"; gapBehindEl.textContent = "–";
    gapAheadEl.className = "meter-val"; gapBehindEl.className = "meter-val";
    meterAhead.style.width = "50%"; meterBehind.style.width = "50%";
    tapSub.textContent = "tap tap tap tap";
    show("race");
    tapBtn.focus({ preventScroll: true });
  }

  $("startBtn").addEventListener("click", startRace);
  $("rematchBtn").addEventListener("click", startRace);
  $("homeBtn").addEventListener("click", () => { S = null; show("title"); });
  tapBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); tap(); });
  tapBtn.addEventListener("click", (e) => { if (e.detail === 0) tap(); }); // keyboard-activated click
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); tap(); });
  tauntBtn.addEventListener("click", taunt);
  downBtn.addEventListener("click", downgrade);
  tapBtn.addEventListener("contextmenu", (e) => e.preventDefault());

  addEventListener("keydown", (e) => {
    if (current === "race") {
      if (e.code === "Space" || e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "ArrowUp" || e.code === "KeyJ" || e.code === "KeyF") {
        e.preventDefault(); if (!e.repeat) tap();
      } else if (e.code === "KeyT") taunt();
      else if (e.code === "KeyD") downgrade();
    } else if ((e.code === "Enter" || e.code === "Space") && document.activeElement === document.body) {
      e.preventDefault(); startRace();
    }
  });

  function updateMute() { muteBtn.textContent = Sound.muted ? "🔇" : "🔊"; muteBtn.setAttribute("aria-label", Sound.muted ? "Turn sound on" : "Turn sound off"); }
  muteBtn.addEventListener("click", () => { Sound.toggle(); updateMute(); });
  updateMute();
  showRecord();

  /* ---------------- title art animation ---------------- */
  const dotJ = document.querySelector(".dot-jared"), dotK = document.querySelector(".dot-jake");
  function animateTitle(t) {
    const a = t * 1.1;
    const place = (el, ang) => el.setAttribute("transform", `translate(${180 + 150 * Math.cos(ang)} ${112 + 30 * Math.sin(ang)})`);
    place(dotJ, a + Math.PI); place(dotK, a + 0.15 * Math.sin(t * 0.7));
  }

  /* ---------------- main loop ---------------- */
  let lastTs = 0;
  function frame(ts) {
    const dt = Math.min(0.05, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;
    if (current === "race") { update(dt); if (current === "race") render(ts); }
    else if (current === "title") animateTitle(ts / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // test hook (harmless): lets an automated check read the state
  window.__twoTrees = { get state() { return S; }, tap, taunt, downgrade, startRace };
})();
