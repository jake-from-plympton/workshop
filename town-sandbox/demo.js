/* Town Ain't Big Enough: practice game demo.
   Looks like the phone app: one Game screen with big buttons, plus Roles and Rules tabs.
   The bar above the phone is demo-only: it hops between players' phones. */
(function () {
  'use strict';
  const E = window.TownEngine;
  const nug = E.nug;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('town-sandbox-v1') || '{}'); } catch (e) {}
  const rules = E.merged(saved.rules || {});

  const EMOJI = { sheriff: '⭐', most_wanted: '💀', deputy: '🔍', clerk: '📠', teller: '🏦', brakeman: '🚂', drunk: '🍺', right_hand: '🤝', forger: '✒️', gunslinger: '🔫', lookout: '🔭', townsfolk: '🏠', outlaw: '🐎' };
  const WAITS = [
    ['🐴', 'Hold your horses, partner.'], ['🌵', 'Tumbleweeds rollin\u2019 by\u2026'], ['🥃', 'Sip your sarsaparilla.'],
    ['🤠', 'Keep your boots on.'], ['🐍', 'Quiet now. Somethin\u2019s stirrin\u2019.'], ['🌅', 'Sun\u2019s still up. Not your move yet.'],
  ];
  const ACTION_KINDS = ['vote', 'warrant', 'spot', 'lookout', 'forger', 'deputy', 'drunk', 'clerk'];
  const ABILITY_ORDER = ['lookout', 'forger', 'deputy', 'drunk', 'clerk'];

  const D = { n: rules.players, game: null, steps: [{ seat: 0, kind: 'lobby' }], i: 0, sel: null, locked: false, tab: 'game', intro: 0, flipped: false, picks: {}, actions: {}, entry: null };
  const step = () => D.steps[D.i];
  const g = () => D.game;
  const seat = id => g().seats[id];
  const nameOf = id => g() ? seat(id).name : E.NAMES[id];
  const isLeader = s => s.role === 'sheriff' || s.role === 'most_wanted';
  const canAct = s => s.jailedFor <= 0 && s.pinnedFor <= 0;
  const roleOfRole = r => E.ROLES[r];

  // ---------- flow ----------
  // A drawn gold nugget (no emoji is truly gold).
  function nugget(size) {
    return `<svg class="nugget" width="${size}" height="${Math.round(size * .75)}" viewBox="0 0 64 48" aria-hidden="true"><defs><linearGradient id="ngg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6b0"/><stop offset=".4" stop-color="#f5c42c"/><stop offset=".75" stop-color="#d9960f"/><stop offset="1" stop-color="#9a5f05"/></linearGradient></defs>`
      + `<path d="M7 31 L12 17 L22 9 L35 6 L47 10 L57 20 L59 32 L51 41 L37 44 L22 43 L11 39 Z" fill="url(#ngg)" stroke="#6e4204" stroke-width="2.5" stroke-linejoin="round"/>`
      + `<path d="M16 20 L23 13 L33 10" fill="none" stroke="#fffbe3" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>`
      + `<path d="M40 16 L47 19" stroke="#fffbe3" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`
      + `<circle cx="43" cy="30" r="3.2" fill="#b97a0c"/><circle cx="28" cy="34" r="2.6" fill="#b97a0c"/><circle cx="20" cy="27" r="1.8" fill="#b97a0c"/></svg>`;
  }

  // Story only: no rules here. The goals screen comes after.
  function introCards() {
    const st = g();
    const sh = st.seats.find(x => x.role === 'sheriff'), mw = st.seats.find(x => x.role === 'most_wanted');
    return [
      ['🌵', 'Dust Gulch, 1878', 'A quiet town. Too quiet.'],
      ['⛏️', 'The mine struck gold', 'Nuggets the size of your fist.'],
      ['🏦', 'The bank is stuffed', 'And the train hauls the rest back east. 🚂'],
      ['⭐', `Sheriff ${sh.name}`, 'Keeps the peace in Dust Gulch.'],
      ['💀', `${mw.name} rode into town`, 'The most wanted outlaw in the territory.'],
      ['🤫', 'Word is, some of your neighbors ride with them', 'Nobody knows who. Yet.'],
    ];
  }
  function goalsScreen() {
    const st = g(), s = st.s;
    const mw = st.seats.find(x => x.role === 'most_wanted');
    const hold = s.endMode === 'clock' ? `Hold them off for ${s.showdowns} showdowns` : 'Hold them off';
    const law = s.lawWin === 'gold' ? [hold] : s.lawWin === 'arrest' ? [`Catch ${mw.name} red-handed`] : [`Catch ${mw.name} red-handed`, hold];
    return `<div class="center fade">${head('How to win', 'The stakes')}
      <div class="goal outlaw"><div class="gicon">${nugget(64)}</div><div><span class="side outlaw">Outlaws</span><b>Get ${esc(nug(st.X))} out of town</b></div></div>
      <div class="goal law"><div class="gicon">⭐</div><div><span class="side law">Law</span>${law.map((l, i) => `<b>${i ? 'or ' : ''}${esc(l)}</b>`).join('')}</div></div>
      <p class="tapnote">Next, everyone finds out who they are.</p></div>`;
  }

  function showdownSteps() {
    const st = g(), s = st.s, out = [];
    const sh = st.seats.find(x => x.role === 'sheriff');
    if (s.arrestRule === 'warrant' && st.warrantsLeft > 0 && canAct(sh)) out.push({ seat: sh.id, kind: 'warrant' });
    for (const x of st.seats) if (canAct(x)) out.push({ seat: x.id, kind: 'spot' });
    for (const r of ABILITY_ORDER) {
      const x = st.seats.find(y => y.role === r);
      if (!x || !canAct(x)) continue;
      if (['lookout', 'forger', 'clerk'].includes(r) && x.usedOnce) continue;
      out.push({ seat: x.id, kind: r });
    }
    out.push({ seat: 0, kind: 'results' });
    return out;
  }
  function replaceRest(newSteps) { D.steps = D.steps.slice(0, D.i + 1).concat(newSteps); }

  function apply(st, val) {
    const k = st.kind;
    if (k === 'lobby') {
      D.game = E.deal(Object.assign({}, rules, { players: D.n }), (Math.random() * 1e9) | 0);
      D.intro = 0;
      replaceRest([{ seat: 0, kind: 'intro' }, { seat: 0, kind: 'goals' }].concat(g().seats.map(x => ({ seat: x.id, kind: 'reveal' })), [{ seat: 0, kind: 'saloon' }]));
    } else if (k === 'saloon') {
      D.picks = {}; D.actions = {};
      if (g().s.jail === 'vote' && g().showdown >= 2) replaceRest([{ seat: 0, kind: 'vote' }]);
      else replaceRest(showdownSteps());
    } else if (k === 'vote') {
      if (val !== 'none') E.voteJail(g(), Number(val));
      replaceRest(showdownSteps());
    } else if (k === 'warrant') D.actions.warrant = val === 'yes';
    else if (k === 'spot') D.picks[st.seat] = val;
    else if (ABILITY_ORDER.includes(k)) { if (val !== 'none') D.actions[k] = Number(val); }
    else if (k === 'over') { D.game = null; D.steps = [{ seat: 0, kind: 'lobby' }]; D.i = -1; }
  }

  function advance() {
    D.i++; D.sel = null; D.locked = false; D.tab = 'game';
    const nx = D.steps[D.i];
    D.flipped = !!(nx && nx.kind === 'reveal' && nx.seat !== 0); // demo: only the first phone shows the face-down card
    const st = step();
    if (st && st.kind === 'results' && !st.done) {
      st.done = true;
      D.entry = E.resolve(g(), D.picks, D.actions);
      const priv = D.entry.privateNotes.map(p => ({ seat: p.seat, kind: 'private', note: p.text }));
      replaceRest(priv.concat([{ seat: 0, kind: g().over ? 'over' : 'saloon' }]));
    }
    render();
    window.scrollTo(0, 0);
  }

  function confirm() {
    const st = step();
    if (D.sel == null) return;
    apply(st, D.sel);
    if (st.kind === 'lobby' || st.kind === 'over') { advance(); return; }
    D.locked = true; render();
    setTimeout(advance, 1100);
  }

  function botsFinish() {
    const st = g();
    const m = E.botMoves(st, E.makeRng((Math.random() * 1e9) | 0));
    let j = D.i;
    for (; j < D.steps.length; j++) {
      const s = D.steps[j];
      if (s.kind === 'results') break;
      if (s.kind === 'spot') D.picks[s.seat] = m.picks[s.seat];
      else if (s.kind === 'warrant') D.actions.warrant = !!m.actions.warrant;
      else if (ABILITY_ORDER.includes(s.kind) && m.actions[s.kind] != null) D.actions[s.kind] = m.actions[s.kind];
    }
    D.i = j - 1;
    advance();
  }

  // ---------- screens ----------
  function choiceList(opts, grid) {
    return `<div class="choices ${grid ? 'grid' : ''}">${opts.map(o => `<button class="choice ${o.quiet ? 'quiet' : ''} ${String(D.sel) === String(o.v) ? 'on' : ''}" data-choose="${esc(o.v)}">${o.em ? `<span class="em">${o.em}</span>` : ''}<span>${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span></button>`).join('')}</div>
      <button class="confirm" id="confirm" ${D.sel == null ? 'disabled' : ''}>${D.sel == null ? 'Tap a choice first' : 'Lock it in'}</button>`;
  }
  const players = (selfId, filter) => g().seats.filter(x => x.id !== selfId && (!filter || filter(x))).map(x => ({ v: x.id, label: x.name, em: isLeader(x) ? EMOJI[x.role] : '' }));
  function head(kicker, title, sub) { return `<p class="kicker">${esc(kicker)}</p><h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}`; }

  function waitingScreen(seed, title) {
    const [em, line] = WAITS[seed % WAITS.length];
    return `<div class="center wait"><div class="big-emoji"><span>${em}</span></div><h2>${esc(title || 'Waitin\u2019\u2026')}</h2><p class="sub">${esc(line)}</p></div>`;
  }

  function gameScreen() {
    const st = step(), k = st.kind;
    if (D.locked) {
      return `<div class="center"><div class="big-emoji locked">✅</div><h2>Locked in</h2>${waitingScreen(D.i + st.seat, 'Waitin\u2019 on the others').replace('class="center wait"', 'class="wait"')}</div>`;
    }
    const st2 = g();
    if (k === 'lobby') {
      const names = E.NAMES.slice(0, D.n).map((n, i) => `<span>${esc(n)}${i === 0 ? ' 👑' : ''}</span>`).join('');
      return `<div class="center">
        <div class="big-emoji">🤠</div><h1>Town Ain\u2019t Big Enough</h1>
        <p class="sub">The saloon\u2019s fillin\u2019 up.</p>
        <div class="names">${names}</div>
        <div class="stepper small"><button data-n="-1" aria-label="Fewer players">−</button><span>${D.n} players (demo)</span><button data-n="1" aria-label="More players">+</button></div>
        ${choiceList([{ v: 'start', label: 'Start the game', em: '🔔', sub: 'Locks the room and deals the roles' }])}
      </div>`;
    }
    if (k === 'intro') {
      const cards = introCards();
      const [em, t, sub] = cards[D.intro];
      return `<div class="center" data-intro="1">
        <div class="fade" style="display:flex;flex-direction:column;gap:12px">
          <div class="big-emoji">${em}</div><h1>${esc(t)}</h1><p class="sub">${esc(sub)}</p>
        </div>
        <div class="dots">${cards.map((c, i) => `<i class="${i === D.intro ? 'on' : ''}"></i>`).join('')}</div>
        <p class="tapnote">Every phone shows this at once. Tap or swipe.</p>
      </div>`;
    }
    if (k === 'reveal') {
      const me = seat(st.seat), r = E.ROLES[me.role];
      if (!D.flipped) return `<div class="center"><p class="kicker">The cards are dealt</p><button class="poster" id="flip" style="font:inherit;color:inherit;cursor:pointer"><div class="big-emoji">🃏</div><h2>Tap to see who you are</h2><p class="small">Keep it hidden from your neighbors.</p></button></div>`;
      const knows = me.knows.length ? `<p class="small">You know ${me.knows.map(nameOf).join(' and ')} ${me.knows.length > 1 ? 'ride' : 'rides'} with you.</p>` : '';
      return `<div class="center fade">
        <div class="poster ${me.side}"><p class="kicker">You are</p><div class="big-emoji">${EMOJI[me.role]}</div><h1>${esc(r.name)}</h1>
        <p><span class="side ${me.side}">${me.side === 'law' ? 'Law' : 'Outlaw'}</span></p><p class="ability">${esc(r.text)}</p>${knows}</div>
        <div class="note">🍻 Now go mingle. Get to know your neighbors${me.side === 'outlaw' && !isLeader(me) ? ', and don\u2019t let on' : ''}.</div>
      </div>`;
    }
    if (k === 'saloon') {
      const n = st2.showdown;
      return `<div class="center">${head(`Showdown ${n}${st2.s.endMode === 'clock' ? ' of ' + st2.s.showdowns : ''}`, 'The saloon\u2019s open 🍻', 'Talk, scheme, lie. When the table\u2019s ready, call it.')}
        ${choiceList([{ v: 'go', label: 'Call the showdown', em: '🔔' }])}<p class="tapnote">Only the host sees this button.</p></div>`;
    }
    if (k === 'vote') {
      return `<div class="center">${head('Town vote', 'Who goes to jail?', 'Hands up at the table, then the host taps the result. They sit out this showdown.')}
        ${choiceList(players(-1, x => !isLeader(x)).concat([{ v: 'none', label: 'Nobody', quiet: true }]), true)}</div>`;
    }
    if (k === 'warrant') {
      return `<div class="center">${head('Sheriff', 'Serve a warrant?', `With one out, beating the Most Wanted at the same spot is an arrest. ${st2.warrantsLeft} left.`)}
        ${choiceList([{ v: 'yes', label: 'Serve a warrant', em: '📜' }, { v: 'no', label: 'Hold it', em: '✋' }])}</div>`;
    }
    if (k === 'spot') {
      const me = seat(st.seat);
      const hint = { teller: 'You count double at the bank.', brakeman: 'You count double on the train.', gunslinger: 'You count double anywhere.', sheriff: 'Find the Most Wanted and beat them there.', most_wanted: (D.actions.warrant && st2.s.warrantTold) ? '⚠️ A warrant is out for you!' : 'Stay out of the Sheriff\u2019s way.' }[me.role] || 'Pick a spot. Nobody sees it.';
      const opts = st2.targets.map(t => ({ v: t.id, label: E.TARGETS[t.id].name, em: E.TARGETS[t.id].emoji, sub: `${nug(t.gold)} at stake` }));
      if (st2.s.sitOut) opts.push({ v: 'home', label: 'Stay home', em: '🏠', quiet: true });
      return `<div class="center">${head(`Showdown ${st2.showdown}`, 'Where you ridin\u2019?', hint)}${choiceList(opts)}</div>`;
    }
    if (k === 'deputy' || k === 'drunk') {
      return `<div class="center">${head('Deputy', 'Who are you tailin\u2019?', 'You\u2019ll find out where they went.')}${choiceList(players(st.seat), true)}</div>`;
    }
    if (k === 'clerk') {
      return `<div class="center">${head('Telegraph clerk', 'Wire for a background check?', 'Learn one player\u2019s true side. Once per game.')}${choiceList(players(st.seat, x => !isLeader(x)).concat([{ v: 'none', label: 'Save it for later', quiet: true }]), true)}</div>`;
    }
    if (k === 'forger') {
      return `<div class="center">${head('Forger', 'Forge a report?', 'If they get info this showdown, it comes back false. Once per game.')}${choiceList(players(st.seat).concat([{ v: 'none', label: 'Not now', quiet: true }]), true)}</div>`;
    }
    if (k === 'lookout') {
      return `<div class="center">${head('Lookout', 'Pull someone out?', 'They miss this showdown\u2019s fight. Once per game.')}${choiceList(players(st.seat).concat([{ v: 'none', label: 'Not now', quiet: true }]), true)}</div>`;
    }
    if (k === 'goals') return goalsScreen();
    if (k === 'results') return resultsScreen();
    if (k === 'private') {
      const raw = st.note;
      const clean = raw.replace(/"Deputy" \(really the Town Drunk\)/, 'Deputy').replace(/ \((FORGED[^)]*|Always false|Right-hand man reads as Law)\)/, '');
      const peek = (raw.match(/\((FORGED[^)]*|Always false|Right-hand man reads as Law)\)/) || [])[1];
      const who = seat(st.seat).role;
      const title = who === 'clerk' ? 'The telegraph\u2019s back 📠' : 'Your tail reports back 🔍';
      return `<div class="center">${head('Just for you', title)}<div class="note" style="font-size:19px">${esc(clean.replace(/^[^:]+: /, ''))}</div>
        ${peek ? `<p class="tapnote">Demo peek: ${esc(peek.toLowerCase().startsWith('forged') ? 'the Forger made this false' : peek === 'Always false' ? 'this player is really the Town Drunk, so it\u2019s wrong' : 'that player is the Right-hand man, who reads as Law')}.</p>` : ''}</div>`;
    }
    if (k === 'over') {
      const w = st2.winner;
      const why = { haul: `The Outlaws hauled ${nug(st2.haul)} out of town.`, arrest: 'The Sheriff caught the Most Wanted red-handed.', heldOut: `The Outlaws only got ${nug(st2.haul)} of ${nug(st2.X)}.`, clockNoArrest: 'Time\u2019s up, and nobody got arrested.', stalled: 'Nobody could finish it.' }[st2.endReason];
      const big = w === 'law' ? ['⭐', 'Law and order!'] : w === 'outlaw' ? [nugget(110), 'Outlaws ride off rich!'] : ['🌵', 'Nobody wins'];
      const who = st2.seats.map(x => `<span class="pill" style="border-color:${x.side === 'law' ? 'var(--law)' : 'var(--outlaw)'}">${EMOJI[x.role]} ${esc(x.name)}: ${esc(E.ROLES[x.role].name)}</span>`).join('');
      return `<div class="center"><div class="big-emoji">${big[0]}</div><h1>${big[1]}</h1><p class="sub">${esc(why)}</p>
        <div class="pills" style="justify-content:center">${who}</div>
        ${choiceList([{ v: 'again', label: 'Play again', em: '🔁' }])}</div>`;
    }
    return '';
  }

  function resultsScreen() {
    const st = g(), e = D.entry, s = st.s;
    const rows = e.spots.map(r => {
      const t = E.TARGETS[r.target];
      let level = s.reveal;
      if (r.target === 'hustle' && s.hustleQuiet) level = level === 'names' ? 'counts' : 'gold';
      const took = (r.winner === 'outlaw' || r.winner === 'split') && r.moved > 0;
      const outcome = took ? `Outlaws got ${nug(r.moved)}` : r.winner === 'law' ? 'Law held it' : r.winner === 'empty' ? 'Nobody showed' : 'Standoff';
      let who = '';
      if (level === 'names') who = r.here.map(nameOf).join(', ') || 'nobody';
      else if (level === 'counts') who = `${r.here.length} ${r.here.length === 1 ? 'rider' : 'riders'}`;
      else who = took ? `${nug(r.moved)} went missing` : 'gold\u2019s safe';
      return `<div class="res ${took ? 'won' : r.winner === 'law' ? 'held' : ''}"><span class="em">${t.emoji}</span><div><b>${esc(t.short)}: ${esc(level === 'gold' ? (took ? 'Robbed!' : 'Quiet') : outcome)}</b><div class="small">${esc(who)}</div></div></div>`;
    }).join('');
    const extra = e.publicLines.filter(l => !/^(🏦|🚂|🃏)/.test(l) && !/^Outlaw haul|^The haul/.test(l)).map(l => `<div class="note">${esc(l)}</div>`).join('');
    const pct = Math.min(100, Math.round(100 * st.haul / st.X));
    const haul = s.publicHaul ? `<div class="haul"><div class="bar"><i style="width:${pct}%"></i></div><div class="lab"><span>${nugget(22)} Outlaw haul</span><span>${nug(st.haul)} of ${nug(st.X)}</span></div></div>` : '<div class="note">🤫 The haul stays secret.</div>';
    return `<div class="center">${head('Every phone shows', `Showdown ${e.showdown} results`)}${rows}${extra}${haul}</div>`;
  }

  // ---------- info tabs ----------
  function rolesTab() {
    const st = step();
    if (!g()) return `<div class="info"><h2>Your role</h2><p class="sub" style="text-align:left">Roles get dealt when the host starts the game.</p>${scriptList()}</div>`;
    const me = seat(st.seat), r = E.ROLES[me.role];
    const sh = g().seats.find(x => x.role === 'sheriff'), mw = g().seats.find(x => x.role === 'most_wanted');
    return `<div class="info">
      <div class="poster ${me.side}"><div class="big-emoji" style="font-size:56px">${EMOJI[me.role]}</div><h2>${esc(me.name)}, the ${esc(r.name)}</h2>
      <p><span class="side ${me.side}">${me.side === 'law' ? 'Law' : 'Outlaw'}</span></p><p class="ability">${esc(r.text)}</p>
      ${me.knows.length ? `<p class="small">Rides with you: ${me.knows.map(nameOf).join(', ')}</p>` : ''}
      ${me.bluffs.length ? `<p class="small">Safe roles to claim: ${me.bluffs.map(b => E.ROLES[b].name).join(', ')}</p>` : ''}</div>
      <div class="row"><span class="em">⭐</span><div><b>Sheriff: ${esc(sh.name)}</b>Everyone knows.</div></div>
      <div class="row"><span class="em">💀</span><div><b>Most Wanted: ${esc(mw.name)}</b>Everyone knows.</div></div>
      ${scriptList()}</div>`;
  }
  function scriptList() {
    const keys = ['deputy', 'clerk', 'teller', 'brakeman', 'drunk', 'right_hand', 'forger', 'gunslinger', 'lookout'].filter(k => rules.roles[k]);
    return `<h2 style="margin-top:18px">Roles in town</h2>` + keys.map(k => {
      const side = E.roleSide(k, rules);
      return `<div class="row"><span class="em">${EMOJI[k]}</span><div><b>${esc(E.ROLES[k].name)} <span class="side ${side}" style="font-size:10px">${side === 'law' ? 'Law' : 'Outlaw'}</span></b>${esc(E.ROLES[k].text)}</div></div>`;
    }).join('');
  }
  function rulesTab() {
    const s = g() ? g().s : rules, X = g() ? g().X : E.xFor(rules);
    const lawWin = s.lawWin === 'gold' ? 'Keep the haul under the target until time runs out.' : s.lawWin === 'arrest' ? 'Arrest the Most Wanted.' : 'Arrest the Most Wanted, or keep the haul under the target until time runs out.';
    const arrest = { warrant: 'The Sheriff serves a warrant first, ', margin: 'Law must win that spot by 2 or more, ', tracked: 'The Deputy has to have tracked the Most Wanted in an earlier showdown, ', none: '' }[s.arrestRule];
    const tie = { standoff: 'A tie is a standoff. Nothing moves.', split: 'A tie lets the Outlaws slip away with half.', outlaw: 'A tie lets the Outlaws get away with it.', law: 'A tie goes to the Law.' }[s.tie];
    const jail = { off: 'Nobody gets jailed by vote or by losing.', losers: 'When Law wins a spot, one Outlaw there sits out the next showdown.', vote: 'Before a showdown, the town can vote one player into jail for it.' }[s.jail];
    const rows = [
      [nugget(30), 'Outlaws win', `Get ${nug(X)} out of town.`],
      ['⭐', 'Law wins', lawWin],
      ['⏳', 'How long', s.endMode === 'clock' ? `${s.showdowns} showdowns.` : 'Until someone wins.'],
      ['🔔', 'Showdowns', 'The host calls them. Everyone secretly picks a spot: bank, hustle, or the train on shipment days.'],
      ['⚖️', 'Numbers win', `More riders at a spot win it. ${tie}`],
      ['⛓️', 'Arrests', `${arrest ? arrest + 'and ' : ''}the Sheriff must be at the same spot as the Most Wanted, and Law must win it.`],
      ['🔒', 'Jail', jail + ' Jailed players always come back.'],
    ];
    return `<div class="info"><h2>The rules</h2>${rows.map(([em, b, t]) => `<div class="row"><span class="em">${em}</span><div><b>${esc(b)}</b>${esc(t)}</div></div>`).join('')}</div>`;
  }

  // ---------- render ----------
  function render() {
    const st = step();
    const v = st.seat;
    const info = ['intro', 'goals', 'reveal', 'results', 'private'].includes(st.kind);
    const action = ACTION_KINDS.includes(st.kind) && g() && !g().over && st.kind !== 'vote';
    const whoName = g() ? nameOf(v) : E.NAMES[0];
    const host = v === 0 ? ' (host)' : '';
    $('#demobar').innerHTML = `<div class="who"><span class="tag">Practice demo</span><br>Viewing <b>${esc(whoName)}\u2019s phone</b>${host}</div>
      ${action && !D.locked ? '<button id="bots" title="Bots make the rest of this showdown\u2019s choices">🤖 Bots finish</button>' : ''}
      ${['intro', 'goals', 'reveal'].includes(st.kind) ? '<button id="skip" title="Skip the intro and role cards">⏭ Skip</button>' : ''}
      <button class="next" id="next" ${info && !D.locked ? '' : 'disabled'}>Next ▶</button>
      <a href="lab/" title="Rules lab and bot runs">⚙️ Lab</a>`;
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === D.tab));
    $('#screen').innerHTML = D.tab === 'game' ? gameScreen() : D.tab === 'roles' ? rolesTab() : rulesTab();
  }

  function nextInfo() {
    const st = step();
    if (st.kind === 'intro' && D.intro < introCards().length - 1) { D.intro++; render(); return; }
    if (st.kind === 'reveal' && !D.flipped) { D.flipped = true; render(); return; }
    advance();
  }

  function prevInfo() {
    if (step().kind === 'intro' && D.intro > 0) { D.intro--; render(); }
  }
  let touchX = null, swiped = false;
  document.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; swiped = false; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (touchX == null || step().kind !== 'intro' || D.tab !== 'game') return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) < 40) return;
    swiped = true;
    if (dx < 0) nextInfo(); else prevInfo();
  }, { passive: true });
  document.addEventListener('keydown', e => {
    if (step().kind !== 'intro') return;
    if (e.key === 'ArrowRight') nextInfo();
    if (e.key === 'ArrowLeft') prevInfo();
  });

  document.addEventListener('click', e => {
    if (swiped) { swiped = false; return; }
    const t = e.target.closest('button, [data-intro]');
    if (!t) return;
    if (t.dataset.tab) { D.tab = t.dataset.tab; render(); return; }
    if (t.id === 'next') { nextInfo(); return; }
    if (t.id === 'bots') { botsFinish(); return; }
    if (t.id === 'skip') { while (['intro', 'goals', 'reveal'].includes(step().kind)) D.i++; D.i--; advance(); return; }
    if (t.id === 'flip') { D.flipped = true; render(); return; }
    if (t.dataset.intro) { nextInfo(); return; }
    if (t.dataset.n) { D.n = Math.max(6, Math.min(14, D.n + Number(t.dataset.n))); render(); return; }
    if (t.dataset.choose != null) { D.sel = t.dataset.choose; render(); return; }
    if (t.id === 'confirm') { confirm(); }
  });

  render();
})();
