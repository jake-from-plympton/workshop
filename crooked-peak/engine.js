/* Crooked Peak engine: game rules with no DOM.
   The UI (or a future group-voting layer) only needs:
     SF.newRace(opts)      -> state
     SF.decision(state)    -> { phase, title, text, choices:[{label, hint}] }
     SF.choose(state, i)   -> { text, delta }   (applies choice i)
     SF.results(state)     -> final numbers and badges
   Every outcome roll is seeded by course + leg + step + choice, so everyone
   who makes the same choice on the same course gets the same result. */
(function (root) {
  const SF = root.SF || (root.SF = {});

  // ---------- seeded randomness ----------
  function hash32() {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < arguments.length; i++) {
      const s = String(arguments[i]);
      for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619) >>> 0; }
      h ^= 0x9e37; h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  SF.hash32 = hash32;

  // ---------- helpers ----------
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  SF.fmtRace = function (min) {
    const s = Math.max(0, Math.round(min * 60));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  };
  SF.fmtClock = function (min) {
    const t = Math.round(SF.RACE.startClock + min);
    let h = Math.floor(t / 60) % 24; const m = t % 60;
    const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + String(m).padStart(2, '0') + ' ' + ap;
  };
  SF.fmtGap = function (min) {
    const a = Math.abs(min);
    if (a < 1) return Math.round(a * 60) + ' sec';
    const m = Math.floor(a), s = Math.round((a - m) * 60);
    return s ? m + ':' + String(s).padStart(2, '0') : m + ' min';
  };
  SF.altAt = function (legIdx) { // altitude at the end of leg legIdx (-1 = start)
    let alt = SF.RACE.startAlt;
    for (let i = 0; i <= legIdx; i++) alt += SF.LEGS[i].gain;
    return alt;
  };
  SF.dailyCourse = function (date) {
    const d = date || new Date();
    const start = Date.UTC(2026, 0, 1);
    const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return 100 + Math.round((today - start) / 86400000);
  };

  // ---------- course ----------
  function baseLegMinutes(leg, startAlt) {
    const avgAlt = startAlt + leg.gain / 2;
    const perMile = Math.abs(leg.gain) / leg.mi;
    if (leg.gain > 0) return leg.mi * (11 + perMile / 90) * (1 + Math.max(0, avgAlt - 9000) / 4000 * 0.12);
    return leg.mi * (8.5 + perMile / 500) * (1 + Math.max(0, avgAlt - 9000) / 4000 * 0.05);
  }

  SF.buildCourse = function (seed) {
    const r = rng(hash32('course', seed));
    const course = {
      seed,
      stormStart: 233 + r() * 90,        // race minutes when storms hit the alpine zone
      alpineWind: r() < 0.5,
      rivalTarget: 372 + r() * 42,       // rival's finish time in minutes
      events: [],
      fieldSeed: hash32('field', seed),
    };
    // rival splits: steady base times plus a few minutes per aid stop
    let alt = SF.RACE.startAlt, cum = 0;
    const raw = SF.LEGS.map(leg => { const t = baseLegMinutes(leg, alt) + (leg.aid && leg.aid !== 'finish' ? 2.5 : 0); alt += leg.gain; cum += t; return cum; });
    course.rivalCum = raw.map(v => v / cum * course.rivalTarget);
    course.rivalMid = raw.map((v, i) => ((i ? raw[i - 1] : 0) + v) / 2 / cum * course.rivalTarget);
    // pick trail events for each leg
    const pool = shuffle(SF.EVENTS, r);
    const used = new Set();
    const pick = leg => {
      const dir = leg.gain > 0 ? 'climb' : 'descent';
      const tags = [dir, leg.zone];
      const ok = e => !used.has(e.id) && (!e.only || e.only === dir) && e.tags.some(t => tags.includes(t));
      const e = pool.find(ok) || pool.find(x => !used.has(x.id) && (!x.only || x.only === dir));
      if (e) used.add(e.id);
      return e ? e.id : null;
    };
    SF.LEGS.forEach(leg => {
      const list = [pick(leg)];
      if (leg.mi >= 3 && r() < 0.45) list.push(pick(leg));
      course.events.push(list.filter(Boolean));
    });
    return course;
  };

  // ---------- race state ----------
  SF.newRace = function (opts) {
    const seed = opts.seed | 0;
    const gear = { pack: opts.pack === 'vest' ? 'vest' : 'handheld', jacket: !!opts.jacket };
    const cap = SF.GEAR[gear.pack].cap;
    const g = opts.ghost && opts.ghost.splits && opts.ghost.splits.length ? opts.ghost : null;
    return {
      ghost: g ? { name: (g.name || 'Friend').trim().slice(0, 20) || 'Friend', splits: g.splits.slice(0, SF.LEGS.length), dnf: !!g.dnf } : null,
      seed, course: SF.buildCourse(seed),
      name: (opts.name || 'You').trim().slice(0, 20) || 'You',
      rivalName: g ? ((g.name || 'Friend').trim().slice(0, 20) || 'Friend') : ((opts.rival || 'Jared').trim().slice(0, 20) || 'Jared'),
      gear, cap, water: cap, legs: 100, karma: 0, clock: 0,
      leg: 0, phase: 'pace', step: 0, queue: [], pace: null, weatherKey: null,
      legStart: 0, flags: {}, stats: {}, rivalAdj: 0, rivalMet: false,
      splits: [], done: false, dnf: null, lowLegs: 100, dryLegs: [],
    };
  };

  SF.weatherFor = function (state, legIdx, clock) {
    const c = state.course, leg = SF.LEGS[legIdx];
    if (leg.zone === 'alpine') {
      if (clock >= c.stormStart) return 'storm';
      if (clock >= c.stormStart - 35) return 'clouds';
      return c.alpineWind ? 'wind' : (clock < 110 ? 'cool' : 'clear');
    }
    if (clock >= c.stormStart + 25) return 'rain';
    if (clock < 105) return 'cool';
    if (clock >= 250) return 'hot';
    return 'clear';
  };

  function paceKind(leg) { return leg.gain > 0 ? 'up' : 'down'; }

  // simulate a fraction of the current leg; mutates `s` (may be a clone)
  function simPart(s, paceKey, frac) {
    const leg = SF.LEGS[s.leg], P = SF.PACES[paceKey];
    let W = SF.WEATHER[s.weatherKey];
    if (W.jacket && s.gear.jacket) W = Object.assign({}, W, W.jacket);
    const startAlt = SF.altAt(s.leg - 1);
    const avgAlt = startAlt + leg.gain / 2;
    const mi = leg.mi * frac;
    // legs drain
    let drain = mi * (leg.gain > 0 ? 4.5 : 3.5) * P.legs * W.legs * (avgAlt > 11000 ? 1.2 : 1);
    if (s.flags.wet) drain *= 1.1;
    if (s.flags.stomach) drain *= 1.1;
    const legsAvg = s.legs - drain / 2;
    // water
    const need = mi * (leg.gain > 0 ? 0.12 : 0.085) * P.water * W.water;
    let dry = 0;
    if (need > s.water) { dry = (need - s.water) / need; s.water = 0; } else s.water -= need;
    // time
    let t = baseLegMinutes(leg, startAlt) * frac * P.time * W.time * SF.GEAR[s.gear.pack].time;
    if (s.gear.jacket) t *= 1.01;
    if (legsAvg < 40) t *= 1 + (40 - Math.max(0, legsAvg)) / 40 * 0.6;
    if (dry) { t *= 1 + 0.5 * dry; drain += 12 * dry; }
    if (s.flags.blister && leg.gain < 0) t *= 1.08;
    s.legs = clamp(s.legs - drain, 0, 100);
    s.clock += t;
    return { t, dry };
  }

  function clone(s) { return Object.assign({}, s, { flags: Object.assign({}, s.flags) }); }

  SF.preview = function (state, paceKey) {
    const c = clone(state);
    const w0 = c.water, l0 = c.legs;
    const a = simPart(c, paceKey, 0.5), b = simPart(c, paceKey, 0.5);
    return { min: a.t + b.t, water: w0 - c.water, legs: l0 - c.legs, dry: a.dry || b.dry };
  };

  // rival's race clock at the end of leg i (Infinity if they never got there)
  SF.rivalEnd = function (state, i) {
    if (i < 0) return 0;
    if (state.ghost) { const sp = state.ghost.splits; return i < sp.length ? sp[i] : Infinity; }
    return state.course.rivalCum[i] + state.rivalAdj;
  };
  SF.rivalOut = function (state) { // where a ghost rival got pulled, if they did
    return state.ghost && state.ghost.dnf ? SF.LEGS[state.ghost.splits.length - 1].to : null;
  };
  function rivalGapAt(state, mid) {
    const end = SF.rivalEnd(state, state.leg);
    const rivalClock = mid ? (SF.rivalEnd(state, state.leg - 1) + end) / 2 : end;
    return state.clock - rivalClock; // > 0 means rival is ahead
  }
  function rivalLine(state, gap) {
    const out = SF.rivalOut(state);
    if (out && state.leg >= state.ghost.splits.length - 1 && !isFinite(gap)) return state.rivalName + ' got pulled at ' + out + ' in their run. Just you and the clock now.';
    if (Math.abs(gap) < 0.5) return state.rivalName + ' is right next to you.';
    return gap > 0 ? state.rivalName + ' is ' + SF.fmtGap(gap) + ' ahead.' : state.rivalName + ' is ' + SF.fmtGap(gap) + ' behind you.';
  }

  function buildQueue(state) {
    const i = state.leg, leg = SF.LEGS[i];
    const q = [];
    if (leg.zone === 'alpine' && state.weatherKey === 'storm') q.push({ kind: 'lightning' });
    if (i === 2 && !state.ghost) {
      const gap = rivalGapAt(state, true);
      if (Math.abs(gap) <= 15) q.push({ kind: 'rivalMeet', gap });
    }
    if (i === 8 && !state.ghost) q.push({ kind: 'showdown' });
    const pre = state.course.events[i];
    for (const id of pre) { if (q.length >= 2) break; q.push({ kind: 'event', id }); }
    return q;
  }

  // ---------- event helper ----------
  function makeApi(state, r, delta) {
    return {
      name: state.name, rivalName: state.rivalName, gear: state.gear, weather: state.weatherKey,
      rivalGap: state._gap || 0, rivalWasAhead: !!state._rivalAhead,
      r,
      time(m) { state.clock = Math.max(state.legStart, state.clock + m); delta.time += m; },
      legs(d) { const b = state.legs; state.legs = clamp(state.legs + d, 0, 100); delta.legs += state.legs - b; },
      water(d) { const b = state.water; state.water = d === 'full' ? state.cap : clamp(state.water + d, 0, state.cap); delta.water += state.water - b; },
      waterLeft() { return state.water; },
      karma(d) { state.karma += d; },
      flag(k, v) { state.flags[k] = v; },
      has(k) { return !!state.flags[k]; },
      stat(k) { state.stats[k] = (state.stats[k] || 0) + 1; },
      rival(m) { if (!state.ghost) state.rivalAdj += m; },
      luck(p) { return r() < clamp(p + state.karma * 0.03, 0.05, 0.95); },
    };
  }

  function currentEventDef(state) {
    const item = state.queue[0];
    if (!item) return null;
    if (item.kind === 'lightning') return SF.LIGHTNING;
    if (item.kind === 'rivalMeet') return SF.RIVAL_MEET;
    if (item.kind === 'showdown') return Math.abs(rivalGapAt(state, true)) <= 8 ? SF.RIVAL_SHOWDOWN.close : SF.RIVAL_SHOWDOWN.far;
    return SF.EVENTS.find(e => e.id === item.id);
  }

  function visibleChoices(def, api) { return def.choices.filter(ch => !ch.show || ch.show(api)); }

  // ---------- decisions ----------
  // finish the step after an event outcome has been shown
  SF.advance = function (state) {
    if (!state.needsAdvance) return;
    state.needsAdvance = false;
    arriveOrNext(state);
  };

  SF.decision = function (state) {
    if (state.needsAdvance) SF.advance(state);
    const leg = SF.LEGS[state.leg];
    const legLabel = 'Leg ' + (state.leg + 1) + ' of ' + SF.LEGS.length;
    if (state.done) return { phase: 'done' };

    if (state.phase === 'pace') {
      const wk = SF.weatherFor(state, state.leg, state.clock);
      state.weatherKey = wk;
      const W = SF.WEATHER[wk];
      const dir = paceKind(leg);
      const lines = [leg.intro];
      const nextAid = SF.LEGS.findIndex((l, j) => j >= state.leg && l.aid && l.aid !== 'finish');
      const notes = [];
      if (leg.aid && leg.aid !== 'finish') notes.push('💧 Aid station at the end of this leg: refill water, maybe eat.');
      else if (leg.aid === 'finish') notes.push('🏁 The finish line is at the end of this leg.');
      else if (nextAid > -1) notes.push('🚫 No aid on this leg. Next water: ' + SF.LEGS[nextAid].to + ' (end of leg ' + (nextAid + 1) + ').');
      if (leg.cutoff) notes.push('⏰ Cutoff: reach ' + leg.to.replace('the Finish', 'the finish') + ' by ' + SF.fmtClock(leg.cutoff) + '.');
      if (wk === 'clouds') lines.push('Dark clouds are stacking up over the peak.');
      const choices = ['easy', 'steady', 'send'].map(k => {
        const p = SF.preview(state, k);
        let hint = '~' + Math.round(p.min) + ' min · 💧 ' + p.water.toFixed(2) + ' L · 🦵 −' + Math.round(p.legs);
        if (p.dry) hint += ' · runs dry!';
        return { label: SF.PACES[k][dir], hint, key: k };
      });
      return {
        phase: 'pace', step: 'pace', aid: !!(leg.aid && leg.aid !== 'finish'), finish: leg.aid === 'finish', title: legLabel + ' · to ' + leg.to,
        meta: leg.mi.toFixed(1) + ' mi · ' + (leg.gain > 0 ? '↑' : '↓') + Math.abs(leg.gain).toLocaleString('en-US') + ' ft · ' + W.icon + ' ' + W.label,
        text: lines.join(' '), notes, prompt: 'Pick your pace for this leg', choices,
      };
    }

    if (state.phase === 'event') {
      const def = currentEventDef(state);
      const api = makeApi(state, () => 0.5, { time: 0, legs: 0, water: 0 });
      const text = typeof def.text === 'function' ? def.text(api) : def.text;
      return {
        phase: 'event', step: 'trail', aid: !!(leg.aid && leg.aid !== 'finish'), finish: leg.aid === 'finish',
        title: legLabel + ' · on the trail' + (state.step + state.queue.length > 1 ? ' (' + (state.step + 1) + ' of ' + (state.step + state.queue.length) + ')' : ''), meta: SF.WEATHER[state.weatherKey].icon + ' ' + SF.WEATHER[state.weatherKey].label,
        text, prompt: 'What do you do?', choices: visibleChoices(def, api).map(c => ({ label: c.label, hint: c.hint })),
        big: state.queue[0].kind !== 'event',
      };
    }

    if (state.phase === 'arrive') {
      const split = state.clock - state.legStart;
      const gap = rivalGapAt(state, false);
      const lines = [];
      lines.push('Leg time ' + SF.fmtRace(split).replace(/^0:/, '') + '. Race clock ' + SF.fmtRace(state.clock) + ' (' + SF.fmtClock(state.clock) + ').');
      lines.push(rivalLine(state, gap));
      if (leg.cutoff) lines.push('You made the cutoff with ' + Math.round(leg.cutoff - state.clock) + ' min to spare.');
      const r = rng(hash32('flavor', state.seed, state.leg));
      let choices;
      if (leg.aid === 'full') {
        lines.push(SF.AID_LINES[Math.floor(r() * SF.AID_LINES.length)]);
        const food = SF.AID_FOOD[Math.floor(r() * SF.AID_FOOD.length)];
        state._food = food;
        choices = [
          { label: 'Grab and go', hint: '+1 min · refill water' },
          { label: 'Sit and refuel', hint: '+5 min · refill · 🦵 +25' + (state.flags.wet ? ' · dry socks' : '') + ' · ' + food },
          { label: 'Skip it', hint: 'No time to lose' },
        ];
      } else if (leg.aid === 'summit') {
        lines.push('A volunteer with frozen eyebrows is pouring water from a jug.');
        choices = [
          { label: 'Refill and tag the sign', hint: '+1 min · refill water' },
          { label: 'Summit selfie', hint: '+3 min · refill · worth it?' },
          { label: 'Turn and burn', hint: 'Straight back down' },
        ];
      } else {
        choices = [{ label: 'Keep moving', hint: '' }];
      }
      const isAid = !!(leg.aid && leg.aid !== 'finish');
      return { phase: 'arrive', step: 'arrive', aid: isAid, title: (isAid ? '💧 Aid station · ' : 'End of leg ' + (state.leg + 1) + ' · ') + leg.to, meta: '', text: lines.join(' '), prompt: isAid ? 'Stop or keep going?' : '', choices };
    }
    return { phase: state.phase };
  };

  function snapshot(state) { return { time: state.clock, legs: state.legs, water: state.water }; }
  function finishDelta(state, before) {
    return { time: state.clock - before.time, legs: state.legs - before.legs, water: state.water - before.water };
  }

  function halfLeg(state) {
    const res = simPart(state, state.pace, 0.5);
    if (res.dry && !state.dryLegs.includes(state.leg)) { state.dryLegs.push(state.leg); state.stats.dry = (state.stats.dry || 0) + 1; }
    if (state.legs <= 0) state.flags.bonked = true;
    state.lowLegs = Math.min(state.lowLegs, state.legs);
    return res;
  }

  function arriveOrNext(state) {
    if (state.queue.length) { state.phase = 'event'; return; }
    halfLeg(state);
    const leg = SF.LEGS[state.leg];
    state.splits.push(state.clock);
    if (leg.cutoff && state.clock > leg.cutoff) {
      state.done = true; state.dnf = { at: leg.to.replace('the Finish', 'the finish'), by: state.clock - leg.cutoff, leg: state.leg };
      state.phase = 'done'; return;
    }
    if (leg.aid === 'finish') { state.done = true; state.phase = 'done'; return; }
    state.phase = 'arrive';
  }

  SF.choose = function (state, idx) {
    const before = snapshot(state);
    const leg = SF.LEGS[state.leg];
    let text = '';

    if (state.phase === 'pace') {
      const key = ['easy', 'steady', 'send'][idx] || 'steady';
      state.weatherKey = SF.weatherFor(state, state.leg, state.clock);
      state.pace = key; state.legStart = state.clock;
      state.paces = state.paces || []; state.paces.push(key);
      halfLeg(state);
      state.queue = buildQueue(state);
      state.step = 0;
      arriveOrNext(state);
      return { text: '', delta: finishDelta(state, before), moved: true };
    }

    if (state.phase === 'event') {
      const item = state.queue[0];
      const def = currentEventDef(state);
      state._gap = rivalGapAt(state, true);
      if (item.kind === 'rivalMeet') {
        state._rivalAhead = item.gap > 0;
        state.rivalAdj += item.gap; // they're together now
        state.rivalMet = true;
      }
      const r = rng(hash32('roll', state.seed, state.leg, state.step, idx));
      const delta = { time: 0, legs: 0, water: 0 };
      const api = makeApi(state, r, delta);
      const ch = visibleChoices(def, api)[idx] || visibleChoices(def, api)[0];
      text = ch.go(api);
      state.queue.shift(); state.step++;
      state.needsAdvance = true;
      return { text, delta, moved: false };
    }

    if (state.phase === 'arrive') {
      if (leg.aid === 'full') {
        if (idx === 0) { state.clock += 1; state.water = state.cap; text = 'Bottle topped off. You\u2019re out in a flash.'; }
        else if (idx === 1) {
          state.clock += 5; state.water = state.cap; state.legs = clamp(state.legs + 25, 0, 100);
          state.flags.wet = false; state.flags.stomach = false; state.stats.sitdowns = (state.stats.sitdowns || 0) + 1;
          text = 'You sit on a cooler and eat ' + state._food + '. Your legs remember who they are.';
        } else text = 'You blow through the aid station to confused applause.';
      } else if (leg.aid === 'summit') {
        if (idx === 0) { state.clock += 1; state.water = state.cap; text = 'You slap the summit sign. 13,900 feet. Halfway.'; }
        else if (idx === 1) { state.clock += 3; state.water = state.cap; state.stats.selfie = 1; text = 'Windblown, squinting, slightly blue. Perfect summit selfie.'; }
        else text = 'No time for the view. You spin around and start down.';
      }
      const delta = finishDelta(state, before);
      state.leg++; state.phase = 'pace';
      return { text, delta, moved: false };
    }
    return { text: '', delta: finishDelta(state, before) };
  };

  // ---------- results ----------
  function fieldTimes(seed) {
    const r = rng(seed), out = [];
    for (let i = 0; i < 280; i++) {
      const z = Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
      out.push(414 + z * 50);
    }
    return out;
  }

  SF.results = function (state) {
    const finished = state.done && !state.dnf;
    const field = fieldTimes(state.course.fieldSeed);
    const finishers = field.filter(t => t <= 445);
    const rivalFinish = state.ghost && state.ghost.dnf ? Infinity : SF.rivalEnd(state, SF.LEGS.length - 1);
    const res = {
      finished, dnf: state.dnf, time: state.clock, seed: state.seed,
      cutoffBuffer: 445 - state.clock, rivalFinish, rivalGap: rivalFinish - state.clock, rivalOut: SF.rivalOut(state),
      place: finished ? 1 + finishers.filter(t => t < state.clock).length : null,
      finishers: finishers.length + (finished ? 1 : 0), stats: state.stats, badges: [],
      stormHit: state.dryLegs, karma: state.karma,
    };
    const st = state.stats, B = res.badges;
    if (finished) {
      if (state.clock < 350) B.push(['🐐', 'Mountain Goat', 'Under 5:50']);
      else if (state.clock > 430) B.push(['🧹', 'Sweeper\u2019s Best Friend', 'Within 15 min of the cutoff']);
    }
    if (!st.dry) B.push(['🐪', 'Camel', 'Never ran out of water']);
    if (st.cuts >= 2) B.push(['✂️', 'Course Cutter', 'Took shortcuts']);
    if (state.karma >= 3) B.push(['😇', 'Trail Angel', 'Great karma']);
    if (state.karma <= -3) B.push(['😈', 'Trail Gremlin', 'Terrible karma']);
    if (st.goat) B.push(['🐐', 'Goat Whisperer', 'Befriended a goat']);
    if (st.stormrun) B.push(['⚡', 'Storm Chaser', 'Outran a thunderstorm']);
    if (st.jacketwin) B.push(['🧥', 'Packed Smart', 'The jacket paid off']);
    if (state.flags.bonked) B.push(['🧟', 'Bonk Survivor', 'Ran your legs to zero']);
    if (st.selfie) B.push(['🤳', 'Summit Selfie', 'Pics or it didn\u2019t happen']);
    if (st.shorts) B.push(['🩳', 'Shortsless', 'Butt-slid the scree']);
    if (st.caught) B.push(['🌲', 'Seen by the Hiking Club', 'You know what you did']);
    if (st.dogs) B.push(['🐕', 'Good Dog Detector', 'Stopped for the dog']);
    if (!st.sitdowns && finished) B.push(['🚀', 'No Chairs', 'Never sat at an aid station']);
    return res;
  };

  // query string for a challenge link: course, runner name and leg splits
  SF.challengeQuery = function (state) {
    const sp = state.splits.map(m => Math.round(m * 60).toString(36)).join('.');
    return 'course=' + state.seed + '&vs=' + encodeURIComponent(state.name) + '&s=' + sp + (state.dnf ? '&d=1' : '');
  };
  SF.parseChallenge = function (params) {
    const s = params.get('s'), vs = params.get('vs');
    if (!s || !vs) return null;
    const splits = s.split('.').map(x => parseInt(x, 36) / 60).filter(x => x > 0 && isFinite(x));
    for (let i = 1; i < splits.length; i++) if (splits[i] < splits[i - 1]) return null;
    if (!splits.length || splits.length > SF.LEGS.length) return null;
    const dnf = params.get('d') === '1' || splits.length < SF.LEGS.length;
    return { name: vs.slice(0, 20), splits, dnf };
  };

  SF.shareText = function (state, url) {
    const res = SF.results(state);
    const lines = ['⛰️ Crooked Peak · Course #' + state.seed];
    if (res.finished) {
      lines.push(state.name + ' finished the ' + SF.RACE.name + ' in ' + SF.fmtRace(res.time));
      lines.push('Place ' + res.place + ' of ' + res.finishers + ' · beat the cutoff by ' + Math.round(res.cutoffBuffer) + ' min');
    } else {
      lines.push('🚩 ' + state.name + ' got pulled at ' + res.dnf.at + ', missed the cutoff by ' + Math.max(1, Math.round(res.dnf.by)) + ' min');
    }
    const who = state.ghost ? state.rivalName + '\u2019s run' : state.rivalName;
    if (res.finished) {
      if (res.rivalOut) lines.push('🏆 ' + state.rivalName + ' got pulled at ' + res.rivalOut + '. I finished.');
      else lines.push(res.rivalGap > 0 ? '🏆 Beat ' + who + ' by ' + SF.fmtGap(res.rivalGap) : '😤 ' + who + ' beat me by ' + SF.fmtGap(-res.rivalGap));
    }
    const bits = [];
    bits.push('💧 ran dry ' + (res.stats.dry || 0) + '×');
    if (res.stats.cuts) bits.push('✂️ ' + res.stats.cuts + ' shortcut' + (res.stats.cuts > 1 ? 's' : ''));
    if (res.stats.stormrun || res.stats.hunkered || res.stats.jacketwin) bits.push('⛈️ caught in the storm');
    if (res.stats.goat) bits.push('🐐 made a friend');
    lines.push(bits.join(' · '));
    lines.push('Race my run on the same course: ' + url);
    return lines.join('\n');
  };
})(typeof window !== 'undefined' ? window : globalThis);
