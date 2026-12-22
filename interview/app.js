(() => {
  "use strict";

  // ---- Settings ----
  // The publishable key is safe to show in a public page: the database only
  // lets it call save_interview / load_interview, and both check the link key.
  const CONFIG = {
    url: "https://uvvszkfotfieaejosrde.supabase.co",
    key: "sb_publishable_EFZcHtd1SmANdgmjLy5HSQ_8nOrAZNE",
  };
  const NAMES = { jake: "Jake", jared: "Jared" };

  const params = new URLSearchParams(location.search);
  const who = (params.get("who") || "").toLowerCase().trim();
  const linkKey = (params.get("k") || "").trim();
  const app = document.getElementById("app");
  const statusEl = document.getElementById("save-status");

  let me = NAMES[who] || (who ? who[0].toUpperCase() + who.slice(1) : "");
  let them = who === "jake" ? "Jared" : "Jake";
  const fill = (s) => String(s).replaceAll("{me}", me).replaceAll("{them}", them);

  // ---- Build the flat list of screens ----
  const steps = [];
  for (const q of window.QUESTIONS) {
    if (q.type === "rate") {
      q.items.forEach((item, i) => steps.push({ ...q, type: "rate1", id: `${q.id}.${item.id}`, item, sub: [i + 1, q.items.length] }));
    } else if (q.type === "vs") {
      q.pairs.forEach((pair, i) => steps.push({ ...q, type: "vs1", id: `${q.id}.${pair.id}`, pair, sub: [i + 1, q.pairs.length] }));
    } else {
      steps.push(q);
    }
  }
  const total = steps.length;

  // ---- State ----
  const storeKey = `workshop-interview:${who}`;
  let answers = {};
  let idx = -1; // -1 = intro, total = done
  let saveTimer = null;
  let online = true;

  const loadLocal = () => {
    try { return JSON.parse(localStorage.getItem(storeKey)) || null; } catch { return null; }
  };
  const saveLocal = () => {
    try { localStorage.setItem(storeKey, JSON.stringify({ answers, idx, at: Date.now() })); } catch {}
  };

  const isAnswered = (step) => {
    const v = answers[step.id];
    if (step.type === "grid") return v && Object.keys(v).length > 0;
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== null && v !== "";
  };
  const answeredCount = () => steps.filter(isAnswered).length;
  const firstOpen = () => { const i = steps.findIndex((s) => !isAnswered(s) && !s.optional); return i === -1 ? total : i; };

  // ---- Talking to Supabase ----
  async function rpc(fn, body, keepalive = false) {
    const res = await fetch(`${CONFIG.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: CONFIG.key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch {}
    if (!res.ok) {
      const err = new Error((data && data.message) || `HTTP ${res.status}`);
      err.badLink = (data && data.code === "28000") || res.status === 401 || res.status === 403;
      throw err;
    }
    return data;
  }

  function setStatus(kind, text) {
    statusEl.dataset.kind = kind;
    statusEl.textContent = text;
  }

  async function pushNow(done = false, keepalive = false) {
    clearTimeout(saveTimer);
    saveLocal();
    setStatus("saving", "Saving…");
    try {
      await rpc("save_interview", {
        p_who: who, p_key: linkKey, p_answers: answers,
        p_progress: answeredCount(), p_total: total, p_done: done, p_version: window.INTERVIEW_VERSION,
      }, keepalive);
      online = true;
      setStatus("ok", "Saved ✓");
    } catch (e) {
      online = false;
      setStatus("warn", e.badLink ? "Link problem, not saved" : "Saved on this phone only");
    }
  }
  function queueSave() {
    saveLocal();
    clearTimeout(saveTimer);
    setStatus("saving", "Saving…");
    saveTimer = setTimeout(() => pushNow(false), 700);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && saveTimer) pushNow(idx >= total, true);
  });

  // ---- Small helpers ----
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  let advanceTimer = null;
  const advanceSoon = () => { clearTimeout(advanceTimer); advanceTimer = setTimeout(() => go(idx + 1), 260); };

  function go(n) {
    clearTimeout(advanceTimer);
    idx = Math.max(-1, Math.min(total, n));
    saveLocal();
    if (idx === total) pushNow(true);
    render();
    window.scrollTo(0, 0);
  }

  // ---- Screens ----
  function screenMessage(title, body) {
    app.replaceChildren(h("section", { class: "card intro" }, h("div", { class: "big-emoji" }, "🔑"), h("h1", {}, title), h("p", { class: "lede" }, body)));
  }

  function screenIntro() {
    const started = answeredCount() > 0;
    app.replaceChildren(
      h("section", { class: "card intro" },
        h("p", { class: "kicker" }, "Jake & Jared Workshop"),
        h("h1", {}, `Hey ${me} 👋`),
        h("p", { class: "lede" }, "This is the Workshop Interview: a quick, mostly-tapping quiz about what you want out of this, so we can find where we overlap and pick the right first project."),
        h("ul", { class: "facts" },
          h("li", {}, "⏱️ About 10 minutes, ", h("b", {}, `${total} quick screens`)),
          h("li", {}, "👆 Mostly taps. Typing is always optional."),
          h("li", {}, "💾 Saves as you go. Come back to this same link anytime."),
          h("li", {}, `🤝 ${them} has a separate link. Once you've both finished, the answers get lined up side by side.`)),
        h("button", { class: "btn primary", onclick: () => go(started ? firstOpen() : 0) },
          started ? `Pick up where you left off (${answeredCount()} of ${total})` : "Let's go"),
        started ? h("button", { class: "btn ghost", onclick: () => go(0) }, "Start from the first question") : null));
  }

  function noteBox(step) {
    const key = `${step.id}.note`;
    const has = !!answers[key];
    const wrap = h("div", { class: "note" });
    const input = h("textarea", { rows: 2, maxlength: 600, placeholder: "Anything to add? (optional)",
      oninput: (e) => { answers[key] = e.target.value; if (!e.target.value) delete answers[key]; queueSave(); } });
    input.value = answers[key] || "";
    const toggle = h("button", { class: "link", type: "button", onclick: () => { toggle.remove(); wrap.append(input); input.focus(); } }, "＋ Add a note");
    wrap.append(has ? input : toggle);
    return wrap;
  }

  function header(step) {
    const pct = Math.round((idx / total) * 100);
    return [
      h("div", { class: "bar", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 }, h("span", { style: `width:${pct}%` })),
      h("div", { class: "topline" },
        h("button", { class: "back", onclick: () => go(idx - 1), "aria-label": "Back" }, "‹ Back"),
        h("span", { class: "section" }, step.section + (step.sub ? ` · ${step.sub[0]} of ${step.sub[1]}` : ""))),
    ];
  }

  function nextRow(step, { label } = {}) {
    const answered = isAnswered(step);
    return h("div", { class: "nav" },
      h("button", { class: "btn primary", onclick: () => go(idx + 1) }, label || (answered || step.optional ? "Next" : "Skip")));
  }

  function screenStep(step) {
    const body = [];
    const prompt = step.type === "rate1" ? step.item.name : fill(step.prompt);
    if (step.type === "rate1") body.push(h("p", { class: "ask" }, fill(step.prompt)));
    body.push(h("h2", { class: "prompt" }, prompt));
    if (step.type === "rate1") body.push(h("p", { class: "blurb" }, step.item.blurb));
    if (step.hint) body.push(h("p", { class: "hint" }, fill(step.hint)));

    if (step.type === "single") {
      const list = h("div", { class: "choices" });
      for (const c of step.choices.map(fill)) {
        list.append(h("button", { class: "choice" + (answers[step.id] === c ? " on" : ""),
          onclick: () => { answers[step.id] = c; queueSave(); render(); advanceSoon(); } }, c));
      }
      body.push(list, noteBox(step), nextRow(step));
    }

    if (step.type === "multi") {
      const picked = answers[step.id] || [];
      const list = h("div", { class: "choices" });
      for (const c of step.choices.map(fill)) {
        const on = picked.includes(c);
        const full = step.max && picked.length >= step.max && !on;
        list.append(h("button", { class: "choice" + (on ? " on" : "") + (full ? " dim" : ""),
          onclick: () => {
            let cur = (answers[step.id] || []).slice();
            if (cur.includes(c)) cur = cur.filter((x) => x !== c);
            else { if (step.max && cur.length >= step.max) cur.shift(); cur.push(c); }
            answers[step.id] = cur; queueSave(); render();
          } }, h("span", { class: "tick" }, on ? "✓" : ""), c));
      }
      body.push(list, noteBox(step), nextRow(step));
    }

    if (step.type === "scale") {
      const row = h("div", { class: "scale" });
      for (let n = 1; n <= 5; n++) {
        row.append(h("button", { class: "dot" + (answers[step.id] === n ? " on" : ""), "aria-label": String(n),
          onclick: () => { answers[step.id] = n; queueSave(); render(); advanceSoon(); } }, String(n)));
      }
      body.push(row, h("div", { class: "ends" }, h("span", {}, "← " + fill(step.low)), h("span", {}, fill(step.high) + " →")), noteBox(step), nextRow(step));
    }

    if (step.type === "rate1") {
      const row = h("div", { class: "rate" });
      step.levels.forEach(([emo, label], i) => {
        const val = i + 1;
        row.append(h("button", { class: "rate-btn" + (answers[step.id] === val ? " on" : ""),
          onclick: () => { answers[step.id] = val; queueSave(); render(); advanceSoon(); } },
          h("span", { class: "emo" }, emo), h("span", {}, label)));
      });
      body.push(row, nextRow(step));
    }

    if (step.type === "grid") {
      const cur = answers[step.id] || {};
      const grid = h("div", { class: "grid" });
      grid.append(h("div", { class: "grid-legend" }, step.levels.map(([e, l]) => h("span", {}, `${e} ${l}`))));
      for (const r of step.rows) {
        const btns = step.levels.map(([emo, label], i) => h("button", {
          class: "g" + (cur[r] === i + 1 ? " on" : ""), "aria-label": `${r}: ${label}`,
          onclick: () => { const v = { ...(answers[step.id] || {}) }; v[r] = i + 1; answers[step.id] = v; queueSave(); render(); } }, emo));
        grid.append(h("div", { class: "grid-row" }, h("span", { class: "grid-name" }, r), h("div", { class: "grid-btns" }, btns)));
      }
      body.push(grid, noteBox(step), nextRow(step));
    }

    if (step.type === "vs1") {
      const row = h("div", { class: "vs" });
      for (const side of ["a", "b"]) {
        const txt = step.pair[side];
        row.append(h("button", { class: "vs-btn " + side + (answers[step.id] === txt ? " on" : ""),
          onclick: () => { answers[step.id] = txt; queueSave(); render(); advanceSoon(); } }, txt));
        if (side === "a") row.append(h("span", { class: "or" }, "or"));
      }
      body.push(row, nextRow(step));
    }

    if (step.type === "text") {
      const ta = h("textarea", { rows: 4, maxlength: 2000, placeholder: step.placeholder || "",
        oninput: (e) => { answers[step.id] = e.target.value; if (!e.target.value.trim()) delete answers[step.id]; queueSave(); } });
      ta.value = answers[step.id] || "";
      body.push(ta, nextRow(step, { label: idx === total - 1 ? "Finish" : null }));
    }

    app.replaceChildren(...header(step), h("section", { class: "card q q-" + step.type }, ...body));
  }

  // A playful label from your own answers.
  function archetype() {
    const roles = {
      "Coding": ["Midnight Builder", "You'd rather make the thing than talk about the thing."],
      "Visual design": ["Pixel Wrangler", "If it doesn't look good, it isn't done."],
      "Writing funny copy": ["Punchline Smith", "Every button deserves a better joke."],
      "Game design and rules": ["Fun Architect", "You see the rules hiding inside every good time."],
      "Marketing and social posts": ["Hype Engine", "Nobody finds a great thing unless someone shouts about it."],
      "Selling and talking to customers": ["Closer", "You'd happily ask a stranger for that first dollar."],
      "Running things in person": ["Party General", "Hand you a room full of people and you'll run the show."],
      "Admin, money and paperwork": ["Quiet Machine", "The one who makes sure it all actually works."],
    };
    const love = (answers.love_doing || [])[0];
    const [name, line] = roles[love] || ["Wildcard", "Hard to pin down, which is its own kind of useful."];
    const ship = answers["vs.ship"] || "";
    const prefix = ship.includes("ugly") ? "Ship-It" : ship.includes("polished") ? "Polished" : "Mystery";
    return { title: `The ${prefix} ${name}`, line };
  }

  function screenDone() {
    const a = archetype();
    app.replaceChildren(
      h("section", { class: "card intro done" },
        h("div", { class: "big-emoji" }, "🎉"),
        h("p", { class: "kicker" }, "All done. You are…"),
        h("h1", {}, a.title),
        h("p", { class: "lede" }, a.line),
        h("p", { class: "lede small" }, `Your answers are saved. Once ${them} finishes too, they get lined up side by side to find the overlap and the best first project.`),
        h("a", { class: "btn primary", href: `../takeaways/?who=${encodeURIComponent(who)}&k=${encodeURIComponent(linkKey)}` }, "See the takeaways"),
        h("button", { class: "btn ghost", onclick: () => go(0) }, "Look over or change my answers"),
        h("a", { class: "btn ghost", href: "../" }, "Back to the Workshop")));
  }

  function render() {
    if (idx < 0) return screenIntro();
    if (idx >= total) return screenDone();
    screenStep(steps[idx]);
  }

  // ---- Start ----
  async function start() {
    if (!/^[a-z]{2,20}$/.test(who) || !linkKey) {
      screenMessage("This link is missing a piece", "Each person gets their own private link to this interview. Ask Jake for yours.");
      return;
    }
    const local = loadLocal();
    if (local) { answers = local.answers || {}; }
    app.replaceChildren(h("section", { class: "card intro" }, h("p", { class: "lede" }, "Loading…")));
    try {
      const server = await rpc("load_interview", { p_who: who, p_key: linkKey });
      if (server && server.name) { me = server.name; }
      if (server && server.answers) answers = { ...server.answers, ...(local ? local.answers : {}) };
      setStatus("ok", answeredCount() ? "Saved ✓" : "Ready");
    } catch (e) {
      if (e.badLink) {
        screenMessage("This link doesn't work", "The key in this link doesn't match. Ask Jake for a fresh link.");
        return;
      }
      online = false;
      setStatus("warn", "Offline, saving on this phone");
    }
    document.title = `Workshop Interview · ${me}`;
    // ?step=N opens screen N directly (handy for testing).
    const jump = parseInt(params.get("step"), 10);
    idx = Number.isFinite(jump) ? Math.max(-1, Math.min(total, jump)) : -1;
    render();
  }
  start();
})();
