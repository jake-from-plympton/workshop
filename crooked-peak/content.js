/* Crooked Peak: course, weather and trail events.
   Everything you might want to tweak for fun lives in this file.
   Events get a helper `a` with:
     a.time(min)   add minutes to your race clock (negative saves time)
     a.legs(d)     change leg energy (0-100)
     a.water(d)    change water in liters, or a.water('full')
     a.karma(d)    hidden luck score
     a.flag(k,v)   set a flag, a.has(k) to read it
     a.stat(k)     count something for the results screen
     a.rival(m)    add minutes to your rival's clock
     a.luck(p)     true with chance p (nudged by karma)
     a.name, a.rivalName, a.weather, a.gear
*/
(function (root) {
  const SF = root.SF || (root.SF = {});

  SF.RACE = {
    name: 'Crooked Peak Skyrace',
    startAlt: 6400,
    startClock: 7 * 60, // 7:00 AM
  };

  // 10 legs, up and back. cutoff = race minutes allowed to arrive.
  SF.LEGS = [
    { to: 'Switchback Alley', mi: 3.5, gain: 1800, intro: 'The gun goes off in Old Town Square. Three and a half miles of switchbacks through the pines, straight up.', zone: 'forest' },
    { to: 'Gnarly Pines Aid', mi: 2.5, gain: 1300, intro: 'The trail narrows into twisted old pines. The first aid station is up ahead.', zone: 'forest', aid: 'full' },
    { to: 'Rattlesnake Ridge', mi: 2.5, gain: 1000, intro: 'Out of the trees onto a rocky ridge. No water out here.', zone: 'ridge' },
    { to: 'Treeline Hut', mi: 2.0, gain: 1200, intro: 'Steep forest climb to Treeline Hut, the first cutoff.', zone: 'forest', aid: 'full', cutoff: 225 },
    { to: 'The Staircase', mi: 1.5, gain: 1300, intro: 'Above treeline. Thin air, giant rock steps, nowhere to hide from the weather.', zone: 'alpine' },
    { to: 'Crooked Peak Summit', mi: 1.0, gain: 900, intro: 'The last mile to the top. The summit cutoff is waiting.', zone: 'alpine', aid: 'summit', cutoff: 290 },
    { to: 'Treeline Hut', mi: 3.0, gain: -2200, intro: "Halfway! Now it's all downhill, starting with exposed rock and loose scree.", zone: 'alpine', aid: 'full' },
    { to: 'Gnarly Pines Aid', mi: 3.0, gain: -2000, intro: 'Back into the trees. The trail is fast and your quads know it.', zone: 'forest', aid: 'full' },
    { to: 'Switchback Alley', mi: 3.6, gain: -1800, intro: 'Switchbacks all the way down. No aid until the finish.', zone: 'forest' },
    { to: 'the Finish', mi: 3.6, gain: -1500, intro: 'The last 3.6 miles. You can hear the finish line announcer.', zone: 'town', aid: 'finish', cutoff: 445 },
  ];

  SF.PACES = {
    easy:   { up: 'Power hike', down: 'Float it',  time: 1.15, water: 0.8, legs: 0.55 },
    steady: { up: 'Steady',     down: 'Steady',    time: 1.0,  water: 1.0, legs: 1.0 },
    send:   { up: 'Send it',    down: 'Bomb it',   time: 0.86, water: 1.3, legs: 2.0 },
  };

  SF.GEAR = {
    handheld: { label: 'Handheld bottle', cap: 0.6, time: 1.0 },
    vest:     { label: 'Hydration vest',  cap: 1.5, time: 1.02 },
  };

  SF.WEATHER = {
    cool:   { icon: '🌄', label: 'Crisp morning',   time: 1.0,  water: 0.8, legs: 0.95 },
    clear:  { icon: '☀️', label: 'Bluebird sky',    time: 1.0,  water: 1.0, legs: 1.0 },
    hot:    { icon: '🥵', label: 'Baking sun',      time: 1.04, water: 1.5, legs: 1.15 },
    wind:   { icon: '💨', label: 'Howling wind',    time: 1.08, water: 1.1, legs: 1.1 },
    clouds: { icon: '⛅', label: 'Clouds building', time: 1.0,  water: 0.9, legs: 1.0 },
    storm:  { icon: '⛈️', label: 'Thunderstorm',    time: 1.12, water: 0.7, legs: 1.15, jacket: { time: 1.05, legs: 1.0 } },
    rain:   { icon: '🌧️', label: 'Cold rain',       time: 1.06, water: 0.7, legs: 1.08, jacket: { time: 1.0, legs: 1.0 } },
  };

  SF.AID_FOOD = [
    'boiled potatoes dipped in salt', 'flat Coke and a pickle', 'a quesadilla of questionable origin',
    'two bacon strips and a hug', 'pierogies from a volunteer\u2019s grandma', 'watermelon and gummy bears',
    'warm broth that tastes like heaven', 'a PB&J cut into perfect triangles',
  ];

  SF.AID_LINES = [
    'A volunteer in a dinosaur costume cheers you in.',
    'Someone rings a cowbell directly into your soul.',
    'A kid hands you a cup and says "you look tired."',
    'The aid station is playing 80s power ballads. It helps.',
    'A sign reads: "Smile if you peed a little."',
  ];

  // ---------- Trail events ----------
  // tags: climb, descent, forest, ridge, alpine, town
  SF.EVENTS = [
    {
      id: 'shortcut', tags: ['climb'],
      text: 'A faint path cuts straight up past three switchbacks. Two runners ahead just took it. A course marshal is... somewhere.',
      choices: [
        { label: 'Take the shortcut', hint: 'Save ~6 min · risky', go: a => {
          a.stat('cuts'); a.karma(-1);
          if (a.luck(0.5)) { a.time(-6); return 'You pop out ahead of four people. Nobody saw. Probably.'; }
          if (a.r() < 0.6) { a.time(5); return 'A marshal with a clipboard was waiting at the top. You walk back down and do it properly. Plus a lecture.'; }
          a.time(7); return 'The path ends at a cliff and a very confused chipmunk. You backtrack.';
        } },
        { label: 'Stay on the switchbacks', hint: 'Honest', go: a => { a.karma(1); return 'You take every switchback like a saint. The trail gods notice.'; } },
      ],
    },
    {
      id: 'gel', tags: ['climb', 'descent'],
      text: 'The runner ahead drops a gel and doesn\u2019t notice.',
      choices: [
        { label: 'Run it up to them', hint: '+1 min · good karma', go: a => { a.time(1); a.karma(2); return 'They\u2019re thrilled. Being a good person weighs nothing.'; } },
        { label: 'Eat it yourself', hint: 'Legs boost · bad karma', go: a => { a.legs(12); a.karma(-2); return 'Salted caramel. Delicious. Slightly evil.'; } },
        { label: 'Leave it', hint: 'Not your problem', go: () => 'Someone behind you is about to have a great day.' },
      ],
    },
    {
      id: 'creek', tags: ['forest'],
      text: 'The trail crosses a rushing creek. There\u2019s a sketchy log, some wet rocks, or just... the water.',
      choices: [
        { label: 'Rock hop', hint: 'Fast · slippery', go: a => {
          if (a.luck(0.6)) return 'Nailed it. Dry feet, big ego.';
          a.flag('wet', true); a.legs(-6); return 'One rock was a liar. Squish, squish, squish.';
        } },
        { label: 'Wade in and fill your bottle', hint: '+2 min · full water · wet feet', go: a => {
          a.time(2); a.water('full'); a.flag('wet', true);
          if (a.r() < 0.3) { a.flag('stomach', true); return 'Cold, clear, refreshing. Your stomach will have opinions about this later.'; }
          return 'Cold, clear, refreshing. Wet shoes, full bottle.';
        } },
        { label: 'Walk the log', hint: '+2 min · safe-ish', go: a => {
          a.time(2);
          if (a.luck(0.85)) return 'Balance of a gymnast. Nobody clapped, but they should have.';
          a.flag('wet', true); a.legs(-5); return 'The log rolls. You do not. Wet up to the knees.';
        } },
      ],
    },
    {
      id: 'goat', tags: ['ridge', 'alpine'],
      text: 'A mountain goat is standing in the middle of the trail, chewing slowly and staring at you.',
      choices: [
        { label: 'Wait it out', hint: '+3 min', go: a => { a.time(3); return 'After a long, judgmental pause, the goat wanders off.'; } },
        { label: 'Squeeze past', hint: 'Free · goat may disagree', go: a => {
          if (a.luck(0.55)) return 'It lets you by with deep disrespect.';
          a.water(-0.2); a.legs(-6); a.time(1); return 'It headbutts your water bottle and wins.';
        } },
        { label: 'Make friends', hint: '+2 min · good karma', go: a => { a.time(2); a.karma(1); a.stat('goat'); return 'You and the goat share a moment. Ten out of ten, would befriend again.'; } },
      ],
    },
    {
      id: 'blister', tags: ['climb'],
      text: 'A hot spot is forming on your heel.',
      choices: [
        { label: 'Stop and tape it', hint: '+3 min', go: a => { a.time(3); return 'Fixed. Future you says thanks.'; } },
        { label: 'Ignore it', hint: 'Free · might get worse', go: a => {
          if (a.luck(0.5)) return 'It fades. The mountain giveth.';
          a.flag('blister', true); return 'It turns into a full blister. The downhills will be spicy.';
        } },
      ],
    },
    {
      id: 'porta', tags: ['forest', 'town'],
      text: a => a.has('stomach')
        ? 'A lone porta-potty appears. There\u2019s a line of three. That creek water is making its case loudly.'
        : 'A lone porta-potty appears. There\u2019s a line of three. Your stomach votes yes.',
      choices: [
        { label: 'Wait in line', hint: '+5 min', go: a => { a.time(5); a.flag('stomach', false); return 'Worth every minute. You leave lighter and wiser.'; } },
        { label: 'Find a tree', hint: '+1 min · bad karma', go: a => {
          a.time(1); a.karma(-1); a.flag('stomach', false);
          if (a.luck(0.8)) return 'Quick, discreet, done. The tree will never tell.';
          a.stat('caught'); return 'A hiking club rounds the bend mid-moment. Eye contact was made.';
        } },
        { label: 'Hold it', hint: 'Costs legs', go: a => { a.legs(a.has('stomach') ? -15 : -7); return a.has('stomach') ? 'You clench through a full mile. You are a changed person.' : 'Mind over bladder. Mostly.'; } },
      ],
    },
    {
      id: 'photo', tags: ['climb', 'descent'],
      text: 'A race photographer is crouched at the next bend.',
      choices: [
        { label: 'Run for the photo', hint: 'Costs a little legs', go: a => { a.legs(-4); a.stat('photo'); return 'Heroic. Fake, but heroic.'; } },
        { label: 'Keep hiking', hint: 'Honest', go: a => { a.stat('sadphoto'); return 'Your race photo shows someone who has accepted their fate.'; } },
        { label: 'Jumping pose', hint: 'Iconic or a disaster', go: a => {
          a.stat('photo');
          if (a.luck(0.7)) { a.legs(-6); return 'Mid-air, arms up, perfect light. Iconic.'; }
          a.legs(-10); a.time(1); return 'You stick the landing on your face. Still a great photo.';
        } },
      ],
    },
    {
      id: 'hiker', tags: ['climb'],
      text: 'A hiker coming down asks how much farther it is to the top.',
      choices: [
        { label: 'Tell the truth', hint: 'Good karma', go: a => { a.karma(1); return '"About four miles and a lot of feet." They sit down on a rock to think about their life.'; } },
        { label: '"Just around the corner!"', hint: 'Bad karma', go: a => { a.karma(-1); return 'They believe you. Their afternoon is going to be long.'; } },
      ],
    },
    {
      id: 'salt', tags: ['climb', 'descent'],
      text: 'A friendly runner holds out a bag of salt tabs.',
      choices: [
        { label: 'Take one', hint: 'Small legs boost', go: a => { a.legs(6); a.flag('salt', true); return 'Salty and wonderful. Your calves relax a little.'; } },
        { label: 'No thanks', hint: 'You trust your sweat', go: () => 'You trust your own electrolytes. Bold.' },
      ],
    },
    {
      id: 'altitude', tags: ['alpine'],
      text: 'The air is thin up here. A dull headache starts behind your eyes.',
      choices: [
        { label: 'Slow down and breathe', hint: '+3 min · legs back', go: a => { a.time(3); a.legs(5); return 'Deep breaths. The headache backs off.'; } },
        { label: 'Drink extra water', hint: 'Costs 0.25 L', go: a => {
          if (a.waterLeft() < 0.2) { a.legs(-8); return 'You tip your bottle back and get one sad drop. The headache stays.'; }
          a.water(-0.25); return 'Gulp gulp. The fog clears.';
        } },
        { label: 'Ignore it', hint: 'Costs legs', go: a => { a.legs(-10); return 'You ignore it. It does not ignore you.'; } },
      ],
    },
    {
      id: 'scree', tags: ['alpine'], only: 'descent',
      text: 'A long field of loose scree drops below you. A couple of runners are basically skiing it.',
      choices: [
        { label: 'Ski the scree', hint: 'Save ~5 min · risky', go: a => {
          if (a.luck(0.6)) { a.time(-5); return 'You surf it like a legend. Crowd goes wild (one marmot).'; }
          a.time(-2); a.legs(-12); a.stat('falls'); return 'Halfway down you become a rolling rock. Souvenir knee.';
        } },
        { label: 'Pick your way down', hint: 'Safe', go: () => 'Slow and careful. Your knees send a thank-you note.' },
        { label: 'Butt-slide', hint: 'Save ~3 min', go: a => { a.time(-3); a.stat('shorts'); return 'Very fast. Your shorts did not survive.'; } },
      ],
    },
    {
      id: 'quads', tags: ['forest', 'town'], only: 'descent',
      text: 'Steep, smooth downhill. Your quads are filing a formal complaint.',
      choices: [
        { label: 'Let it fly', hint: 'Save ~4 min · costs legs', go: a => { a.time(-4); a.legs(-10); return 'Wheee. Your quads have left the group chat.'; } },
        { label: 'Walk the steep bit', hint: '+3 min · legs back', go: a => { a.time(3); a.legs(6); return 'A dignified walk. Your legs come back to life.'; } },
      ],
    },
    {
      id: 'dog', tags: ['forest', 'town'],
      text: 'A very happy dog at a trail junction would like to say hi.',
      choices: [
        { label: 'Pet the dog', hint: '+1 min · morale boost', go: a => { a.time(1); a.legs(6); a.karma(1); a.stat('dogs'); return 'Very good dog. You feel ten percent faster.'; } },
        { label: 'No time', hint: 'Free', go: a => { a.legs(-2); return 'The dog looks sad. So are you, a little.'; } },
      ],
    },
    {
      id: 'ribbons', tags: ['forest', 'ridge'],
      text: 'Two trails split. Someone trampled the course arrow, and there\u2019s a ribbon on each side.',
      choices: [
        { label: 'Go left', hint: '50/50', go: a => {
          if (a.luck(0.5)) return 'Correct! You feel like a navigator.';
          a.time(6); a.stat('lost'); return 'You find a family having a picnic. Wrong way.';
        } },
        { label: 'Go right', hint: '50/50', go: a => {
          if (a.luck(0.5)) return 'Correct! Instincts of a mountain guide.';
          a.time(6); a.stat('lost'); return 'The trail turns into a parking lot. Wrong way.';
        } },
        { label: 'Wait for someone who knows', hint: '+2 min · sure thing', go: a => { a.time(2); return 'A local in a cowboy hat points you the right way without breaking stride.'; } },
      ],
    },
    {
      id: 'marmot', tags: ['alpine'],
      text: 'A marmot has unzipped your pocket and is eating your gel. It is holding eye contact.',
      choices: [
        { label: 'Chase it', hint: '+2 min · might win it back', go: a => {
          a.time(2); a.legs(-4);
          if (a.luck(0.5)) { a.legs(10); return 'You win it back. A little chewed, but yours.'; }
          return 'The marmot wins. The marmot always wins.';
        } },
        { label: 'Let it have it', hint: 'Good karma', go: a => { a.karma(1); a.legs(-3); return 'It earned it, honestly.'; } },
      ],
    },
    {
      id: 'views', tags: ['ridge', 'alpine'], only: 'climb',
      text: 'You crest a rise and the whole valley opens up below you. It\u2019s ridiculous.',
      choices: [
        { label: 'Stop and take it in', hint: '+2 min · legs back', go: a => { a.time(2); a.legs(5); a.stat('views'); return 'Absolutely worth it.'; } },
        { label: 'Views are for after', hint: 'Free', go: () => 'Head down. You\u2019ll see it on someone else\u2019s phone later.' },
      ],
    },
    {
      id: 'speaker', tags: ['forest', 'ridge', 'town'],
      text: 'A runner ahead is blasting music from a speaker clipped to their pack.',
      choices: [
        { label: 'Ride the vibes', hint: 'Save ~2 min', go: a => { a.time(-2); return 'Three songs of pure momentum. You hate that it works.'; } },
        { label: 'Blast past them', hint: 'Save ~1 min · costs legs', go: a => { a.time(-1); a.legs(-6); return 'Silence again. Glorious, expensive silence.'; } },
      ],
    },
    {
      id: 'bee', tags: ['forest'],
      text: 'Something stings your calf. Probably a bee. Possibly revenge.',
      choices: [
        { label: 'Walk it off', hint: '+1 min', go: a => { a.time(1); return 'Ow. Okay. Moving on.'; } },
        { label: 'Scream and sprint', hint: 'Save ~2 min · costs legs', go: a => { a.time(-2); a.legs(-6); return 'Fastest 200 meters of your life.'; } },
      ],
    },
    {
      id: 'watch', tags: ['climb', 'descent'],
      text: 'Your watch dies.',
      choices: [
        { label: 'Run by feel', hint: 'Free', go: a => { a.stat('nowatch'); return 'Pure. Ancient. Unverified.'; } },
        { label: 'Fiddle with it', hint: '+2 min', go: a => { a.time(2); return 'It turns on, says "Low battery," and dies again.'; } },
      ],
    },
    {
      id: 'cramp', tags: ['climb', 'descent'],
      text: a => a.has('salt')
        ? 'Your calf twitches like it\u2019s about to cramp... then that salt tab kicks in. Crisis avoided.'
        : 'Your calf locks up into a cramp the size of a baseball.',
      choices: [
        { label: 'Stop and stretch', hint: '+3 min', show: a => !a.has('salt'), go: a => { a.time(3); return 'You stretch against a tree. It slowly lets go.'; } },
        { label: 'Run through it', hint: 'Free · 50/50', show: a => !a.has('salt'), go: a => {
          if (a.luck(0.5)) return 'You shuffle through it and it melts away.';
          a.time(2); a.legs(-12); return 'It wins. You hop on one leg for a while.';
        } },
        { label: 'Nice', hint: 'Salt tab for the win', show: a => a.has('salt'), go: () => 'Best trade you made all day.' },
      ],
    },
    {
      id: 'trailmagic', tags: ['forest', 'town'],
      text: 'Someone at a trailhead is handing out orange slices from a cooler. Unofficial, but glorious.',
      choices: [
        { label: 'Grab a few', hint: '+1 min · legs and water', go: a => { a.time(1); a.legs(7); a.water(0.15); return 'Cold, juicy, perfect. You could cry.'; } },
        { label: 'Wave and keep going', hint: 'Free', go: () => 'A polite wave. Discipline.' },
      ],
    },
  ];

  // ---------- Scripted moments ----------
  SF.RIVAL_MEET = {
    text: a => a.rivalWasAhead
      ? `You round a corner on the ridge and there's ${a.rivalName}, hands on knees. "Oh. Hey," they say, way too casually.`
      : `Familiar heavy breathing behind you. ${a.rivalName} pulls up alongside and says, "Fancy seeing you here."`,
    choices: [
      { label: 'Surge and drop them', hint: 'Costs legs · gain on rival', go: a => { a.legs(-12); a.time(-1); a.rival(3); return `You throw in a surge. ${a.rivalName} doesn't follow. Yet.`; } },
      { label: 'Run together a while', hint: 'Legs boost', go: a => { a.legs(5); return 'You trade trash talk for a mile. Somehow it helps both of you.'; } },
      { label: 'Let them go', hint: 'Save your legs', go: a => { a.legs(3); a.rival(-3); return `${a.rivalName} pulls away. "See you at the top!" Ugh.`; } },
    ],
  };

  SF.RIVAL_SHOWDOWN = {
    close: {
      text: a => a.rivalGap > 0
        ? `Through the trees you spot ${a.rivalName}'s shirt on the switchbacks below. About ${Math.max(1, Math.round(a.rivalGap))} min ahead of you.`
        : `You hear ${a.rivalName} yelling your name from the switchbacks above. They're about ${Math.max(1, Math.round(-a.rivalGap))} min back and closing.`,
      choices: [
        { label: 'Go all in', hint: 'Big legs cost · big gain', go: a => { a.legs(-20); a.time(-3); a.rival(2); return 'You run like the finish line owes you money.'; } },
        { label: 'Hold your pace', hint: 'Stay smart', go: () => 'Patience. Races are won by people who still have legs at mile 22.' },
        { label: 'Yell "ON YOUR LEFT!"', hint: 'Psych them out', go: a => {
          if (a.luck(0.5)) { a.rival(3); return `${a.rivalName} panics and trips over a root. Not your proudest moment. Still counts.`; }
          a.karma(-1); return `${a.rivalName} just laughs. Now everyone thinks you're weird.`;
        } },
      ],
    },
    far: {
      text: a => a.rivalGap > 0
        ? `No sign of ${a.rivalName} ahead. Somewhere down there they're probably already eating a burrito.`
        : `No sign of ${a.rivalName} behind you. Just you, the trail and the sound of your own breathing.`,
      choices: [
        { label: 'Dig deep anyway', hint: 'Costs legs · save ~2 min', go: a => { a.legs(-10); a.time(-2); return 'For pride. For glory. For the group chat.'; } },
        { label: 'Enjoy the moment', hint: 'Legs back', go: a => { a.legs(4); return 'Birds, pines, warm light. Not bad at all.'; } },
      ],
    },
  };

  SF.LIGHTNING = {
    text: 'Thunder cracks overhead. Your hair is starting to stand up and the rocks are buzzing. This is how mountain stories start.',
    choices: [
      { label: 'Hunker down low in the rocks', hint: '+12 min · safe', go: a => { a.time(12); a.stat('hunkered'); return 'Twelve long minutes. The cell rolls past. You\u2019re cold but very alive.'; } },
      { label: 'Jacket on, keep moving steady', hint: '+4 min · needs a jacket', show: a => a.gear.jacket, go: a => { a.time(4); a.stat('jacketwin'); return 'Hood up, head down, steady. That jacket just paid for itself.'; } },
      { label: 'Run hard to get below it', hint: 'Costs legs · risky', go: a => {
        a.legs(-15); a.stat('stormrun');
        if (a.luck(0.6)) return 'You run like your life depends on it, because maybe it does. You make it below treeline.';
        a.time(9); a.legs(-8); return 'A bolt hits the ridge way too close. You dive behind a boulder and stay there a while.';
      } },
    ],
  };
})(typeof window !== 'undefined' ? window : globalThis);
