/* Summit Fever UI. All game rules live in engine.js. */
(function () {
  const SF = window.SF;
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sf.' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sf.' + k, v); } catch (e) { /* private mode */ } },
  };

  // ---------- course selection ----------
  const params = new URLSearchParams(location.search);
  const daily = SF.dailyCourse();
  let course = parseInt(params.get('course'), 10);
  let courseKind = 'shared';
  if (!(course > 0)) { course = daily; courseKind = 'daily'; }
  if (course === daily) courseKind = 'daily';
  let challenge = SF.parseChallenge(params);

  const setup = {
    pack: store.get('pack', 'vest'),
    jacket: store.get('jacket', 'yes'),
  };
  let state = null;
  let busy = false;

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }

  function shareUrl(s) { return location.origin + location.pathname + '?' + SF.challengeQuery(s); }

  function refreshTitle() {
    $('courseLabel').textContent = (courseKind === 'daily' ? "Today's course #" : 'Course #') + course;
    const cb = $('challengeBox'), ri = $('rivalInput');
    if (challenge) {
      const last = challenge.splits[challenge.splits.length - 1];
      cb.hidden = false;
      $('challengeText').textContent = challenge.dnf
        ? challenge.name + ' got pulled at ' + SF.LEGS[challenge.splits.length - 1].to + ' on this course. Can you finish? You\u2019ll race their exact run.'
        : challenge.name + ' finished this course in ' + SF.fmtRace(last) + '. You\u2019ll race their exact run, leg by leg.';
      ri.value = challenge.name; ri.disabled = true;
    } else {
      cb.hidden = true;
      if (ri.disabled) { ri.disabled = false; ri.value = store.get('rival', ''); }
    }
    const best = parseFloat(store.get('best.' + course, ''));
    const bl = $('bestLine');
    if (best > 0) { bl.hidden = false; bl.textContent = 'Your best on this course: ' + SF.fmtRace(best); } else bl.hidden = true;
    document.querySelectorAll('.seg').forEach(seg => {
      const g = seg.dataset.group;
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.val === setup[g]));
    });
  }

  document.querySelectorAll('.seg').forEach(seg => {
    seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      setup[seg.dataset.group] = b.dataset.val; store.set(seg.dataset.group, b.dataset.val); refreshTitle();
    });
  });

  $('nameInput').value = store.get('name', '');
  $('rivalInput').value = store.get('rival', '');

  $('newCourseBtn').addEventListener('click', () => {
    course = 1000 + Math.floor(Math.random() * 99000); courseKind = 'random'; challenge = null;
    history.replaceState(null, '', '?course=' + course);
    refreshTitle();
  });

  $('startBtn').addEventListener('click', startRace);
  $('againBtn').addEventListener('click', startRace);
  $('menuBtn').addEventListener('click', () => { refreshTitle(); show('titleScreen'); });

  function startRace() {
    const name = $('nameInput').value.trim(), rival = $('rivalInput').value.trim();
    store.set('name', name); if (!challenge) store.set('rival', rival);
    state = SF.newRace({ seed: course, name: name || 'You', rival: rival || 'Jared', pack: setup.pack, jacket: setup.jacket === 'yes', ghost: challenge });
    $('youKey').textContent = state.name; $('rivalKey').textContent = state.rivalName;
    drawProfileBase();
    view = viewOf(state);
    paintHud(view);
    show('raceScreen');
    render();
  }

  // ---------- profile ----------
  const W = 340, H = 64, PAD = 6;
  let cum = [], alts = [], totalMi = 0;
  function computeCourse() {
    cum = [0]; alts = [SF.RACE.startAlt];
    SF.LEGS.forEach((l, i) => { cum.push(cum[i] + l.mi); alts.push(alts[i] + l.gain); });
    totalMi = cum[cum.length - 1];
  }
  computeCourse();
  const minAlt = Math.min.apply(null, alts), maxAlt = Math.max.apply(null, alts);
  const X = mi => PAD + (mi / totalMi) * (W - PAD * 2);
  const Y = alt => H - PAD - ((alt - minAlt) / (maxAlt - minAlt)) * (H - PAD * 2 - 6);
  function altAtMi(mi) {
    for (let i = 1; i < cum.length; i++) if (mi <= cum[i]) {
      const f = (mi - cum[i - 1]) / (cum[i] - cum[i - 1]);
      return alts[i - 1] + (alts[i] - alts[i - 1]) * f;
    }
    return alts[alts.length - 1];
  }
  function drawProfileBase() {
    const pts = cum.map((m, i) => X(m).toFixed(1) + ',' + Y(alts[i]).toFixed(1)).join(' ');
    let svg = '<defs><linearGradient id="pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b7fd1" stop-opacity=".75"/><stop offset="1" stop-color="#8b7fd1" stop-opacity=".08"/></linearGradient></defs>';
    svg += '<polygon points="' + X(0) + ',' + H + ' ' + pts + ' ' + X(totalMi) + ',' + H + '" fill="url(#pf)"/>';
    svg += '<polyline points="' + pts + '" fill="none" stroke="#c9c0ff" stroke-width="1.6" stroke-linejoin="round"/>';
    SF.LEGS.forEach((l, i) => {
      if (l.cutoff) {
        const x = X(cum[i + 1]);
        svg += '<line x1="' + x + '" x2="' + x + '" y1="' + (Y(alts[i + 1]) - 2) + '" y2="' + H + '" stroke="#ffd166" stroke-width="1" stroke-dasharray="2 2" opacity=".8"/>';
      }
    });
    $('profile').innerHTML = svg;
    const wrap = $('profileWrap');
    wrap.querySelectorAll('.pmark, .pdot').forEach(n => n.remove());
    const pct = (mi, alt) => ({ left: (X(mi) / W * 100) + '%', top: (Y(alt) / H * 100) + '%' });
    SF.LEGS.forEach((l, i) => {
      if (!l.aid) return;
      const m = document.createElement('span'); m.className = 'pmark';
      m.textContent = l.aid === 'finish' ? '🏁' : '💧';
      const p = pct(cum[i + 1], alts[i + 1]); m.style.left = p.left; m.style.top = 'calc(' + p.top + ' - 4px)';
      wrap.appendChild(m);
    });
    ['rival', 'you'].forEach(k => { const d = document.createElement('span'); d.className = 'pdot ' + k; d.id = k + 'Dot'; wrap.appendChild(d); });
    const strip = $('legStrip'); strip.innerHTML = '';
    SF.LEGS.forEach((l, i) => {
      const seg = document.createElement('div'); seg.className = 'seg-leg'; seg.style.flex = String(l.mi);
      seg.textContent = String(i + 1);
      if (l.aid && l.aid !== 'finish') { const a = document.createElement('span'); a.className = 'aidpin'; a.textContent = '💧'; seg.appendChild(a); }
      strip.appendChild(seg);
    });
  }

  // ---------- view model (what the HUD shows) ----------
  let view = null;
  function youMiles(s) {
    if (s.done) return s.dnf ? cum[s.dnf.leg + 1] : totalMi;
    if (s.phase === 'event' || s.needsAdvance) return cum[s.leg] + SF.LEGS[s.leg].mi / 2;
    if (s.phase === 'arrive') return cum[s.leg + 1];
    return cum[s.leg];
  }
  function rivalMiles(s, clock) {
    let prevT = 0;
    for (let i = 0; i < SF.LEGS.length; i++) {
      const t = SF.rivalEnd(s, i);
      if (!isFinite(t)) return cum[i];
      if (clock <= t) { const f = Math.max(0, (clock - prevT) / Math.max(1, t - prevT)); return cum[i] + SF.LEGS[i].mi * Math.min(1, f); }
      prevT = t;
    }
    return totalMi;
  }
  function viewOf(s) {
    return { clock: s.clock, water: s.water, legs: s.legs, mi: youMiles(s), rmi: rivalMiles(s, s.clock) };
  }
  function lerp(a, b, f) { return a + (b - a) * f; }

  function paintHud(v) {
    $('raceClock').textContent = SF.fmtRace(v.clock);
    $('todClock').textContent = SF.fmtClock(v.clock);
    $('waterText').textContent = v.water.toFixed(2) + ' L';
    $('legsText').textContent = Math.round(v.legs);
    const wf = $('waterFill'), lf = $('legsFill');
    wf.style.width = (v.water / state.cap * 100).toFixed(1) + '%';
    lf.style.width = v.legs.toFixed(1) + '%';
    wf.classList.toggle('low', v.water < 0.15);
    lf.classList.toggle('low', v.legs < 30);
    const yd = $('youDot'), rd = $('rivalDot');
    if (yd) { yd.style.left = (X(v.mi) / W * 100) + '%'; yd.style.top = (Y(altAtMi(v.mi)) / H * 100) + '%'; }
    if (rd) { rd.style.left = (X(v.rmi) / W * 100) + '%'; rd.style.top = (Y(altAtMi(v.rmi)) / H * 100) + '%'; }
    const arrived = state.phase === 'arrive' || state.done;
    document.querySelectorAll('#legStrip .seg-leg').forEach((seg, i) => {
      const done = i < state.leg || (arrived && i === state.leg);
      seg.classList.toggle('done', done);
      seg.classList.toggle('now', !done && i === state.leg);
    });
    const wk = state.weatherKey || SF.weatherFor(state, state.leg, state.clock);
    const wx = SF.WEATHER[wk];
    $('wxChip').textContent = wx.icon + ' ' + wx.label;
    $('wxChip').classList.toggle('bad', wk === 'storm' || wk === 'rain' || wk === 'hot');
    const nextCut = SF.LEGS.findIndex((l, i) => l.cutoff && i >= state.leg && !(state.phase === 'arrive' && i === state.leg));
    $('cutoffKey').textContent = nextCut > -1 && !state.done ? '⏰ ' + shortName(SF.LEGS[nextCut].to) + ' by ' + SF.fmtClock(SF.LEGS[nextCut].cutoff) : '';
  }
  function shortName(n) { return n.replace('Crooked Peak ', '').replace('the Finish', 'Finish'); }

  function animateTo(target, ms, done) {
    const from = view;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !from) { view = target; paintHud(view); done(); return; }
    const t0 = performance.now();
    function frame(now) {
      const f = Math.max(0, Math.min(1, (now - t0) / ms)), e = 1 - Math.pow(1 - f, 3);
      paintHud({
        clock: lerp(from.clock, target.clock, e), water: lerp(from.water, target.water, e), legs: lerp(from.legs, target.legs, e),
        mi: lerp(from.mi, target.mi, e), rmi: lerp(from.rmi, target.rmi, e),
      });
      if (f < 1) requestAnimationFrame(frame); else { view = target; paintHud(view); done(); }
    }
    requestAnimationFrame(frame);
  }

  // ---------- card ----------
  function setCard(o) {
    const card = $('card');
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    card.classList.toggle('alert', !!o.alert);
    $('cardTitle').textContent = o.title || '';
    $('cardMeta').textContent = o.meta || '';
    $('cardText').textContent = o.text || '';
    const st = $('cardSteps'); st.innerHTML = '';
    if (o.step) {
      const names = [['pace', 'Pace'], ['trail', 'On the trail'], ['arrive', 'Arrive']];
      if (o.aid) names.push(['aid', '💧 Aid stop']);
      if (o.finish) names[2] = ['arrive', '🏁 Finish'];
      const cur = names.findIndex(n => n[0] === o.step);
      names.forEach((n, i) => {
        if (i) { const a = document.createElement('span'); a.className = 'stp arrow'; a.textContent = '›'; st.appendChild(a); }
        const e = document.createElement('span'); e.className = 'stp' + (i < cur ? ' done' : i === cur ? ' now' : ''); e.textContent = n[1]; st.appendChild(e);
      });
    }
    const nb = $('cardNotes'); nb.innerHTML = '';
    (o.notes || []).forEach(t => { const e = document.createElement('div'); e.className = 'note' + (t.startsWith('⏰') || t.startsWith('🚫') ? ' warn' : ''); e.textContent = t; nb.appendChild(e); });
    $('cardPrompt').textContent = o.prompt || '';
    const dEl = $('cardDelta'); dEl.innerHTML = '';
    (o.chips || []).forEach(c => { const s = document.createElement('span'); s.className = 'chip ' + (c.cls || ''); s.textContent = c.text; dEl.appendChild(s); });
    const box = $('choices'); box.innerHTML = '';
    o.choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'choice' + (c.go ? ' go' : '');
      b.innerHTML = '<b></b>' + (c.hint ? '<small></small>' : '');
      b.querySelector('b').textContent = c.label;
      if (c.hint) b.querySelector('small').textContent = c.hint;
      b.addEventListener('click', () => { if (busy) return; c.onPick ? c.onPick() : pick(i); });
      box.appendChild(b);
    });
  }
  function lockButtons() { busy = true; document.querySelectorAll('#choices button').forEach(b => { b.disabled = true; }); }

  function chipsFor(d) {
    const out = [];
    if (Math.abs(d.time) >= 0.05) out.push({ text: '⏱ ' + (d.time > 0 ? '+' : '−') + SF.fmtGap(d.time), cls: d.time > 0 ? 'bad' : 'good' });
    if (Math.abs(d.legs) >= 0.5) out.push({ text: '🦵 ' + (d.legs > 0 ? '+' : '−') + Math.round(Math.abs(d.legs)), cls: d.legs > 0 ? 'good' : 'bad' });
    if (Math.abs(d.water) >= 0.01) out.push({ text: '💧 ' + (d.water > 0 ? '+' : '−') + Math.abs(d.water).toFixed(2) + ' L', cls: d.water > 0 ? 'good' : 'bad' });
    return out;
  }

  let current = null;
  function render() {
    if (state.done) return finish();
    current = SF.decision(state);
    if (current.phase === 'done' || state.done) return finish();
    paintHud(view);
    setCard({
      title: current.title, meta: current.meta, text: current.text, prompt: current.prompt, alert: current.big,
      notes: current.notes, step: current.phase === 'arrive' && current.aid ? 'aid' : current.step, aid: current.aid, finish: current.finish,
      choices: current.choices.map(c => ({ label: c.label, hint: c.hint, go: current.choices.length === 1 })),
    });
    busy = false;
  }

  function pick(i) {
    lockButtons();
    const phase = current.phase;
    const res = SF.choose(state, i);
    if (phase === 'pace') {
      animateTo(viewOf(state), 1100, () => {
        if (state.done) finish(); else render();
      });
      return;
    }
    const chips = chipsFor(res.delta);
    if (phase === 'arrive' && !res.text) { view = viewOf(state); render(); return; }
    // show outcome, HUD shows the choice's effect only
    animateTo(viewOf(state), 450, () => {
      setCard({
        title: phase === 'event' ? 'What happened' : '💧 Aid station', text: res.text, chips,
        step: phase === 'event' ? 'trail' : 'aid', aid: current.aid, finish: current.finish,
        choices: [{ label: 'Continue', go: true, onPick: continueOn }],
      });
      busy = false;
    });
  }

  function continueOn() {
    lockButtons();
    if (state.needsAdvance) {
      SF.advance(state);
      animateTo(viewOf(state), 900, () => { if (state.done) finish(); else render(); });
    } else { view = viewOf(state); render(); }
  }

  // ---------- results ----------
  function finish() {
    busy = false;
    const res = SF.results(state);
    const hero = document.querySelector('.result-hero');
    hero.classList.toggle('dnf', !res.finished);
    if (res.finished) {
      $('resKicker').textContent = 'Finished · Course #' + state.seed;
      $('resTime').textContent = SF.fmtRace(res.time);
      const who = state.ghost ? state.rivalName + '\u2019s run' : state.rivalName;
      $('resSub').textContent = res.rivalOut ? state.rivalName + ' got pulled at ' + res.rivalOut + ' and you finished. Frame it.'
        : res.rivalGap > 0 ? 'You beat ' + who + ' by ' + SF.fmtGap(res.rivalGap) + '. Frame it.'
        : who + ' beat you by ' + SF.fmtGap(-res.rivalGap) + '. Rematch?';
      const prev = parseFloat(store.get('best.' + state.seed, ''));
      if (!(prev > 0) || res.time < prev) {
        store.set('best.' + state.seed, String(res.time));
        if (prev > 0) $('resSub').textContent += ' New personal best!';
      }
    } else {
      $('resKicker').textContent = 'Pulled from the race · Course #' + state.seed;
      $('resTime').textContent = 'DNF';
      $('resSub').textContent = 'You reached ' + res.dnf.at + ' ' + SF.fmtGap(Math.max(res.dnf.by, 0.1)) + ' after the cutoff. The sweeper was very nice about it.';
    }
    const grid = $('resGrid'); grid.innerHTML = '';
    const stats = res.finished ? [
      ['Place', res.place + ' of ' + res.finishers],
      ['Cutoff', 'beat by ' + Math.round(res.cutoffBuffer) + ' min'],
      [state.rivalName, isFinite(res.rivalFinish) ? SF.fmtRace(res.rivalFinish) : 'Pulled'],
      ['Ran dry', (res.stats.dry || 0) + (res.stats.dry === 1 ? ' time' : ' times')],
    ] : [
      ['Made it to', res.dnf.at],
      ['Race clock', SF.fmtRace(res.time)],
      ['Ran dry', (res.stats.dry || 0) + (res.stats.dry === 1 ? ' time' : ' times')],
      ['Shortcuts', String(res.stats.cuts || 0)],
    ];
    stats.forEach(([k, v]) => { const d = document.createElement('div'); d.className = 'stat'; d.innerHTML = '<small></small><b></b>'; d.querySelector('small').textContent = k; d.querySelector('b').textContent = v; grid.appendChild(d); });
    const bx = $('badges'); bx.innerHTML = '';
    res.badges.slice(0, 6).forEach(([icon, name, why]) => {
      const d = document.createElement('div'); d.className = 'badge';
      d.innerHTML = '<span></span><div><b></b><small></small></div>';
      d.querySelector('span').textContent = icon; d.querySelector('b').textContent = name; d.querySelector('small').textContent = why;
      bx.appendChild(d);
    });
    $('shareText').textContent = SF.shareText(state, shareUrl(state));
    $('copyNote').textContent = '';
    $('shareBtn').hidden = !navigator.share;
    $('copyBtn').style.gridColumn = navigator.share ? '' : '1 / -1';
    show('resultScreen');
  }

  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise((ok, fail) => {
      const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
      ta.remove();
    });
  }
  $('copyBtn').addEventListener('click', () => {
    copyText($('shareText').textContent).then(() => { $('copyNote').textContent = 'Copied. Go ruin someone\u2019s day.'; },
      () => { $('copyNote').textContent = 'Couldn\u2019t copy. Press and hold the text above instead.'; });
  });
  $('shareBtn').addEventListener('click', () => {
    navigator.share({ text: $('shareText').textContent }).catch(() => {});
  });

  refreshTitle();

  // Testing aid: add #demo to the address to watch a bot play a whole race fast.
  if (location.hash === '#demo') {
    let n = 0;
    startRace();
    const timer = setInterval(() => {
      if (!$('raceScreen').classList.contains('active')) { clearInterval(timer); return; }
      if (busy) return;
      const btns = document.querySelectorAll('#choices button');
      if (!btns.length) return;
      let i = 0;
      if (current && current.phase === 'pace' && btns.length === 3) i = state.legs > 60 ? 2 : 1;
      else if (current && current.phase === 'arrive' && btns.length === 3) i = state.legs < 55 ? 1 : 0;
      else i = (n++) % btns.length;
      btns[Math.min(i, btns.length - 1)].click();
    }, 300);
  }
})();
