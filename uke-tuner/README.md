# Uke Tuner

A phone-first ukulele tuner for standard tuning (G4 C4 E4 A4).

- Tap **Start** and allow the mic. Pluck a string: the big letter is the string it thinks you're tuning, and the needle shows how far low or high you are, in cents (100 cents is one fret). Green means in tune (within 5 cents), and the string gets a check mark.
- It picks the closest string by itself. Tap a string to lock it, which helps when a string is way off. Tap it again to go back to auto.
- The mic stops when you tap Stop or leave the page.

## Files

- `index.html`, `style.css`, `app.js`: the page.
- `tuner-core.js`: the tuning math (no browser code).
- `pitchy.js`: [Pitchy](https://github.com/ianprime0509/pitchy) 4.1.0 and its dependency fft.js 4.0.4, both MIT, bundled into one file so the page needs no outside CDN. License in `LICENSE-pitchy.txt`.

## Testing without a mic

Add `?tone=440` (any frequency) to the address. Start then feeds a silent built-in tone into the tuner instead of the mic. `window.tuner.reading` shows the latest reading.
