# The Two Trees: The Rematch

A tiny browser game: two trees about 100 yards apart, two runners on opposite sides of the loop, and whoever catches the other wins. You play as Jared. Jake is the computer. It is completely fair.*

Play it: open `index.html`, or visit the GitHub Pages link for this repo.

## How to play

- Tap the big button as fast as you can to run (on a laptop, mash **Space**).
- Catch Jake before Jake catches you.
- ☕ Coffee makes you fast. Coffee also has consequences.
- 📱 **Send taunt** texts Jake mid-race. Results may vary (they won't).
- ✂️ **Downgrade** shortens the loop, a time-honored Jared race-day tradition.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Screens and layout |
| `style.css` | Look and feel |
| `game.js` | Game engine. All jokes, taunts, rigs and roasts live in the `CONTENT` block at the top |

No build step, no backend, no trackers, no external fonts. Sound is generated with the Web Audio API. The all-time record is kept in the browser's local storage.

## Changing it

- **Jokes and lines:** edit `CONTENT` at the top of `game.js`.
- **Difficulty and pacing:** edit `CFG` in `game.js` (tap power, Jake's speed, when the finale starts).
- **Names and colors:** search `game.js` for `JARED` and `JAKE` in `render()`, and the color variables at the top of `style.css`.

Game #1 from the Jake & Jared workshop. The real ones are next.

*You can totally win this, Jake didn't build it so Jake always wins…that would be cruel, no way he did that
