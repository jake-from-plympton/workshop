# Jake & Jared Workshop

One repo for all of our games. Each game lives in its own folder, and the home page (`index.html`) links to each one.

| Folder | Game | Live link |
| --- | --- | --- |
| `two-trees/` | The Two Trees: The Rematch | `/two-trees/` on this repo's GitHub Pages site |
| `crooked-peak/` | Crooked Peak (was Summit Fever) | `/crooked-peak/` (add `?course=123` to race a specific course) |
| `summit-fever/` | Redirect to `crooked-peak/` so old links keep working | |
| `interview/` | The Workshop Interview (private links only, not on the home page) | `/interview/?who=...&k=...` |
| `uke-tuner/` | Uke Tuner (phone mic, standard G C E A tuning; add `?tone=440` to test with a silent built-in tone) | `/uke-tuner/` |
| `takeaways/` | Interview takeaways and next steps (same private links; text lives in Supabase) | `/takeaways/?who=...&k=...` |

## How it works

- GitHub Pages serves this repo from the `main` branch, root folder. Every folder becomes its own page, for example `.../workshop/two-trees/`.
- Each game is self-contained: its own `index.html`, CSS, JS and README, using relative paths only.
- No build step. Push to `main` and the site updates in a minute or so.

## Adding a game

1. Make a new folder, for example `my-game/`, with an `index.html` inside.
2. Add a card for it to the list in the root `index.html`.
3. Push to `main`.

If a game ever outgrows this repo, it can move to a repo of its own.
