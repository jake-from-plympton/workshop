# Crooked Peak

Game #2 from the Jake & Jared Workshop. A one-player mountain race for phones: the Crooked Peak Skyrace, a full marathon (26.2 miles) up and back with 7,500 feet of climbing. Pick a pace for each leg, juggle water and leg energy, deal with trail events and afternoon storms, and beat the cutoffs. A run takes about 10 minutes and ends with a finish time you can copy and send.

## Files

| File | What it holds |
| --- | --- |
| `content.js` | The course, paces, gear, weather and every trail event. Edit this to add events or change the jokes. |
| `engine.js` | Game rules with no page code: timing, water, legs, rival, cutoffs, results and share text. |
| `ui.js` | Screens, the top bar, the elevation profile and buttons. |
| `index.html`, `style.css` | Page and look. |

## Courses

- Every course number gives the same weather, rival pace and trail events, and the same luck for the same choice. That makes times comparable.
- With no number, everyone gets the same "today's course". `?course=1234` opens a specific one, and the share text includes that link.

## Challenges

The share text at the end holds a challenge link (`?course=...&vs=Name&s=...`). The `s` value is that runner's arrival time at the end of each leg. Whoever opens it races that exact run on the same course: their rival dot and the gaps at each leg come from the real splits instead of the built-in rival. No server needed.

## Group races

"Invite friends" on the start page makes a group race for the current course and gives a link (`?c=code`). Anyone who opens it races that course, their rival is the best run on the board so far, and their time goes onto a shared leaderboard.

- Data lives in the free Supabase project "workshop": tables `cp_challenges` and `cp_entries`, closed to the public key.
- The page only calls three checked functions: `cp_create_challenge`, `cp_post_entry` and `cp_get_board`. Each runner's best run counts.
- Read a board by hand: `select name, finish_sec, dnf, created_at from cp_entries where code = '...' order by finish_sec;`

## Testing

Add `#demo` to the address (for example `.../crooked-peak/?course=777#demo`) to watch a bot play a whole race in about a minute.

## Adding group voting later

The engine already works one decision at a time:

- `SF.decision(state)` returns the prompt and the choices.
- `SF.choose(state, i)` applies choice `i` and returns what happened.
- Outcomes are seeded by course, leg, step and choice, so every phone would show the same result.

A live version could show `decision()` to everyone through Supabase Realtime, collect votes, and call `choose()` with the winner. Nothing in `engine.js` would need to change.
