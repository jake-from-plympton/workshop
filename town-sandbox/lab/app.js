/* Town Ain't Big Enough: rules sandbox UI */
(function () {
  'use strict';
  const E = window.TownEngine;
  const nug = E.nug;
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STORE = 'town-sandbox-v2';

  // ---------- rule switches ----------
  const SPEC = [
    { group: 'Table', items: [
      { key: 'players', label: 'Players', type: 'num', min: 6, max: 14, doc: 20 },
      { key: 'hiddenOutlaws', label: 'Hidden Outlaws', type: 'num', min: 0, max: 11, auto: true, doc: 20,
        help: s => `Auto is tuned with the bots for about a 50/50 split: ${E.hiddenOutlawCount(s)} of ${s.players - 2} hidden players here, plus the Most Wanted.` },
      { key: 'knowledge', label: 'Who knows whom at the start', type: 'seg', doc: 18, opts: [['chain', 'Chain'], ['all', 'All Outlaws'], ['none', 'Nobody']],
        help: () => 'Chain: each hidden Outlaw sees one other. All: hidden Outlaws see each other. Bots coordinate better the more they know.' },
      { key: 'bluffs', label: 'Outlaws get bluff roles', type: 'bool', doc: 17, help: () => 'Each hidden Outlaw is shown up to 3 Law roles nobody has.' },
    ] },
    { group: 'How the game ends', items: [
      { key: 'endMode', label: 'Game length', type: 'seg', doc: 22, opts: [['clock', 'Set clock'], ['untilWin', 'Until a win']],
        help: () => `"Until a win" has a safety stop at ${E.SAFETY_CAP} showdowns.` },
      { key: 'showdowns', label: 'Showdowns on the clock', type: 'num', min: 2, max: 12, doc: 22, show: s => s.endMode === 'clock' },
      { key: 'X', label: 'Nuggets the Outlaws need (X)', type: 'num', min: 0, max: 60, auto: true, doc: 23,
        help: s => `Auto is tuned with the bots for about a 50/50 split at default rules, then scaled to the gold at stake: ${nug(E.autoX(s))} here.` },
      { key: 'lawWin', label: 'How Law wins', type: 'seg', doc: 11, opts: [['both', 'Arrest or hold out'], ['gold', 'Hold out only'], ['arrest', 'Arrest only']] },
      { key: 'arrestEffect', label: 'What an arrest does', type: 'seg', doc: 28, opts: [['win', 'Law wins'], ['setback', 'Setback']],
        help: s => s.lawWin === 'gold' ? 'With "Hold out only", an arrest is always a setback.' : 'Setback: Outlaws lose half the haul and the Most Wanted sits out the next showdown.' },
      { key: 'publicHaul', label: 'Everyone sees the haul', type: 'bool', doc: 31 },
    ] },
    { group: 'Showdowns', items: [
      { key: 'spotMode', label: 'Where players go', type: 'seg', doc: 12, opts: [['choose', 'Players pick a spot'], ['one', 'App picks one spot']] },
      { key: 'targetsOffered', label: 'Targets offered', type: 'seg', doc: 25, opts: [[3, 'Up to 3'], [2, '2']], show: s => s.spotMode === 'choose' },
      { key: 'shipment', label: 'Train shipment days', type: 'seg', doc: 25, opts: [['alternate', 'Every other'], ['random', 'Random'], ['always', 'Every time']] },
      { key: 'goldBank', label: 'Nuggets at the bank', type: 'num', min: 0, max: 20, doc: 25 },
      { key: 'goldTrain', label: 'Nuggets on the train', type: 'num', min: 0, max: 20, doc: 25 },
      { key: 'goldHustle', label: 'Nuggets at the hustle', type: 'num', min: 0, max: 20, doc: 25 },
      { key: 'mineClimb', label: 'Mine sends 1 more nugget each showdown', type: 'bool', doc: 25 },
      { key: 'tie', label: 'A tie at a spot', type: 'seg', doc: 13, opts: [['standoff', 'Standoff'], ['split', 'Half the gold'], ['outlaw', 'Outlaws get away'], ['law', 'Law holds']] },
      { key: 'sitOut', label: 'Players can stay home', type: 'bool', doc: 27 },
      { key: 'reveal', label: 'What a showdown reveals', type: 'seg', doc: 24, opts: [['names', 'Names'], ['counts', 'Head counts'], ['gold', 'Only gold']],
        help: () => 'Bots on Law read the Outlaw plan faster when more is revealed.' },
      { key: 'hustleQuiet', label: 'Hustle reveals one step less', type: 'bool', doc: 5, help: () => 'From the doc: the hustle is quiet, hard to trace who was there.' },
    ] },
    { group: 'Catching the Most Wanted', items: [
      { key: 'arrestRule', label: 'Arrest rule', type: 'seg', doc: 14, opts: [['warrant', 'Warrant'], ['margin', 'Win by 2'], ['tracked', 'Tracked first'], ['none', 'Just meet and win']],
        help: () => 'Always needed: the Sheriff and the Most Wanted at the same spot, and Law wins it.' },
      { key: 'warrants', label: 'Warrants per game', type: 'num', min: 1, max: 6, doc: 14, show: s => s.arrestRule === 'warrant' },
      { key: 'warrantTold', label: 'Most Wanted is told about a warrant', type: 'bool', doc: 14, show: s => s.arrestRule === 'warrant' },
      { key: 'sheriffDanger', label: 'Sheriff can be pinned down', type: 'bool', doc: 29, help: () => 'If Outlaws win the Sheriff\u2019s spot by 2 or more, the Sheriff sits out the next showdown.' },
    ] },
    { group: 'Jail', items: [
      { key: 'jail', label: 'How a hidden player gets jailed', type: 'seg', doc: 15, opts: [['off', 'Off'], ['losers', 'Losing a spot'], ['vote', 'Hands-up vote']],
        help: () => 'Losing a spot: when Law wins, one Outlaw there sits out the next showdown. Vote: the table jails one player before a showdown.' },
    ] },
  ];
  const ROLE_KEYS = ['deputy', 'clerk', 'teller', 'brakeman', 'drunk', 'right_hand', 'forger', 'gunslinger', 'lookout'];

  // ---------- state ----------
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { saved = {}; }
  let rules = E.merged(saved.rules || {});
  let runs = saved.runs || [];
  let game = null;
  let ui = { tab: 'rules', peek: true, picks: {}, actions: {}, games: 300 };
  function persist() { try { localStorage.setItem(STORE, JSON.stringify({ rules, runs })); } catch (e) {} }

  // ---------- tabs ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]');
    if (t) { ui.tab = t.dataset.tab; render(); window.scrollTo(0, 0); }
  });

  function render() {
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
    const v = $('#view');
    if (ui.tab === 'rules') v.innerHTML = rulesView();
    else if (ui.tab === 'play') v.innerHTML = playView();
    else v.innerHTML = botsView();
  }

  // ---------- rules view ----------
  function control(it) {
    const val = rules[it.key];
    const docTag = it.doc ? `<span class="doc">#${it.doc}</span>` : '';
    const help = it.help ? `<p class="help">${esc(it.help(rules))}</p>` : '';
    let inner = '';
    if (it.type === 'seg') {
      inner = `<div class="seg">${it.opts.map(([v, l]) => `<button data-set="${it.key}" data-val="${v}" class="${String(val) === String(v) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
    } else if (it.type === 'bool') {
      inner = `<div class="seg"><button data-set="${it.key}" data-val="true" class="${val ? 'on' : ''}">Yes</button><button data-set="${it.key}" data-val="false" class="${!val ? 'on' : ''}">No</button></div>`;
    } else {
      const shown = it.auto && !val ? 'Auto' : val;
      inner = `<div class="step"><button data-step="${it.key}" data-d="-1" aria-label="Less">−</button><span>${shown}</span><button data-step="${it.key}" data-d="1" aria-label="More">+</button></div>`;
    }
    return `<div class="row"><div class="lab">${esc(it.label)} ${docTag}</div>${inner}${help}</div>`;
  }
  function rulesView() {
    const groups = SPEC.map(g => `<section class="card"><h3>${g.group}</h3>${g.items.filter(it => !it.show || it.show(rules)).map(control).join('')}</section>`).join('');
    const roleRows = ROLE_KEYS.map(k => {
      const r = E.ROLES[k];
      const side = E.roleSide(k, rules);
      const on = rules.roles[k];
      let sideCtl = '';
      if (r.side === 'set') {
        const key = k === 'gunslinger' ? 'gunslingerSide' : 'lookoutSide';
        sideCtl = `<div class="seg small"><button data-set="${key}" data-val="law" class="${side === 'law' ? 'on' : ''}">Law</button><button data-set="${key}" data-val="outlaw" class="${side === 'outlaw' ? 'on' : ''}">Outlaw</button></div>`;
      }
      return `<div class="role ${on ? '' : 'off'}"><button class="tick ${on ? 'on' : ''}" data-role="${k}" aria-label="Include ${esc(r.name)}">${on ? '✓' : ''}</button>
        <div class="rtext"><b>${esc(r.name)}</b> <span class="pill ${side}">${side === 'law' ? 'Law' : 'Outlaw'}</span><br><small>${esc(r.text)}</small>${sideCtl}</div></div>`;
    }).join('');
    return `
      <section class="card settled">
        <h3>Fixed rules (settled)</h3>
        <ul>
          <li>Two sides, Law and Outlaw. The Sheriff and the Most Wanted are public, everyone else is hidden.</li>
          <li>Gold from the mine and bank is at the center. Here the Outlaws win the moment their haul reaches X (the doc's lead idea).</li>
          <li>Each showdown has targets: bank heist, gambling hustle, and the train on shipment days.</li>
          <li>The side with more players at a spot wins it. Abilities can tip a fight.</li>
          <li>One simple ability per player, uneven power. Jailed players come back.</li>
        </ul>
        <p class="help">Everything below is an open choice from the design doc, with its decision number. Change any of them, then use Play or Bots.</p>
      </section>
      ${groups}
      <section class="card"><h3>Roles <span class="doc">#16</span></h3>
        <p class="help">Ticked roles are dealt in this order until the hidden seats run out. Extra seats get plain Townsfolk or Outlaws.</p>
        ${roleRows}
      </section>
      <div class="actions"><button class="ghost" id="resetRules">Reset to defaults</button></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-set],[data-step],[data-role],#resetRules');
    if (!b || !b.closest('#view') || ui.tab !== 'rules') return;
    if (b.id === 'resetRules') { rules = E.merged({}); }
    else if (b.dataset.set) {
      let v = b.dataset.val;
      if (v === 'true') v = true; else if (v === 'false') v = false; else if (/^\d+$/.test(v)) v = Number(v);
      rules[b.dataset.set] = v;
    } else if (b.dataset.step) {
      const it = SPEC.flatMap(g => g.items).find(x => x.key === b.dataset.step);
      let base = Number(rules[it.key]);
      if (it.auto && !base) base = it.key === 'X' ? E.autoX(rules) : E.hiddenOutlawCount(rules);
      let v = base + Number(b.dataset.d);
      v = Math.max(it.min, Math.min(it.max, v));
      if (it.key === 'hiddenOutlaws') v = Math.min(v, rules.players - 3);
      rules[it.key] = v;
      if (it.key === 'players' && rules.hiddenOutlaws > rules.players - 3) rules.hiddenOutlaws = rules.players - 3;
    } else if (b.dataset.role) {
      rules.roles[b.dataset.role] = !rules.roles[b.dataset.role];
    }
    persist(); render();
  });

  // ---------- play view ----------
  function seatName(id) { return game.seats[id].name; }
  function roleOf(seat) { return E.ROLES[seat.role]; }
  function isLeader(seat) { return seat.role === 'sheriff' || seat.role === 'most_wanted'; }
  function shownRole(seat) {
    if (isLeader(seat) || ui.peek) return roleOf(seat).name;
    return 'Hidden';
  }
  function sideClass(seat) { return isLeader(seat) || ui.peek ? seat.side : 'hidden'; }

  function playView() {
    if (!game) {
      return `<section class="card">
        <h3>Play every seat</h3>
        <p>You deal a table with the current rules, then set every player's secret spot and ability, settle the showdown, and see what the table learns.</p>
        <p class="help">${rules.players} players, ${E.hiddenOutlawCount(rules)} hidden Outlaws, X = ${nug(E.xFor(rules))}. Change these under Rules.</p>
        <div class="actions"><button class="primary" id="deal">Deal a table</button></div>
      </section>`;
    }
    const g = game, s = g.s;
    const clock = s.endMode === 'clock' ? `of ${s.showdowns}` : `(stop at ${E.SAFETY_CAP})`;
    const pct = Math.min(100, Math.round(100 * g.haul / g.X));
    const score = `<section class="card score">
      <div class="scoretop"><div><span class="big">${g.over ? 'Game over' : `Showdown ${g.showdown}`}</span> <span class="muted">${g.over ? '' : clock}</span></div>
      <button class="ghost small" id="peek">${ui.peek ? 'Hide hidden roles' : 'Show hidden roles'}</button></div>
      <div class="haul"><div class="bar"><i style="width:${pct}%"></i></div><span>Haul ${nug(g.haul)} of ${nug(g.X)}${s.publicHaul ? '' : ' (secret at the table)'}</span></div>
      <div class="muted">${s.arrestRule === 'warrant' ? `Warrants left: ${g.warrantsLeft}. ` : ''}${s.arrestRule === 'tracked' ? `Most Wanted tracked: ${g.tracked ? 'yes' : 'not yet'}. ` : ''}Arrests: ${g.arrests}.</div>
    </section>`;

    let over = '';
    if (g.over) {
      const why = { haul: `The Outlaws reached ${nug(g.X)}.`, arrest: 'The Sheriff arrested the Most Wanted.', heldOut: `The clock ran out with the haul under ${nug(g.X)}.`, clockNoArrest: 'The clock ran out with no arrest, so nobody wins.', stalled: `Nobody won by showdown ${E.SAFETY_CAP}.` }[g.endReason];
      const who = g.winner === 'law' ? 'Law wins' : g.winner === 'outlaw' ? 'Outlaws win' : 'Nobody wins';
      over = `<section class="card over ${g.winner}"><h2>${who}</h2><p>${why}</p>
        <div class="actions"><button class="primary" id="deal">Deal again</button><button class="ghost" data-tab="rules">Change rules</button></div></section>`;
    }

    const seatsHtml = g.seats.map(seat => {
      const status = seat.jailedFor > 0 ? '<span class="pill warn">In jail</span>' : seat.pinnedFor > 0 ? '<span class="pill warn">Pinned down</span>' : '';
      const extra = ui.peek ? [
        seat.knows.length ? `Knows: ${seat.knows.map(seatName).join(', ')}` : '',
        seat.bluffs.length ? `Bluffs: ${seat.bluffs.map(r => E.ROLES[r].name).join(', ')}` : '',
        ['clerk', 'forger', 'lookout'].includes(seat.role) ? (seat.usedOnce ? 'Ability used' : 'Ability ready') : '',
      ].filter(Boolean).join(' · ') : '';
      return `<li class="seat ${sideClass(seat)}"><b>${esc(seat.name)}</b> <span class="rname">${esc(shownRole(seat))}</span> ${status}${extra ? `<div class="muted small">${esc(extra)}</div>` : ''}</li>`;
    }).join('');
    const seats = `<section class="card"><h3>The table</h3><ul class="seats">${seatsHtml}</ul>
      ${ui.peek ? '<p class="help">Colors: teal is Law, orange is Outlaw.</p>' : '<p class="help">Only the Sheriff and the Most Wanted show. This is roughly what the table knows.</p>'}</section>`;

    let current = '';
    if (!g.over) current = pickPanel();

    const last = g.log.filter(e => !e.vote).slice(-1)[0];
    const lastHtml = last ? resultCard(last, true) : '';
    const older = g.log.slice(0, -1).filter(e => e !== last);
    const logHtml = older.length ? `<details class="card"><summary>Earlier showdowns (${older.filter(e => !e.vote).length})</summary>${older.map(e => e.vote ? `<p class="muted">${esc(e.text)}</p>` : resultCard(e, false)).join('')}</details>` : '';

    return over + score + lastHtml + current + seats + logHtml +
      `<div class="actions"><button class="ghost" id="newGame">Start over</button></div>
       <p class="help center">This game keeps the rules it was dealt with.</p>`;
  }

  function pickPanel() {
    const g = game, s = g.s;
    const targets = g.targets;
    const tHtml = targets.map(t => `<div class="target"><span class="emoji">${E.TARGETS[t.id].emoji}</span><b>${E.TARGETS[t.id].name}</b><span>${nug(t.gold)}</span></div>`).join('');
    const options = targets.map(t => [t.id, E.TARGETS[t.id].short]).concat(s.sitOut ? [['home', 'Home']] : []);
    const playerOpts = (selfId, filter) => g.seats.filter(x => x.id !== selfId && (!filter || filter(x))).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');

    let vote = '';
    if (s.jail === 'vote' && g.showdown >= 2) {
      const already = g.log.some(e => e.vote && e.showdown === g.showdown);
      vote = already ? '' : `<div class="vote"><b>Hands-up vote</b> <span class="muted">Jail one player for this showdown</span>
        <div class="inline"><select id="voteSel"><option value="">Nobody</option>${playerOpts(-1, x => !isLeader(x))}</select><button class="ghost small" id="voteGo">Jail</button></div></div>`;
    }

    const rows = g.seats.map(seat => {
      const locked = seat.jailedFor > 0 || seat.pinnedFor > 0;
      const cur = ui.picks[seat.id];
      const chips = locked ? `<span class="muted">${seat.jailedFor > 0 ? 'In jail, sits out' : 'Pinned down, sits out'}</span>` :
        `<div class="chips">${options.map(([v, l]) => `<button data-pick="${seat.id}" data-val="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      let ab = '';
      const act = ui.actions;
      const sel = (key, filter, label, once) => {
        if (once && seat.usedOnce) return `<div class="ab muted">${label}: used</div>`;
        const v = act[key] == null ? '' : act[key];
        return `<div class="ab"><label>${label}</label><select data-act="${key}"><option value="">${once ? 'Not now' : 'Nobody'}</option>${playerOpts(seat.id, filter).replace(`value="${v}"`, `value="${v}" selected`)}</select></div>`;
      };
      if (!locked) {
        if (seat.role === 'sheriff' && s.arrestRule === 'warrant') ab = g.warrantsLeft > 0 ? `<div class="ab"><label>Warrant (${g.warrantsLeft} left)</label><button class="toggle ${act.warrant ? 'on' : ''}" data-warrant="1">${act.warrant ? 'Serving one' : 'No warrant'}</button></div>` : '<div class="ab muted">No warrants left</div>';
        if (seat.role === 'deputy') ab = sel('deputy', null, 'Watch where this player goes');
        if (seat.role === 'drunk') ab = sel('drunk', null, ui.peek ? 'Town Drunk "watches"' : 'Watch where this player goes');
        if (seat.role === 'clerk') ab = sel('clerk', x => !isLeader(x), 'Learn true side (once)', true);
        if (seat.role === 'forger') ab = sel('forger', x => x.side === 'law', 'Make their info false (once)', true);
        if (seat.role === 'lookout') ab = sel('lookout', null, 'Pull out of their spot (once)', true);
      }
      return `<li class="pickrow ${sideClass(seat)}"><div class="who"><b>${esc(seat.name)}</b> <span class="rname">${esc(shownRole(seat))}</span></div>${chips}${ab}</li>`;
    }).join('');
    const missing = g.seats.filter(x => x.jailedFor <= 0 && x.pinnedFor <= 0 && !ui.picks[x.id]).length;
    return `<section class="card now">
      <h3>Showdown ${g.showdown}: targets</h3>
      <div class="targets">${tHtml}</div>
      ${vote}
      <p class="help">Set each player's secret spot${s.sitOut ? ' (or Home)' : ''} and any ability, then settle.</p>
      <ul class="picks">${rows}</ul>
      ${missing ? `<p class="help warn">${missing} ${missing === 1 ? 'player has' : 'players have'} no spot yet and will ${s.sitOut ? 'stay home' : 'go to the first target'}.</p>` : ''}
      <div class="actions"><button class="ghost" id="botFill">Fill with bot picks</button><button class="primary" id="settle">Settle showdown</button></div>
    </section>`;
  }

  function resultCard(e, open) {
    const g = game;
    const spots = e.spots.map(r => {
      const t = E.TARGETS[r.target];
      const names = r.here.map(id => `<span class="nm ${g.seats[id].side}">${esc(g.seats[id].name)}</span>`).join(' ') || '<span class="muted">nobody</span>';
      const res = r.winner === 'law' ? 'Law wins' : r.winner === 'outlaw' ? `Outlaws take ${nug(r.moved)}` : r.winner === 'split' ? `Tie, Outlaws get ${nug(r.moved)}` : r.winner === 'standoff' ? 'Tie, standoff' : 'Empty';
      const extra = [r.arrest ? 'Arrest!' : '', r.arrestMissed ? `Sheriff met the Most Wanted and won, but no arrest (${{ warrant: 'no warrant out', margin: 'not won by 2', tracked: 'not tracked yet' }[r.arrestMissed]})` : '', r.jailed != null ? `${g.seats[r.jailed].name} jailed` : '', r.pinned ? 'Sheriff pinned' : ''].filter(Boolean).join(' · ');
      return `<div class="spot"><div><b>${t.emoji} ${t.short}</b> <span class="muted">${nug(r.gold)} · Law ${r.L} vs Outlaws ${r.O}</span></div><div class="nms">${names}</div><div class="res ${r.winner}">${res}${extra ? ' · ' + esc(extra) : ''}</div></div>`;
    }).join('');
    const priv = e.privateNotes.length ? `<h4>Private info</h4><ul>${e.privateNotes.map(p => `<li><b>${esc(g.seats[p.seat].name)}:</b> ${esc(p.text)}</li>`).join('')}</ul>` : '';
    const lines = e.lines.length ? `<ul class="muted">${e.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
    return `<details class="card result" ${open ? 'open' : ''}><summary>Showdown ${e.showdown} result</summary>
      <h4>What the table sees</h4><ul class="public">${e.publicLines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <h4>Behind the scenes</h4>${spots}${lines}${priv}</details>`;
  }

  document.addEventListener('click', e => {
    if (ui.tab !== 'play') return;
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'deal') { game = E.deal(rules, (Math.random() * 1e9) | 0); ui.picks = {}; ui.actions = {}; render(); window.scrollTo(0, 0); return; }
    if (b.id === 'newGame') { game = null; render(); return; }
    if (b.id === 'peek') { ui.peek = !ui.peek; render(); return; }
    if (b.dataset.pick) { ui.picks[b.dataset.pick] = b.dataset.val; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); updateMissing(); return; }
    if (b.dataset.warrant) { ui.actions.warrant = !ui.actions.warrant; render(); return; }
    if (b.id === 'botFill') {
      const m = E.botMoves(game, E.makeRng((Math.random() * 1e9) | 0));
      ui.picks = m.picks; ui.actions = Object.assign({}, m.actions);
      render(); return;
    }
    if (b.id === 'voteGo') { const v = $('#voteSel').value; if (v !== '') { E.voteJail(game, Number(v)); delete ui.picks[v]; } else game.log.push({ vote: true, showdown: game.showdown, text: 'The town voted to jail nobody.' }); render(); return; }
    if (b.id === 'settle') {
      const actions = Object.assign({}, ui.actions);
      ['deputy', 'drunk', 'clerk', 'forger', 'lookout'].forEach(k => { if (actions[k] === '' || actions[k] == null) delete actions[k]; else actions[k] = Number(actions[k]); });
      E.resolve(game, ui.picks, actions);
      ui.picks = {}; ui.actions = {};
      render();
      const r = document.querySelector('.result'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  document.addEventListener('change', e => {
    const s = e.target.closest('[data-act]');
    if (s && ui.tab === 'play') ui.actions[s.dataset.act] = s.value;
  });
  function updateMissing() { render(); }

  // ---------- bots view ----------
  const LABELS = {};
  SPEC.forEach(g => g.items.forEach(it => { LABELS[it.key] = it; }));
  function diffLabel(r) {
    const d = E.merged({});
    const parts = [];
    for (const k of Object.keys(LABELS)) {
      if (String(r[k]) !== String(d[k])) {
        const it = LABELS[k];
        let v = r[k];
        if (it.opts) { const o = it.opts.find(x => String(x[0]) === String(v)); v = o ? o[1] : v; }
        if (it.type === 'bool') v = v ? 'yes' : 'no';
        parts.push(`${it.label}: ${v}`);
      }
    }
    for (const k of ROLE_KEYS) if (r.roles[k] !== d.roles[k]) parts.push(`${E.ROLES[k].name} ${r.roles[k] ? 'in' : 'out'}`);
    if (r.gunslingerSide !== d.gunslingerSide) parts.push(`Gunslinger: ${r.gunslingerSide}`);
    if (r.lookoutSide !== d.lookoutSide) parts.push(`Lookout: ${r.lookoutSide}`);
    return parts.length ? parts.join(' · ') : 'Default rules';
  }
  function pctTxt(n, d) { return Math.round(100 * n / d) + '%'; }

  function botsView() {
    const last = runs[0];
    const res = last ? (() => {
      const r = last.res, n = r.games;
      const reasons = [
        ['Outlaws reached X', r.reasons.haul], ['Law arrested the Most Wanted', r.reasons.arrest], ['Law held out to the end', r.reasons.heldOut],
        ['Clock ran out, no arrest', r.reasons.clockNoArrest], [`No winner by showdown ${E.SAFETY_CAP}`, r.reasons.stalled],
      ].filter(x => x[1] > 0);
      return `<section class="card">
        <h3>Last run: ${n} games</h3>
        <div class="split"><i class="law" style="width:${100 * r.law / n}%"></i><i class="outlaw" style="width:${100 * r.outlaw / n}%"></i><i class="none" style="width:${100 * r.none / n}%"></i></div>
        <div class="legend"><span><b class="dot law"></b>Law ${pctTxt(r.law, n)}</span><span><b class="dot outlaw"></b>Outlaws ${pctTxt(r.outlaw, n)}</span>${r.none ? `<span><b class="dot none"></b>Nobody ${pctTxt(r.none, n)}</span>` : ''}</div>
        <h4>How games ended</h4>
        <ul>${reasons.map(([l, c]) => `<li>${l}: ${pctTxt(c, n)}</li>`).join('')}</ul>
        <h4>Averages</h4>
        <ul><li>Showdowns per game: ${r.avgShowdowns.toFixed(1)}</li><li>Outlaw haul: ${nug(r.avgHaul.toFixed(1))} (X was ${nug(r.x)})</li><li>Arrests per game: ${r.avgArrests.toFixed(2)}</li></ul>
        <p class="help">${esc(last.label)}</p>
      </section>`;
    })() : '';
    const table = runs.length > 1 ? `<section class="card"><h3>Compare runs</h3><table class="runs"><thead><tr><th>Rules changed</th><th>Law</th><th>Outlaws</th></tr></thead><tbody>
      ${runs.map(x => `<tr><td>${esc(x.label)}</td><td>${pctTxt(x.res.law, x.res.games)}</td><td>${pctTxt(x.res.outlaw, x.res.games)}</td></tr>`).join('')}</tbody></table>
      <div class="actions"><button class="ghost small" id="clearRuns">Clear runs</button></div></section>` : '';
    return `<section class="card">
      <h3>Bot runs</h3>
      <p>Simple bots play many games with the current rules, so you can see how each setting tilts the game.</p>
      <p class="help">Rules now: ${esc(diffLabel(rules))}</p>
      <div class="seg">${[100, 300, 1000].map(n => `<button data-games="${n}" class="${ui.games === n ? 'on' : ''}">${n} games</button>`).join('')}</div>
      <div class="actions"><button class="primary" id="runBots">Run bots</button></div>
      <details><summary>How the bots play</summary><ul class="help">
        <li>Outlaws pick a plan, weighing each target's gold against how many Law players will likely guard it. Each hidden Outlaw follows it more often the more they know at the start.</li>
        <li>Law players spread out by how much gold each target holds, and lean on the big target when the haul is public and close to X.</li>
        <li>Each showdown, Law gets better at guessing the Outlaw plan. It learns fastest when names are revealed and slowest when only gold is.</li>
        <li>The Sheriff guesses the plan a bit better than the rest, and uses warrants at random or when the clock is about to run out.</li>
        <li>Bots don't talk, bluff or lie. Treat results as direction, not a verdict.</li>
      </ul></details>
    </section>${res}${table}`;
  }
  document.addEventListener('click', e => {
    if (ui.tab !== 'bots') return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.games) { ui.games = Number(b.dataset.games); render(); return; }
    if (b.id === 'clearRuns') { runs = runs.slice(0, 1); persist(); render(); return; }
    if (b.id === 'runBots') {
      b.disabled = true; b.textContent = 'Running…';
      setTimeout(() => {
        const res = E.runMany(rules, ui.games, (Math.random() * 1e6) | 0);
        runs.unshift({ label: diffLabel(rules), res });
        runs = runs.slice(0, 10);
        persist(); render();
      }, 30);
    }
  });

  render();
})();
