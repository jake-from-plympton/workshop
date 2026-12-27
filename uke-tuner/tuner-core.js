// Pure tuning math, no browser APIs, so it can be tested on its own.

// Standard ukulele tuning, string 4 (closest to your chin) to string 1.
export const STRINGS = [
  { id: "G", note: "G4", freq: 392.0 },
  { id: "C", note: "C4", freq: 261.63 },
  { id: "E", note: "E4", freq: 329.63 },
  { id: "A", note: "A4", freq: 440.0 },
];

const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

// How far apart two pitches are, in cents (100 cents = one fret).
export function centsBetween(freq, target) {
  return 1200 * Math.log2(freq / target);
}

// The closest named note to any pitch, e.g. 445 Hz -> A4, +20 cents.
export function nearestNote(freq) {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  const exact = 440 * 2 ** ((midi - 69) / 12);
  return {
    name: NOTE_NAMES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    cents: centsBetween(freq, exact),
  };
}

// The uke string a pitch is meant to be, or the locked one if a string is locked.
export function pickString(freq, lockedId = null) {
  const pool = lockedId ? STRINGS.filter((s) => s.id === lockedId) : STRINGS;
  let best = null;
  for (const s of pool) {
    const cents = centsBetween(freq, s.freq);
    if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { string: s, cents };
  }
  return best;
}

export const IN_TUNE_CENTS = 5;

// What to tell the player for a reading.
export function advice(cents) {
  if (Math.abs(cents) <= IN_TUNE_CENTS) return { state: "in", text: "In tune" };
  const far = Math.abs(cents) > 50;
  if (cents < 0) return { state: "flat", text: far ? "Way low, tighten" : "A bit low, tighten" };
  return { state: "sharp", text: far ? "Way high, loosen" : "A bit high, loosen" };
}

// Middle value of a short list, to stop the needle from jumping around.
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Keeps the last few pitches and gives back a steady one.
export class PitchSmoother {
  constructor(size = 5) {
    this.size = size;
    this.values = [];
  }
  push(freq) {
    // A jump of more than about a semitone means a new string was plucked: start over.
    const last = this.values[this.values.length - 1];
    if (last && Math.abs(centsBetween(freq, last)) > 80) this.values = [];
    this.values.push(freq);
    if (this.values.length > this.size) this.values.shift();
    return median(this.values);
  }
  clear() {
    this.values = [];
  }
}
