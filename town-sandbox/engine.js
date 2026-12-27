/* Town Ain't Big Enough: rules sandbox engine.
   Plain JS, no dependencies. Runs in the browser (window.TownEngine) and in Node (module.exports). */
(function (root) {
  'use strict';

  const TARGETS = {
    bank:   { name: 'Bank heist',      short: 'Bank',   emoji: '🏦' },
    train:  { name: 'Train robbery',   short: 'Train',  emoji: '🚂' },
    hustle: { name: 'Gambling hustle', short: 'Hustle', emoji: '🃏' },
  };

  const ROLES = {
    sheriff:     { name: 'Sheriff',          side: 'law',    kind: 'Leader',      text: 'Leads the Law. Everyone knows who they are. Serves warrants when the warrant rule is on.' },
    most_wanted: { name: 'Most Wanted',      side: 'outlaw', kind: 'Leader',      text: 'Leads the Outlaws. Everyone knows who they are. Law wins by catching them red-handed.' },
    deputy:      { name: 'Deputy',           side: 'law',    kind: 'Strong info', text: 'Each showdown, picks a player and learns which spot they went to.' },
    clerk:       { name: 'Telegraph clerk',  side: 'law',    kind: 'Strong info', text: "Once per game, learns one player's true side." },
    teller:      { name: 'Bank teller',      side: 'law',    kind: 'Impact',      text: 'Counts as two players at the bank.' },
    brakeman:    { name: 'Brakeman',         side: 'law',    kind: 'Impact',      text: 'Counts as two players at the train.' },
    drunk:       { name: 'Town Drunk',       side: 'law',    kind: 'Unreliable',  text: 'Thinks they are the Deputy, but always learns a wrong spot.' },
    right_hand:  { name: 'Right-hand man',   side: 'outlaw', kind: 'Hidden',      text: 'Reads as Law to any check.' },
    forger:      { name: 'Forger',           side: 'outlaw', kind: 'Trick',       text: "Once per game, makes one Law player's info false that showdown." },
    gunslinger:  { name: 'Gunslinger',       side: 'set',    kind: 'Impact',      text: 'Counts as two players at any spot.' },
    lookout:     { name: 'Lookout',          side: 'set',    kind: 'Impact',      text: 'Once per game, pulls one player out of their spot before it is settled.' },
    townsfolk:   { name: 'Townsfolk',        side: 'law',    kind: 'Plain',       text: 'No ability. Law.' },
    outlaw:      { name: 'Outlaw',           side: 'outlaw', kind: 'Plain',       text: 'No ability. Outlaw.' },
  };

  const LAW_ORDER = ['deputy', 'clerk', 'teller', 'brakeman', 'drunk', 'gunslinger', 'lookout'];
  const OUT_ORDER = ['right_hand', 'forger', 'gunslinger', 'lookout'];
  const NAMES = ['Ace', 'Belle', 'Cody', 'Dot', 'Eli', 'Faye', 'Gus', 'Hattie', 'Jesse', 'Kit', 'Lou', 'Mae', 'Nate', 'Opal'];

  const DEFAULTS = {
    players: 8,
    hiddenOutlaws: 0,          // 0 = auto (about a third of hidden players)
    endMode: 'clock',          // clock | untilWin
    showdowns: 5,
    X: 0,                      // 0 = auto by player count
    lawWin: 'both',            // both | gold | arrest
    arrestEffect: 'win',       // win | setback
    arrestRule: 'warrant',     // warrant | margin | tracked | none
    warrants: 2,
    warrantTold: false,
    spotMode: 'choose',        // choose | one
    targetsOffered: 3,         // 2 | 3
    shipment: 'alternate',     // alternate | random | always
    goldBank: 4, goldTrain: 7, goldHustle: 2,
    mineClimb: false,
    tie: 'standoff',           // standoff | split | law
    jail: 'off',               // off | losers | vote
    sitOut: true,
    reveal: 'counts',          // names | counts | gold
    hustleQuiet: true,
    publicHaul: true,
    sheriffDanger: false,
    knowledge: 'chain',        // all | chain | none
    bluffs: true,
    gunslingerSide: 'outlaw',
    lookoutSide: 'law',
    roles: { deputy: true, clerk: true, teller: true, brakeman: true, drunk: false, right_hand: true, forger: true, gunslinger: false, lookout: false },
  };

  const SAFETY_CAP = 15;

  // ---------- helpers ----------
  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { // mulberry32
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function weighted(items, weights, rng) {
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return pick(items, rng);
    let r = rng() * total;
    for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function nug(n) { n = Math.round(Number(n) * 10) / 10; return n + (n === 1 ? ' nugget' : ' nuggets'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merged(settings) { const s = Object.assign(clone(DEFAULTS), settings || {}); s.roles = Object.assign(clone(DEFAULTS.roles), (settings && settings.roles) || {}); return s; }

  // Auto table, tuned with the bots so default rules split about 50/50: [hidden Outlaws, X nuggets]
  const AUTO = { 6: [2, 13], 7: [2, 8], 8: [3, 12], 9: [4, 18], 10: [4, 11], 11: [5, 16], 12: [5, 12], 13: [6, 17], 14: [6, 13] };
  function hiddenOutlawCount(s) {
    if (s.hiddenOutlaws > 0) return Math.min(s.hiddenOutlaws, s.players - 3);
    return (AUTO[s.players] || AUTO[8])[0];
  }
  function goldAtStake(s) {
    const n = s.endMode === 'clock' ? s.showdowns : 5;
    let total = 0;
    for (let k = 1; k <= n; k++) {
      const ship = s.shipment === 'always' ? 1 : s.shipment === 'alternate' ? (k % 2 === 0 ? 1 : 0) : 0.4;
      const climb = s.mineClimb ? k - 1 : 0;
      if (s.spotMode === 'one') total += (s.goldBank + s.goldHustle) / 2 + climb + ship * (s.goldTrain - (s.goldBank + s.goldHustle) / 2) / 2;
      else if (s.targetsOffered === 2) total += ship * (s.goldTrain + (s.goldBank + s.goldHustle) / 2 + 2 * climb) + (1 - ship) * (s.goldBank + s.goldHustle + 2 * climb);
      else total += s.goldBank + s.goldHustle + 2 * climb + ship * (s.goldTrain + climb);
    }
    return total;
  }
  function autoX(s) {
    // The tuned target for this table size, scaled to how much gold these rules put at stake (44 nuggets at default rules).
    const base = (AUTO[s.players] || AUTO[8])[1];
    return Math.max(2, Math.round(base * goldAtStake(s) / 44));
  }
  function xFor(s) { return s.X > 0 ? s.X : autoX(s); }
  function roleSide(role, s) {
    const r = ROLES[role];
    if (r.side !== 'set') return r.side;
    return role === 'gunslinger' ? s.gunslingerSide : s.lookoutSide;
  }

  // ---------- deal ----------
  function deal(settings, seed) {
    const s = merged(settings);
    const rng = makeRng(seed || (Date.now() & 0xffffffff));
    const n = Math.max(6, Math.min(14, s.players));
    s.players = n;
    const ho = hiddenOutlawCount(s);
    const hl = n - 2 - ho;
    const lawRoles = [], outRoles = [];
    for (const r of LAW_ORDER) if (s.roles[r] && roleSide(r, s) === 'law' && lawRoles.length < hl) lawRoles.push(r);
    for (const r of OUT_ORDER) if (s.roles[r] && roleSide(r, s) === 'outlaw' && outRoles.length < ho) outRoles.push(r);
    while (lawRoles.length < hl) lawRoles.push('townsfolk');
    while (outRoles.length < ho) outRoles.push('outlaw');
    const roles = shuffle(['sheriff', 'most_wanted'].concat(lawRoles, outRoles), rng);
    const seats = roles.map((role, i) => ({
      id: i, name: NAMES[i], role, side: role === 'sheriff' || role === 'most_wanted' ? ROLES[role].side : roleSide(role, s),
      jailedFor: 0, pinnedFor: 0, usedOnce: false, knows: [], bluffs: [],
    }));
    // who knows whom
    const hiddenOut = seats.filter(x => x.side === 'outlaw' && x.role !== 'most_wanted');
    if (s.knowledge === 'all') {
      for (const a of hiddenOut) a.knows = seats.filter(x => x.side === 'outlaw' && x.id !== a.id).map(x => x.id);
    } else if (s.knowledge === 'chain' && hiddenOut.length > 1) {
      hiddenOut.forEach((a, i) => { a.knows = [hiddenOut[(i + 1) % hiddenOut.length].id]; });
    }
    // bluffs
    if (s.bluffs) {
      const used = new Set(seats.map(x => x.role));
      const free = LAW_ORDER.filter(r => !used.has(r) && roleSide(r, s) === 'law' && r !== 'drunk').concat(['townsfolk']);
      for (const a of seats.filter(x => x.side === 'outlaw' && x.role !== 'most_wanted')) a.bluffs = shuffle(free, rng).slice(0, 3);
    }
    const state = {
      s, seats, X: xFor(s), showdown: 1, haul: 0, warrantsLeft: s.arrestRule === 'warrant' ? s.warrants : 0,
      tracked: false, arrests: 0, over: false, winner: null, endReason: null, log: [], seed: seed || 0,
      rngState: Math.floor(rng() * 1e9),
    };
    state.targets = targetsFor(state, rng);
    return state;
  }

  function isShipmentDay(state, k, rng) {
    const s = state.s;
    if (s.shipment === 'always') return true;
    if (s.shipment === 'alternate') return k % 2 === 0;
    return rng() < 0.4;
  }
  function targetsFor(state, rng) {
    const s = state.s, k = state.showdown;
    const ship = isShipmentDay(state, k, rng);
    let avail = ship ? ['train', 'bank', 'hustle'] : ['bank', 'hustle'];
    if (s.spotMode === 'one') {
      const one = ship && rng() < 0.5 ? 'train' : pick(avail, rng);
      avail = [one];
    } else if (s.targetsOffered === 2 && avail.length === 3) {
      avail = ['train', rng() < 0.5 ? 'bank' : 'hustle'];
    }
    return avail.map(t => ({ id: t, gold: goldAt(s, t, k) }));
  }
  function goldAt(s, t, k) {
    const base = t === 'bank' ? s.goldBank : t === 'train' ? s.goldTrain : s.goldHustle;
    return base + (s.mineClimb ? k - 1 : 0);
  }

  function weight(seat, target) {
    if (seat.role === 'gunslinger') return 2;
    if (seat.role === 'teller' && target === 'bank') return 2;
    if (seat.role === 'brakeman' && target === 'train') return 2;
    return 1;
  }
  function canAct(seat) { return seat.jailedFor <= 0 && seat.pinnedFor <= 0; }
  function seatsBy(state, role) { return state.seats.filter(x => x.role === role); }

  // ---------- resolve one showdown ----------
  // picks: { seatId: targetId | 'home' }
  // actions: { warrant: bool, deputy: seatId, drunk: seatId, clerk: seatId|null, forger: seatId|null, lookout: seatId|null }
  function resolve(state, picks, actions) {
    const s = state.s, k = state.showdown;
    const rng = makeRng(state.rngState + k * 7919);
    actions = actions || {};
    const seats = state.seats;
    const where = {};
    for (const seat of seats) {
      let p = picks[seat.id] || 'home';
      if (!canAct(seat)) p = 'home';
      if (!s.sitOut && p === 'home' && canAct(seat)) p = state.targets[0].id; // must pick a spot
      if (!state.targets.some(t => t.id === p)) p = 'home';
      where[seat.id] = p;
    }
    const lines = [], privateNotes = [], publicLines = [];
    const forgedSeat = useOnce(state, 'forger', actions.forger);
    // Lookout
    const lookTarget = useOnce(state, 'lookout', actions.lookout);
    if (lookTarget != null && where[lookTarget] !== 'home') {
      const lk = seatsBy(state, 'lookout')[0];
      lines.push(`The Lookout (${lk.name}) pulled ${seats[lookTarget].name} out of the ${TARGETS[where[lookTarget]].short}.`);
      where[lookTarget] = 'home';
    }
    const warrant = s.arrestRule === 'warrant' && !!actions.warrant && state.warrantsLeft > 0 && canAct(sheriff(state));
    if (warrant) { state.warrantsLeft--; lines.push('The Sheriff served a warrant this showdown.'); if (s.warrantTold) publicLines.push('A warrant is out for the Most Wanted.'); }

    const newJail = [], newPin = [];
    const spotResults = [];
    let arrested = false;
    const sh = sheriff(state), mw = mostWanted(state);
    for (const t of state.targets) {
      const here = seats.filter(x => where[x.id] === t.id);
      const law = here.filter(x => x.side === 'law'), out = here.filter(x => x.side === 'outlaw');
      const L = law.reduce((a, x) => a + weight(x, t.id), 0), O = out.reduce((a, x) => a + weight(x, t.id), 0);
      let winner = null, moved = 0;
      if (L === 0 && O === 0) winner = 'empty';
      else if (L > O) winner = 'law';
      else if (O > L) winner = 'outlaw';
      else winner = s.tie === 'law' ? 'law' : s.tie === 'split' ? 'split' : s.tie === 'outlaw' ? 'outlaw' : 'standoff';
      if (winner === 'outlaw') moved = t.gold;
      if (winner === 'split') moved = Math.floor(t.gold / 2);
      state.haul += moved;
      const r = { target: t.id, gold: t.gold, here: here.map(x => x.id), L, O, winner, moved, jailed: null, arrest: false };
      // jail losers
      if (s.jail === 'losers' && winner === 'law') {
        const losers = out.filter(x => x.role !== 'most_wanted');
        if (losers.length) { const j = pick(losers, rng); newJail.push(j.id); r.jailed = j.id; }
      }
      // arrest
      if (winner === 'law' && where[sh.id] === t.id && where[mw.id] === t.id) {
        let ok = true;
        if (s.arrestRule === 'warrant') ok = warrant;
        else if (s.arrestRule === 'margin') ok = L - O >= 2;
        else if (s.arrestRule === 'tracked') ok = state.tracked;
        if (s.lawWin === 'gold' && s.arrestEffect === 'win') ok = ok; // arrest still happens, acts as a setback
        if (ok) { r.arrest = true; arrested = true; }
        else r.arrestMissed = s.arrestRule;
      }
      // sheriff danger
      if (s.sheriffDanger && winner === 'outlaw' && where[sh.id] === t.id && O - L >= 2) { newPin.push(sh.id); r.pinned = true; }
      spotResults.push(r);
    }

    // info roles
    const lieFor = id => forgedSeat === id;
    const spotName = id => where[id] === 'home' ? 'stayed home' : `went to the ${TARGETS[where[id]].short}`;
    const wrongSpot = id => {
      const opts = state.targets.map(t => t.id).concat(s.sitOut ? ['home'] : []).filter(x => x !== where[id]);
      const w = opts.length ? pick(opts, rng) : where[id];
      return w === 'home' ? 'stayed home' : `went to the ${TARGETS[w].short}`;
    };
    for (const dep of seatsBy(state, 'deputy')) {
      if (!canAct(dep) || actions.deputy == null) continue;
      const tgt = seats[actions.deputy]; if (!tgt) continue;
      const truth = !lieFor(dep.id);
      const res = truth ? spotName(tgt.id) : wrongSpot(tgt.id);
      privateNotes.push({ seat: dep.id, text: `Deputy learns: ${tgt.name} ${res}.` + (truth ? '' : ' (FORGED: this is false)') });
      if (truth && tgt.role === 'most_wanted' && where[tgt.id] !== 'home') state.tracked = true;
    }
    for (const dr of seatsBy(state, 'drunk')) {
      if (!canAct(dr) || actions.drunk == null) continue;
      const tgt = seats[actions.drunk]; if (!tgt) continue;
      privateNotes.push({ seat: dr.id, text: `"Deputy" (really the Town Drunk) learns: ${tgt.name} ${wrongSpot(tgt.id)}. (Always false)` });
    }
    const clerkTgt = useOnce(state, 'clerk', actions.clerk);
    if (clerkTgt != null) {
      const cl = seatsBy(state, 'clerk')[0], tgt = seats[clerkTgt];
      let reads = tgt.role === 'right_hand' ? 'law' : tgt.side;
      const forged = lieFor(cl.id);
      if (forged) reads = reads === 'law' ? 'outlaw' : 'law';
      privateNotes.push({ seat: cl.id, text: `Telegraph clerk learns: ${tgt.name} is ${reads === 'law' ? 'Law' : 'an Outlaw'}.` + (forged ? ' (FORGED: this is false)' : tgt.role === 'right_hand' ? ' (Right-hand man reads as Law)' : '') });
    }
    if (forgedSeat != null) lines.push(`The Forger targeted ${seats[forgedSeat].name}'s info this showdown.`);

    // arrest outcome
    if (arrested) {
      state.arrests++;
      const winsNow = s.lawWin !== 'gold' && s.arrestEffect === 'win';
      if (winsNow) {
        lines.push(`ARREST! The Sheriff caught ${mw.name}, the Most Wanted, red-handed.`);
        finish(state, 'law', 'arrest');
      } else {
        const lost = Math.ceil(state.haul / 2);
        state.haul -= lost;
        newJail.push(mw.id);
        lines.push(`ARREST! ${mw.name} is caught. The Outlaws lose ${nug(lost)} of the haul and the Most Wanted sits out the next showdown.`);
      }
    }

    // public reveal
    for (const r of spotResults) {
      const t = TARGETS[r.target];
      let level = s.reveal;
      if (r.target === 'hustle' && s.hustleQuiet) level = level === 'names' ? 'counts' : 'gold';
      const outcome = r.winner === 'outlaw' ? `Outlaws took ${nug(r.moved)}` : r.winner === 'law' ? 'Law held it' : r.winner === 'split' ? (r.moved > 0 ? `Standoff, Outlaws slipped away with ${nug(r.moved)}` : 'Standoff, no gold moved') : r.winner === 'standoff' ? 'Standoff, no gold moved' : 'Nobody showed';
      let who = '';
      if (level === 'names') who = r.here.length ? `: ${r.here.map(i => seats[i].name).join(', ')}` : '';
      else if (level === 'counts') who = `: ${r.here.length} ${r.here.length === 1 ? 'person' : 'people'}`;
      if (level === 'gold') publicLines.push(`${t.emoji} ${t.short}: ${(r.winner === 'outlaw' || r.winner === 'split') && r.moved > 0 ? `${nug(r.moved)} went missing` : r.winner === 'empty' ? 'quiet' : 'gold is safe'}.`);
      else publicLines.push(`${t.emoji} ${t.short}${who}. ${outcome}.`);
      if (r.jailed != null) publicLines.push(`${seats[r.jailed].name} was jailed at the ${t.short}.`);
      if (r.pinned) publicLines.push(`The Sheriff is pinned down for the next showdown.`);
    }
    if (arrested) publicLines.push(`The Most Wanted was arrested.`);
    publicLines.push(s.publicHaul ? `Outlaw haul: ${nug(state.haul)} of ${nug(state.X)}.` : 'The haul stays secret.');

    // jail / pin bookkeeping
    for (const seat of seats) { if (seat.jailedFor > 0) seat.jailedFor--; if (seat.pinnedFor > 0) seat.pinnedFor--; }
    for (const id of newJail) seats[id].jailedFor = 1;
    for (const id of newPin) seats[id].pinnedFor = 1;

    // end checks
    if (!state.over && state.haul >= state.X) finish(state, 'outlaw', 'haul');
    if (!state.over) {
      if (s.endMode === 'clock' && k >= s.showdowns) {
        if (s.lawWin === 'arrest') finish(state, 'none', 'clockNoArrest');
        else finish(state, 'law', 'heldOut');
      } else if (s.endMode === 'untilWin' && k >= SAFETY_CAP) finish(state, 'none', 'stalled');
    }

    const entry = { showdown: k, targets: state.targets, where, spots: spotResults, lines, publicLines, privateNotes, haul: state.haul, over: state.over, winner: state.winner, endReason: state.endReason };
    state.log.push(entry);
    if (!state.over) {
      state.showdown++;
      state.targets = targetsFor(state, makeRng(state.rngState + state.showdown * 104729));
    }
    return entry;
  }

  function useOnce(state, role, target) {
    const seat = seatsBy(state, role)[0];
    if (!seat || target == null || target === '' || !canAct(seat)) return null;
    if (role !== 'forger' && role !== 'lookout' && role !== 'clerk') return target;
    if (seat.usedOnce) return null;
    seat.usedOnce = true;
    return Number(target);
  }
  function sheriff(state) { return state.seats.find(x => x.role === 'sheriff'); }
  function mostWanted(state) { return state.seats.find(x => x.role === 'most_wanted'); }
  function finish(state, winner, reason) { state.over = true; state.winner = winner; state.endReason = reason; }

  function voteJail(state, seatId) {
    const seat = state.seats[seatId];
    if (!seat || seat.role === 'sheriff' || seat.role === 'most_wanted') return false;
    seat.jailedFor = 1;
    state.log.push({ vote: true, showdown: state.showdown, text: `The town voted ${seat.name} into jail for this showdown (${seat.side === 'law' ? 'Law' : 'Outlaw'}).` });
    return true;
  }

  // ---------- bots ----------
  const COORD = { all: 0.9, chain: 0.65, none: 0.35 };
  const LEARN = { names: 0.12, counts: 0.07, gold: 0.03 };

  function botMoves(state, rngIn) {
    const s = state.s, k = state.showdown, seats = state.seats;
    const rng = rngIn || makeRng(state.rngState + k * 31337);
    const ids = state.targets.map(t => t.id);
    const golds = state.targets.map(t => t.gold);
    const q = COORD[s.knowledge];
    let read = (k - 1) * LEARN[s.reveal] + (seatsBy(state, 'deputy').length ? (k - 1) * 0.03 : 0);
    read = Math.min(0.7, read);
    let lawW = golds.slice();
    if (s.publicHaul) {
      const need = state.X - state.haul;
      lawW = golds.map(g => (g >= need ? g * 3 : g));
    }
    // Outlaw plan: weigh each target's gold against how many Law players are likely to guard it.
    const active = seats.filter(canAct);
    const nLaw = active.filter(x => x.side === 'law').reduce((a, x) => a + (x.role === 'gunslinger' ? 2 : 1), 0);
    const nOut = active.filter(x => x.side === 'outlaw').reduce((a, x) => a + (x.role === 'gunslinger' ? 2 : 1), 0);
    const sumW = lawW.reduce((a, b) => a + b, 0) || 1;
    const outExp = 1 + q * Math.max(0, nOut - 1);
    const scores = ids.map((id, i) => {
      let lawExp = nLaw * lawW[i] / sumW;
      if (id === 'bank' && seatsBy(state, 'teller').length) lawExp += 0.5;
      if (id === 'train' && seatsBy(state, 'brakeman').length) lawExp += 0.5;
      const pWin = 1 / (1 + Math.exp(-(outExp - lawExp) * 1.5));
      return golds[i] * pWin;
    });
    const plan = weighted(ids, scores.map(x => x * x), rng);
    const left = (s.endMode === 'clock' ? s.showdowns : SAFETY_CAP) - k + 1;
    const actions = {};
    if (s.arrestRule === 'warrant' && state.warrantsLeft > 0 && (left <= state.warrantsLeft || rng() < 0.35)) actions.warrant = true;
    const picks = {};
    const mw = mostWanted(state);
    for (const seat of seats) {
      if (!canAct(seat)) { picks[seat.id] = 'home'; continue; }
      let p;
      if (s.spotMode === 'one') {
        if (seat.side === 'law') p = ids[0];
        else p = rng() < q || seat.role === 'most_wanted' ? ids[0] : (s.sitOut ? 'home' : ids[0]);
      } else if (seat.role === 'most_wanted') {
        p = plan;
        if (actions.warrant && s.warrantTold && ids.length > 1 && rng() < 0.7) p = pick(ids.filter(x => x !== plan), rng);
      } else if (seat.side === 'outlaw') {
        p = rng() < q ? plan : weighted(ids, golds, rng);
      } else if (seat.role === 'sheriff') {
        p = rng() < read + 0.25 ? plan : weighted(ids, lawW, rng);
      } else {
        p = rng() < read ? plan : weighted(ids, lawW, rng);
      }
      picks[seat.id] = p;
    }
    const others = id => seats.filter(x => x.id !== id);
    const dep = seatsBy(state, 'deputy')[0];
    if (dep) actions.deputy = rng() < 0.4 && mw.id !== dep.id ? mw.id : pick(others(dep.id), rng).id;
    const dr = seatsBy(state, 'drunk')[0];
    if (dr) actions.drunk = pick(others(dr.id), rng).id;
    const cl = seatsBy(state, 'clerk')[0];
    if (cl && !cl.usedOnce && rng() < 0.4) actions.clerk = pick(others(cl.id).filter(x => x.role !== 'sheriff' && x.role !== 'most_wanted'), rng).id;
    const fg = seatsBy(state, 'forger')[0];
    if (fg && !fg.usedOnce && rng() < 0.4) { const t = dep || cl || dr; if (t) actions.forger = t.id; }
    const lk = seatsBy(state, 'lookout')[0];
    if (lk && !lk.usedOnce && rng() < 0.4) {
      if (lk.side === 'law') actions.lookout = rng() < 0.5 ? mw.id : pick(others(lk.id), rng).id;
      else actions.lookout = rng() < 0.5 ? sheriff(state).id : pick(others(lk.id), rng).id;
    }
    return { picks, actions };
  }

  function botVote(state, rng) {
    if (state.s.jail !== 'vote' || state.showdown < 2) return;
    const hidden = state.seats.filter(x => x.role !== 'sheriff' && x.role !== 'most_wanted' && x.jailedFor <= 0);
    const outs = hidden.filter(x => x.side === 'outlaw'), laws = hidden.filter(x => x.side === 'law');
    const acc = { names: 0.55, counts: 0.42, gold: outs.length / Math.max(1, hidden.length) }[state.s.reveal];
    const target = outs.length && rng() < acc ? pick(outs, rng) : laws.length ? pick(laws, rng) : null;
    if (target) voteJail(state, target.id);
  }

  function playBotGame(settings, seed) {
    const state = deal(settings, seed);
    const rng = makeRng(seed * 7 + 3);
    while (!state.over) {
      botVote(state, rng);
      const m = botMoves(state, rng);
      resolve(state, m.picks, m.actions);
    }
    return state;
  }

  function runMany(settings, games, startSeed) {
    const out = { games, law: 0, outlaw: 0, none: 0, reasons: { haul: 0, arrest: 0, heldOut: 0, clockNoArrest: 0, stalled: 0 }, showdowns: 0, haul: 0, arrests: 0, x: 0 };
    const base = startSeed || 1;
    for (let i = 0; i < games; i++) {
      const st = playBotGame(settings, base + i * 9973);
      out[st.winner]++;
      out.reasons[st.endReason]++;
      out.showdowns += st.log.filter(e => !e.vote).length;
      out.haul += st.haul;
      out.arrests += st.arrests;
      out.x = st.X;
    }
    out.avgShowdowns = out.showdowns / games;
    out.avgHaul = out.haul / games;
    out.avgArrests = out.arrests / games;
    return out;
  }

  const api = { nug, TARGETS, ROLES, DEFAULTS, NAMES, SAFETY_CAP, merged, deal, resolve, botMoves, voteJail, runMany, playBotGame, xFor, autoX, hiddenOutlawCount, makeRng, roleSide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TownEngine = api;
})(typeof window !== 'undefined' ? window : this);
