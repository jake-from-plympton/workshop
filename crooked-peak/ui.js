/* Crooked Peak UI. All game rules live in engine.js. */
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

  // ---------- group races (shared leaderboard in Supabase) ----------
  // The publishable key is safe in a public page: the database only lets it call
  // cp_create_challenge, cp_post_entry and cp_get_board, which check their inputs.
  const SB = { url: 'https://uvvszkfotfieaejosrde.supabase.co', key: 'sb_publishable_EFZcHtd1SmANdgmjLy5HSQ_8nOrAZNE' };
  async function rpc(fn, body) {
    const res = await fetch(SB.url + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { /* not json */ }
    if (!res.ok) throw new Error((data && data.message) || ('HTTP ' + res.status));
    return data;
  }
  const groupCode = (params.get('c') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  let group = null; // { code, course, host, entries }
  let groupFailed = false;
  if (groupCode) challenge = null;
  function groupUrl(code) { return location.origin + location.pathname + '?c=' + code; }
  function entryTime(e) { return e.dnf ? null : e.finish_sec / 60; }
  function groupRival(myName) {
    if (!group) return null;
    const me = (myName || '').trim().toLowerCase();
    const e = group.entries.find(x => x.name.trim().toLowerCase() !== me);
    if (!e) return null;
    return { name: e.name, splits: e.splits.map(v => v / 60), dnf: e.dnf };
  }
  function renderBoard(el, entries, myName, max) {
    el.innerHTML = '';
    const me = (myName || '').trim().toLowerCase();
    entries.slice(0, max).forEach(e => {
      const li = document.createElement('li');
      if (e.dnf) li.classList.add('out');
      if (e.name.trim().toLowerCase() === me) li.classList.add('me');
      li.innerHTML = '<b></b><span></span>';
      li.querySelector('b').textContent = e.name;
      li.querySelector('span').textContent = e.dnf ? 'Pulled at ' + SF.LEGS[e.splits.length - 1].to.replace('the Finish', 'the finish') : SF.fmtRace(entryTime(e));
      el.appendChild(li);
    });
    if (entries.length > max) { const li = document.createElement('li'); li.className = 'more'; li.textContent = '+ ' + (entries.length - max) + ' more'; el.appendChild(li); }
  }
  async function loadGroup(code) {
    const b = await rpc('cp_get_board', { p_code: code });
    if (!b) throw new Error('not found');
    group = { code: b.code, course: b.course, host: b.host, entries: b.entries || [] };
    course = group.course; courseKind = 'group';
    return group;
  }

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
    $('courseLabel').textContent = (groupCode && !group && !groupFailed) ? 'Group race' : (courseKind === 'daily' ? "Today's course #" : courseKind === 'group' ? 'Group race · Course #' : 'Course #') + course;
    $('newCourseBtn').hidden = !!group || (!!groupCode && !groupFailed);
    const gb = $('groupBox');
    if (group) {
      gb.hidden = false;
      const n = group.entries.length;
      $('groupKicker').textContent = 'Group race · ' + n + (n === 1 ? ' runner' : ' runners') + ' so far';
      const lead = groupRival($('nameInput').value);
      $('groupText').textContent = group.host + ' started this race. ' + (lead ? 'Your rival is ' + lead.name + '\u2019s run, the best on the board.' : n ? 'Your run is the only one on the board so far.' : 'Nobody has raced yet, so you set the time to beat.');
      renderBoard($('groupBoard'), group.entries, $('nameInput').value, 8);
    } else if (groupCode && !groupFailed) {
      gb.hidden = false; $('groupKicker').textContent = 'Group race'; $('groupText').textContent = 'Loading the leaderboard\u2026'; $('groupBoard').innerHTML = '';
    } else gb.hidden = true;
    const cb = $('challengeBox'), ri = $('rivalInput');
    const gr = group && groupRival($('nameInput').value);
    if (gr) { ri.value = gr.name; ri.disabled = true; cb.hidden = true; }
    else if (group) { cb.hidden = true; if (ri.disabled) { ri.disabled = false; ri.value = store.get('rival', ''); } }
    else if (challenge) {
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
    if (groupCode && !group && !groupFailed) { $('groupText').textContent = 'Still loading the leaderboard. Try again in a second.'; return; }
    const ghost = group ? groupRival(name) : challenge;
    store.set('name', name); if (!ghost) store.set('rival', rival);
    state = SF.newRace({ seed: course, name: name || (group ? 'Runner' : 'You'), rival: rival || 'Jared', pack: setup.pack, jacket: setup.jacket === 'yes', ghost });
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
    if (group) {
      $('shareLabel').textContent = 'Invite more racers';
      $('shareHelp').textContent = 'Anyone who opens this link joins the same race and leaderboard.';
      $('shareText').textContent = SF.shareText(state, groupUrl(group.code)).replace('Race my run on the same course:', 'Join our race:');
      postGroupResult(state);
    } else {
      $('resBoardBox').hidden = true;
      $('shareLabel').textContent = 'Challenge a friend';
      $('shareHelp').textContent = 'Send this. Whoever opens the link races your exact run on this course.';
      $('shareText').textContent = SF.shareText(state, shareUrl(state));
    }
    $('copyNote').textContent = '';
    $('shareBtn').hidden = !navigator.share;
    $('copyBtn').style.gridColumn = navigator.share ? '' : '1 / -1';
    show('resultScreen');
  }

  async function postGroupResult(s) {
    const box = $('resBoardBox'); box.hidden = false;
    $('resBoardTitle').textContent = 'Leaderboard · saving your time\u2026';
    renderBoard($('resBoard'), group.entries, s.name, 10);
    try {
      if (!s._posted) {
        s._posted = true;
        await rpc('cp_post_entry', { p_code: group.code, p_name: s.name, p_splits: s.splits.map(m => Math.round(m * 60)), p_dnf: !!s.dnf });
      }
      await loadGroup(group.code);
      $('resBoardTitle').textContent = 'Leaderboard · ' + group.entries.length + (group.entries.length === 1 ? ' runner' : ' runners');
      renderBoard($('resBoard'), group.entries, s.name, 10);
    } catch (e) {
      $('resBoardTitle').textContent = 'Leaderboard · couldn\u2019t save your time just now';
    }
  }

  // invite: one press makes the group race (if needed) and copies its link
  const INVITE_LABEL = '🔗 Copy invite link';
  function inviteDone(msg) {
    const btn = $('inviteBtn');
    btn.textContent = msg; btn.classList.add('copied');
    clearTimeout(inviteDone.t);
    inviteDone.t = setTimeout(() => { btn.textContent = INVITE_LABEL; btn.classList.remove('copied'); }, 2500);
  }
  function inviteFallback(url, msg) {
    $('inviteLink').value = url || '';
    $('inviteBox').hidden = !url;
    $('inviteNote').textContent = msg;
    if (url) { const i = $('inviteLink'); i.focus(); i.select(); }
  }
  $('inviteBtn').addEventListener('click', () => {
    const name = $('nameInput').value.trim();
    if (!name) { $('nameInput').focus(); $('nameInput').placeholder = 'Add your name first'; $('inviteNote').textContent = 'Add your name first, so friends know who invited them.'; return; }
    store.set('name', name);
    $('inviteNote').textContent = ''; $('inviteBox').hidden = true;
    const linkP = group ? Promise.resolve(groupUrl(group.code)) : (groupCode && !groupFailed) ? Promise.resolve(groupUrl(groupCode)) : rpc('cp_create_challenge', { p_course: course, p_host: name }).then(code => {
      group = { code, course, host: name, entries: [] }; courseKind = 'group';
      history.replaceState(null, '', '?c=' + code);
      refreshTitle();
      return groupUrl(code);
    });
    let copyP;
    // Copy inside the same tap (Safari needs that), even while the link is still being made.
    if (navigator.clipboard && window.isSecureContext && window.ClipboardItem && navigator.clipboard.write) {
      copyP = navigator.clipboard.write([new ClipboardItem({ 'text/plain': linkP.then(u => new Blob([u], { type: 'text/plain' })) })]);
    } else {
      copyP = linkP.then(u => copyText(u));
    }
    copyP.then(() => inviteDone('✓ Link copied'))
      .catch(() => linkP.then(u => copyText(u)).then(() => inviteDone('✓ Link copied')))
      .catch(() => linkP.then(u => inviteFallback(u, 'Couldn\u2019t copy automatically. Press and hold the link to copy it.'),
        () => inviteFallback('', 'Couldn\u2019t make the race just now. Try again in a moment.')));
  });
  $('nameInput').addEventListener('input', () => { if (group) refreshTitle(); });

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
  if (groupCode) {
    loadGroup(groupCode).then(refreshTitle).catch(() => {
      groupFailed = true;
      $('groupKicker').textContent = 'Group race'; $('groupText').textContent = 'Couldn\u2019t find that group race. You can still race today\u2019s course.';
      course = daily; courseKind = 'daily';
      $('newCourseBtn').hidden = false; $('courseLabel').textContent = "Today's course #" + course;
    });
  }

  // Testing aid: add #demo to the address to watch a bot play a whole race fast.
  if (location.hash === '#demo') {
    let n = 0, started = false;
    const timer = setInterval(() => {
      if (!started) { if (groupCode && !group && !groupFailed) return; started = true; startRace(); return; }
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
