// The Workshop Interview: every question lives here.
// {me} and {them} are swapped for the two names.
// Answers are saved by id, using the choice text, so results read plainly.
window.INTERVIEW_VERSION = 1;

const ROLE_LIST = [
  "Coding",
  "Visual design",
  "Writing funny copy",
  "Game design and rules",
  "Marketing and social posts",
  "Selling and talking to customers",
  "Running things in person",
  "Admin, money and paperwork",
];

window.QUESTIONS = [
  // ---------- Round 1 ----------
  { section: "Why we're doing this", id: "why", type: "multi", max: 2,
    prompt: "Why are you in on this?", hint: "Pick your top two.",
    choices: ["💵 Extra money every month", "🚪 A path out of the day job", "🧠 Learning to build with AI",
              "🎉 Fun with {them}", "🎨 A creative outlet", "🏆 Proving we can ship something real"] },
  { section: "Why we're doing this", id: "success_6mo", type: "single",
    prompt: "Six months from now, what would make you say \"that worked\"?",
    choices: ["A stranger paid us. Any amount.", "Steady, about $100 a month", "Steady, about $1,000 a month",
              "Something we're proud of is live, money or not", "We had a blast and learned a ton"] },
  { section: "Why we're doing this", id: "zero_dollars_feel", type: "scale",
    prompt: "If it made $0 but we had a great time, how would that feel?",
    low: "Total win", high: "Like a failure" },
  { section: "Why we're doing this", id: "first_dollar_when", type: "single",
    prompt: "How soon do you want that first dollar?",
    choices: ["Within a month", "Within 3 months", "Within 6 months", "No rush at all"] },

  // ---------- Round 2 ----------
  { section: "Time and energy", id: "hours_week", type: "single",
    prompt: "In a normal week, how many hours can you really give this?",
    choices: ["Under 2", "2 to 4", "4 to 8", "8 or more"] },
  { section: "Time and energy", id: "when_work", type: "multi",
    prompt: "When does that time usually happen?", hint: "Pick all that fit.",
    choices: ["🌅 Early mornings", "🥪 Lunch breaks", "🌙 Late evenings", "📅 Weekends", "⚡ Random bursts when inspired"] },
  { section: "Time and energy", id: "work_style", type: "single",
    prompt: "How do you like to work on a project?",
    choices: ["🏃 Big sprint, ship it in a weekend", "🐢 Steady, a little every week", "🔥 In bursts when I'm fired up"] },
  { section: "Time and energy", id: "upkeep", type: "single",
    prompt: "Once it's launched, how much upkeep is OK?",
    choices: ["Zero. Set it and forget it.", "About an hour a week", "A few hours a week", "I'd happily run it like a small business"] },

  // ---------- Round 3 ----------
  { section: "Money and risk", id: "startup_spend", type: "single",
    prompt: "Most you'd spend out of pocket to get started?",
    choices: ["$0", "Up to $100", "Up to $500", "Up to $2,000", "More, once it's working"] },
  { section: "Money and risk", id: "monthly_cost", type: "single",
    prompt: "Monthly running costs you're OK with?",
    choices: ["$0 only", "Up to $20", "Up to $100", "Whatever it takes if it pays for itself"] },
  { section: "Money and risk", id: "price_model", type: "multi", max: 2,
    prompt: "What kind of price feels right for what we'd sell?", hint: "Pick up to two.",
    choices: ["Free, with tips", "$5 to $20, instant download", "$30 to $100, made for them",
              "$200+, premium custom", "A monthly subscription", "Businesses pay, not people"] },

  // ---------- Round 4 ----------
  { section: "Who it's for", id: "audience", type: "multi", max: 3,
    prompt: "Who would you most enjoy making things for?", hint: "Pick up to three.",
    choices: ["🎂 Friends throwing a birthday party", "💍 Couples: proposals, weddings, anniversaries",
              "🏃 Runners and the trail crowd", "🏢 Coworkers and team events", "👨‍👩‍👧 Families with kids",
              "🍺 Local spots like breweries", "🎲 Game night groups", "🔥 People who want to roast a friend"] },
  { section: "Who it's for", id: "custom_vs_scale", type: "scale",
    prompt: "Which sounds better to you?",
    low: "Custom-made for each customer", high: "One thing, sold to many" },
  { section: "Who it's for", id: "customer_contact", type: "single",
    prompt: "How much do you want to talk with customers?",
    choices: ["Love it, I'd hop on calls", "Some, by email or message", "None. Fully self-serve."] },
  { section: "Who it's for", id: "first_customers", type: "multi", max: 3,
    prompt: "Where would our first customers come from?", hint: "Pick up to three.",
    choices: ["Our own friends and network", "Running clubs and races", "Etsy or another marketplace",
              "Instagram or TikTok", "Reddit and online groups", "Local businesses",
              "Party guests who see it and want one"] },

  // ---------- Round 5: rate the ideas ----------
  { section: "Rate the ideas", id: "idea", type: "rate",
    prompt: "Gut reaction. How do you feel about building this one?",
    levels: [["😴", "Nope"], ["🤷", "Meh"], ["🙂", "Into it"], ["🔥", "Yes!"]],
    items: [
      { id: "party_platform", name: "Party games platform", blurb: "One home for party games people run at their own celebration." },
      { id: "trivia", name: "Personalized party trivia", blurb: "A trivia board built around the guest of honor." },
      { id: "race_props", name: "Race-day prop sheet", blurb: "Friends predict how a race goes, and it scores the guesses at the finish." },
      { id: "photo_booth", name: "Party photo booth", blurb: "A custom photo booth web app for one event." },
      { id: "auction", name: "Survivor-style auction game", blurb: "The bidding game, built for a party crowd." },
      { id: "murder_mystery", name: "Custom murder mysteries", blurb: "A whodunit written around your friends." },
      { id: "tributes", name: "Digital tributes", blurb: "Messages and memories from everyone, for someone's big day." },
      { id: "proposals", name: "Proposal adventures", blurb: "Real-world clues that lead to the big question." },
      { id: "escape", name: "Outdoor escape rooms", blurb: "A city turned into a puzzle you solve on foot." },
      { id: "trail", name: "Trail running adventures", blurb: "Challenges, games or routes for the trail crowd." },
      { id: "passport", name: "Brewery passports", blurb: "Interactive passports for hopping around local spots." },
      { id: "town", name: "Town Ain't Big Enough", blurb: "Western social deduction game. Phones are the host, so nobody sits out." },
    ] },
  { section: "Rate the ideas", id: "idea_missing", type: "text", optional: true,
    prompt: "Got an idea that isn't on that list?", placeholder: "Totally optional" },

  // ---------- Round 6 ----------
  { section: "What it feels like", id: "tone", type: "multi", max: 2,
    prompt: "What mood do you want people to feel?", hint: "Pick up to two.",
    choices: ["😂 Silly and roast-y", "🥹 Sweet and sentimental", "⚔️ Competitive",
              "🕵️ Mystery and suspense", "🏔️ Adventurous"] },
  { section: "What it feels like", id: "setting", type: "single",
    prompt: "Where are the players?",
    choices: ["🛋️ Everyone in the same room", "🌐 Spread out, playing online", "🌲 Out in the real world", "🤷 Doesn't matter"] },
  { section: "What it feels like", id: "screen_vs_world", type: "single",
    prompt: "How much of it happens on a screen?",
    choices: ["All screen", "Mostly screen, with real-world bits", "Mostly real world, phone as a helper"] },

  // ---------- Round 7 ----------
  { section: "Skills and roles", id: "skill", type: "grid",
    prompt: "Be honest. How good are you at each of these?",
    levels: [["😬", "Nope"], ["🌱", "Learning"], ["👍", "Solid"], ["💪", "Strong"]],
    rows: ROLE_LIST },
  { section: "Skills and roles", id: "love_doing", type: "multi", max: 2,
    prompt: "Which parts would you happily do forever?", hint: "Pick up to two.", choices: ROLE_LIST },
  { section: "Skills and roles", id: "never_doing", type: "multi",
    prompt: "Which parts would you rather never touch?", hint: "Pick any, or none.", choices: ROLE_LIST },
  { section: "Skills and roles", id: "disagree", type: "single",
    prompt: "When we disagree, what should happen?",
    choices: ["Business calls go to Jake, tech calls go to Jared", "Whoever cares more decides",
              "Talk it out until we agree", "Flip a coin and keep moving"] },

  // ---------- Round 8 ----------
  { section: "How we build it", id: "build_with", type: "multi",
    prompt: "What are you excited to build with?", hint: "Pick all that fit.",
    choices: ["Simple static pages", "A database", "User accounts and logins", "Real-time multiplayer",
              "AI inside the product", "Payments", "No-code tools", "Whatever gets it done fastest"] },
  { section: "How we build it", id: "ai_role", type: "single",
    prompt: "How should AI fit in?",
    choices: ["AI helps us build it, customers never see it", "AI is part of the product and makes things for customers", "Either is fine"] },
  { section: "How we build it", id: "public", type: "single",
    prompt: "How do you feel about posting about it in public?",
    choices: ["Love it. Build in public.", "Fine under a brand name, not my face", "I'd rather stay behind the scenes"] },

  // ---------- Round 9: lightning ----------
  { section: "Lightning round", id: "vs", type: "vs",
    prompt: "Quick! Which one?",
    pairs: [
      { id: "ship", a: "🚀 Ship it ugly this week", b: "💎 Ship it polished next month" },
      { id: "bets", a: "🎯 One big hit", b: "🎲 Lots of small bets" },
      { id: "feels", a: "😂 Make people laugh", b: "🥹 Make people tear up (the good kind)" },
      { id: "party_trail", a: "🎉 A party", b: "🌲 A trail" },
      { id: "rhythm", a: "🏁 Weekend build sprint", b: "⏰ An hour every night" },
      { id: "who_buys", a: "🌍 Strangers on the internet", b: "🤝 People we know" },
      { id: "build_sell", a: "🛠️ Build the thing", b: "📣 Sell the thing" },
    ] },

  // ---------- Round 10 ----------
  { section: "Last words", id: "secret_idea", type: "text", optional: true,
    prompt: "One thing you secretly want to build, however silly.", placeholder: "Optional" },
  { section: "Last words", id: "quit_trigger", type: "text", optional: true,
    prompt: "What would make you want to stop this experiment?", placeholder: "Optional, and honesty helps" },
  { section: "Last words", id: "anything_else", type: "text", optional: true,
    prompt: "Anything else that should shape what we build first?", placeholder: "Optional" },
];
