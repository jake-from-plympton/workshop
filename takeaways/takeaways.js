(() => {
  "use strict";
  // Same private links as the interview. The page text lives in Supabase and
  // is only returned with a valid link key, so it isn't public in this repo.
  const CONFIG = {
    url: "https://uvvszkfotfieaejosrde.supabase.co",
    key: "sb_publishable_EFZcHtd1SmANdgmjLy5HSQ_8nOrAZNE",
  };
  const params = new URLSearchParams(location.search);
  const who = (params.get("who") || "").toLowerCase().trim();
  const linkKey = (params.get("k") || "").trim();
  const app = document.getElementById("app");

  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v; else if (v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };

  function message(title, body) {
    app.replaceChildren(h("section", { class: "card intro" }, h("div", { class: "big-emoji" }, "🔑"), h("h1", {}, title), h("p", { class: "lede" }, body)));
  }

  function render(c) {
    const els = [];
    els.push(h("header", { class: "page-head" },
      h("p", { class: "kicker" }, "Jake & Jared Workshop"),
      h("h1", {}, c.title),
      h("p", { class: "lede" }, c.intro)));

    els.push(h("section", { class: "block" }, h("h2", {}, "Where you line up"),
      h("div", { class: "tiles two" }, (c.takeaways || []).map((t) =>
        h("div", { class: "tile" }, h("div", { class: "emo" }, t.emoji), h("div", {}, h("h3", {}, t.title), h("p", {}, t.line)))))));

    els.push(h("section", { class: "block" }, h("h2", {}, "Where you differ"),
      h("div", { class: "differ" }, (c.differ || []).map((d) =>
        h("div", { class: "row" },
          h("div", { class: "topic" }, d.topic),
          h("div", { class: "cell" }, h("span", { class: "who jake" }, "Jake"), d.jake),
          h("div", { class: "cell" }, h("span", { class: "who jared" }, "Jared"), d.jared))))));

    els.push(h("section", { class: "block" }, h("h2", {}, "Top 3 ideas"),
      c.ideas_intro ? h("p", { class: "note-line", style: "margin:0 2px 10px" }, c.ideas_intro) : null,
      h("div", { class: "tiles" }, (c.ideas || []).map((t) =>
        h("div", { class: "tile" }, h("div", { class: "emo" }, t.emoji), h("div", {}, h("h3", {}, t.name), h("p", {}, t.line))))),
      c.ideas_note ? h("p", { class: "note-line" }, c.ideas_note) : null));

    els.push(h("section", { class: "block" }, h("h2", {}, "Next steps"),
      h("div", { class: "steps" }, (c.steps || []).map((g) =>
        h("div", { class: "step-group " + g.who.toLowerCase() }, h("h3", {}, g.who),
          h("ol", {}, g.items.map((s) => h("li", {}, h("div", {}, h("b", {}, s.title), h("span", {}, s.line))))))))));

    if (c.blurb && c.blurb.length) {
      els.push(h("section", { class: "block" }, h("h2", {}, c.blurb_title || "For context"),
        h("div", { class: "blurb" }, h("ul", {}, c.blurb.map((b) => h("li", {}, b))))));
    }

    els.push(h("p", { class: "foot" }, h("a", { href: "../" }, "Jake & Jared Workshop")));
    app.replaceChildren(...els);
  }

  async function start() {
    if (!/^[a-z]{2,20}$/.test(who) || !linkKey) {
      message("This link is missing a piece", "This page opens with the same private link as your interview. Ask Jake for yours.");
      return;
    }
    try {
      const res = await fetch(`${CONFIG.url}/rest/v1/rpc/load_takeaways`, {
        method: "POST",
        headers: { apikey: CONFIG.key, "Content-Type": "application/json" },
        body: JSON.stringify({ p_who: who, p_key: linkKey }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if ((data && data.code === "28000") || res.status === 401 || res.status === 403) {
          message("This link doesn't work", "The key in this link doesn't match. Ask Jake for a fresh link.");
        } else {
          message("Couldn't load this page", "Try again in a minute.");
        }
        return;
      }
      if (!data || !data.content) { message("Nothing here yet", "The takeaways haven't been written yet."); return; }
      document.title = "Interview Takeaways";
      render(data.content);
    } catch {
      message("Couldn't load this page", "Check your connection and try again.");
    }
  }
  start();
})();
