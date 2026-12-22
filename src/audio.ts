export type SoundKind = 'cue' | 'ball' | 'rail' | 'pocket';
/** Classic uses a recorded cue strike. Studio models the cue strike. Both use recorded ball contact. */
export type SoundStyle = 'classic' | 'studio';
export const soundStyles: readonly SoundStyle[] = ['studio', 'classic'];
type RecordedSoundKind = Extract<SoundKind, 'cue' | 'ball'>;

type SoundEvent = { kind: SoundKind; strength: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
// Speeds in m/s: up to the firm speed a contact fills out quickly, beyond it a hard shot keeps growing to the hardest one.
const firmSpeed: Record<SoundKind, number> = { cue: 4, ball: 2.5, rail: 3, pocket: 3 };
const hardestSpeed: Record<SoundKind, number> = { cue: 9, ball: 9, rail: 7, pocket: 7 };
/** How firmly something was struck: `intensity` covers touch and medium pace, `hard` everything above. Both run 0-1. */
function strike(kind: SoundKind, strength: number) {
  const firm = firmSpeed[kind];
  return { intensity: clamp01(strength / firm), hard: clamp01((strength - firm) / (hardestSpeed[kind] - firm)) };
}

/** What a hard hit adds to the recording: a bright snap, a low thump, extra clacks of a bursting rack and a room tail. */
type HardLayer = { above: number; peak: number; snap: number; thump: number; clacks: number; tail: number };
const hardLayers: Record<RecordedSoundKind, HardLayer[]> = {
  cue: [
    { above: 3.4, peak: 0.95, snap: 0.35, thump: 0.08, clacks: 0, tail: 0 },
    { above: 5.2, peak: 0.95, snap: 0.7, thump: 0.18, clacks: 0, tail: 0 },
  ],
  ball: [
    { above: 2.6, peak: 0.95, snap: 0.45, thump: 0, clacks: 0, tail: 0 },
    { above: 4, peak: 0.82, snap: 1, thump: 0.16, clacks: 1, tail: 0.6 },
    { above: 5.5, peak: 0.95, snap: 1.5, thump: 0.3, clacks: 5, tail: 1 },
  ],
};
// Every cut from the recording starts this many seconds before its attack, so added layers land exactly on it.
const clipLead = 0.0015;
// Seconds before another contact may bring its own room tail, so a burst rack is one crack and not a wash.
const crackGap = 0.14;
// Contacts in one frame mask each other: each one after the loudest gives way a little more, so a full rack stays clear.
const crowding = 0.84;

/** Leaves ordinary levels alone and rounds off what would clip. It covers inputs of -2 to 2, so the signal goes in halved. */
function softCeiling() {
  const curve = new Float32Array(2049);
  const knee = 0.7;
  const headroom = 0.28;
  for (let i = 0; i < curve.length; i++) {
    const input = i / (curve.length - 1) * 4 - 2;
    const size = Math.abs(input);
    curve[i] = size <= knee ? input : Math.sign(input) * (knee + headroom * Math.tanh((size - knee) / headroom));
  }
  return curve;
}

const maxPendingSounds = 24;
const maxSoundsPerFlush = 8;
const studioVariants = 4;
// [frequency in Hz, decay per second, amplitude]
type Mode = [number, number, number];

/** Decaying partials struck together: the ring of a hard object. */
function ring(modes: Mode[], time: number, pitch: number) {
  let sample = 0;
  for (let mode = 0; mode < modes.length; mode++) {
    const [frequency, decay, amplitude] = modes[mode];
    sample += Math.sin(time * Math.PI * 2 * frequency * pitch + mode * 1.37) * amplitude * Math.exp(-time * decay);
  }
  return sample;
}

function normalize(data: Float32Array, peak: number) {
  let loudest = 0;
  for (let i = 0; i < data.length; i++) loudest = Math.max(loudest, Math.abs(data[i]));
  if (!loudest) return;
  const tail = Math.min(data.length, 96);
  for (let i = 0; i < data.length; i++) data[i] *= peak / loudest * Math.min(1, (data.length - 1 - i) / tail);
}

/** A dull, broadband knock: a ball meeting leather, rubber or the pocket floor. */
function addThud(data: Float32Array, sampleRate: number, at: number, level: number, cutoff: number, decay: number, pitch: number, random: () => number) {
  const start = Math.max(0, Math.floor(at * sampleRate));
  const end = Math.min(data.length, start + Math.ceil(sampleRate * 6 / decay));
  const coefficient = Math.min(1, cutoff * 2 * Math.PI / sampleRate);
  let low = 0;
  let lower = 0;
  for (let i = start; i < end; i++) {
    const since = (i - start) / sampleRate;
    low += ((random() * 2 - 1) - low) * coefficient;
    lower += (low - lower) * coefficient;
    // Short, heavily damped body modes give weight without any lingering tone.
    const body = ring([[310, 160, 0.22], [690, 210, 0.3], [1180, 300, 0.18]], since, pitch);
    data[i] += level * (1 - Math.exp(-since * 2600)) * Math.exp(-since * decay) * (lower * 2.4 + body);
  }
}

/** A low tone that falls as it fades: the weight under a heavy hit. */
function addDrop(data: Float32Array, sampleRate: number, at: number, level: number, from: number, to: number, glide: number, decay: number) {
  const start = Math.floor(at * sampleRate);
  const end = Math.min(data.length, start + Math.ceil(sampleRate * 7 / decay));
  let phase = 0;
  for (let i = start; i < end; i++) {
    const since = (i - start) / sampleRate;
    phase += 2 * Math.PI * (to + (from - to) * Math.exp(-since * glide)) / sampleRate;
    data[i] += level * (1 - Math.exp(-since * 700)) * Math.exp(-since * decay) * Math.sin(phase);
  }
}

type NoiseSweep = { at?: number; level: number; from: number; to: number; glide: number; attack?: number; decay: number; low?: boolean; width?: number };
/** Noise through a filter that glides from one frequency to another: cracks, whooshes, rumbles and air. */
function addNoise(data: Float32Array, sampleRate: number, { at = 0, level, from, to, glide, attack = 2500, decay, low = false, width = 1 }: NoiseSweep, random: () => number) {
  const start = Math.floor(at * sampleRate);
  const end = Math.min(data.length, start + Math.ceil(sampleRate * 7 / decay));
  let first = 0;
  let second = 0;
  for (let i = start; i < end; i++) {
    const since = (i - start) / sampleRate;
    const frequency = Math.min(sampleRate * 0.45, to + (from - to) * Math.exp(-since * glide));
    const slope = Math.tan(Math.PI * frequency / sampleRate);
    const band = (first + slope * (random() * 2 - 1 - second)) / (1 + slope * (slope + width));
    const bass = second + slope * band;
    first = 2 * band - first;
    second = 2 * bass - second;
    data[i] += level * (1 - Math.exp(-since * attack)) * Math.exp(-since * decay) * (low ? bass : band * width);
  }
}

/** The bright, very short click of resin on resin. */
function addClick(data: Float32Array, sampleRate: number, at: number, level: number, pitch: number, random: () => number) {
  const start = Math.max(0, Math.floor(at * sampleRate));
  const end = Math.min(data.length, start + Math.ceil(sampleRate * 0.03));
  let previous = 0;
  for (let i = start; i < end; i++) {
    const since = (i - start) / sampleRate;
    const noise = random() * 2 - 1;
    const bright = (noise - previous * 0.86) * Math.exp(-since * 2600);
    previous = noise;
    const clack = ring([[2650, 380, 0.45], [4300, 470, 0.35], [6050, 620, 0.2]], since, pitch);
    data[i] += level * (1 - Math.exp(-since * 9000)) * (clack + bright * 0.35);
  }
}

/**
 * The recorded strike with the layers a hard hit adds. The recording has almost nothing above 5 kHz,
 * so turning it up alone sounds louder but not harder.
 */
function renderHardStrike(clip: Float32Array[], layer: HardLayer, sampleRate: number, random = Math.random) {
  const frames = Math.max(clip[0].length, layer.tail ? Math.ceil(sampleRate * (0.4 + 0.2 * layer.tail)) : 0);
  const added = new Float32Array(frames);
  addClick(added, sampleRate, clipLead, layer.snap, 1.06, random);
  addNoise(added, sampleRate, { at: clipLead, level: layer.snap * 0.9, from: 7500, to: 3200, glide: 60, attack: 9000, decay: 130 }, random);
  if (layer.thump) addDrop(added, sampleRate, clipLead, layer.thump, 230, 85, 45, 26);
  let at = clipLead + 0.006;
  for (let clack = 0; clack < layer.clacks; clack++) {
    addClick(added, sampleRate, at, layer.snap * 0.75 * 0.8 ** clack, 0.88 + random() * 0.3, random);
    at += 0.006 + random() * 0.011;
  }
  const sides = clip.map(samples => added.map((sample, i) => sample + (samples[i] ?? 0) * 0.85));
  if (layer.tail) {
    sides.forEach((side, channel) => {
      const dry = side.slice();
      for (const [delay, level] of [[0.013, 0.2], [0.023, 0.15], [0.037, 0.11], [0.054, 0.08]]) {
        const offset = Math.floor((delay + channel * 0.0031) * sampleRate);
        for (let i = offset; i < frames; i++) side[i] += dry[i - offset] * level * layer.tail;
      }
      let smooth = 0;
      for (let i = 0; i < frames; i++) {
        const time = i / sampleRate;
        smooth += ((random() * 2 - 1) - smooth) * Math.max(0.07, 0.6 * Math.exp(-time * 8));
        side[i] += smooth * 0.8 * layer.tail * (1 - Math.exp(-time * 160)) * Math.exp(-time * 10);
      }
    });
  }
  for (const side of sides) {
    // Gentle saturation thickens the hit without raising its peak.
    for (let i = 0; i < frames; i++) side[i] = Math.tanh(side[i] * (1 + 0.6 * layer.snap));
    normalize(side, layer.peak);
  }
  return sides;
}

/**
 * A pot: the ball knocks the pocket jaw, drops onto the leather or return
 * floor, clacks against balls already there, then trickles to rest.
 * Bounce gaps shrink geometrically, as they do for a real ball losing energy.
 */
function renderPocket(tier: number, variant: number, sampleRate: number, random = Math.random) {
  const intensity = Math.min(1, tierIntensity[tier]);
  const pitch = 1 + (variant - (studioVariants - 1) / 2) * 0.04;
  const data = new Float32Array(Math.ceil(sampleRate * 0.86));
  addThud(data, sampleRate, 0, 0.35 + 0.35 * intensity, 1600 + 1400 * intensity, 70, pitch, random);
  const landing = 0.05 + random() * 0.025;
  addThud(data, sampleRate, landing, 1, 700 + 900 * intensity, 48, pitch * 0.9, random);
  // A fast ball slams into the back of the pocket: low weight, high enough for a phone speaker to carry some of it.
  const weight = [0, 0, 0.2, 0.42][tier];
  if (weight) {
    addDrop(data, sampleRate, 0, weight * 0.6, 210, 95, 40, 30);
    addDrop(data, sampleRate, landing, weight, 175, 68, 30, 20);
  }
  let at = landing;
  let gap = 0.075 + random() * 0.035 + intensity * 0.02;
  let level = 0.5 + 0.2 * intensity;
  const bounces = 2 + Math.round(intensity * 2 + random());
  for (let bounce = 0; bounce < bounces; bounce++) {
    at += gap;
    if (bounce === 0 || random() < 0.6) addClick(data, sampleRate, at, level, pitch * (0.96 + random() * 0.08), random);
    else addThud(data, sampleRate, at, level * 1.2, 900, 80, pitch, random);
    gap *= 0.5 + random() * 0.12;
    level *= 0.5 + random() * 0.1;
  }
  // A faint, irregular trickle down the return gully, never a steady tone.
  const rollStart = at + 0.02;
  const rollLength = data.length / sampleRate - rollStart;
  if (rollLength > 0.1) {
    let low = 0;
    let lower = 0;
    let wobble = 0;
    let wobbleTarget = 1;
    for (let i = Math.floor(rollStart * sampleRate); i < data.length; i++) {
      const progress = (i / sampleRate - rollStart) / rollLength;
      low += ((random() * 2 - 1) - low) * Math.min(1, 900 * 2 * Math.PI / sampleRate);
      lower += (low - lower) * Math.min(1, 220 * 2 * Math.PI / sampleRate);
      if (random() < 40 / sampleRate) wobbleTarget = 0.4 + random() * 0.6;
      wobble += (wobbleTarget - wobble) * Math.min(1, 60 / sampleRate);
      data[i] += (low - lower) * 0.12 * intensity * wobble * Math.sin(Math.PI * progress) ** 2 * (1 - progress);
    }
  }
  if (weight) {
    // Saturation keeps the knock and the clacks as present as they were under the added weight.
    normalize(data, 1);
    for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * (1 + 2 * weight));
  }
  normalize(data, 0.9);
  return data;
}

// How hard each rendered tier is struck; the last one is a shot past the firm speed.
const tierIntensity = [0.3, 0.62, 1, 1.4];

/**
 * Studio sounds are rendered once per strength tier and variant, then replayed.
 * Each models what is struck: resin on resin, leather on resin, resin on rubber,
 * and a ball dropping through a leather pocket onto the return rail.
 */
function renderStudio(kind: SoundKind, tier: number, variant: number, sampleRate: number, random = Math.random) {
  if (kind === 'pocket') return renderPocket(tier, variant, sampleRate, random);
  const intensity = tierIntensity[tier];
  const pitch = 1 + (variant - (studioVariants - 1) / 2) * 0.03;
  const duration = kind === 'cue' ? 0.16 : kind === 'rail' ? 0.14 : 0.09;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  let previousNoise = 0;
  let softNoise = 0;
  let lowNoise = 0;
  for (let i = 0; i < data.length; i++) {
    const time = i / sampleRate;
    const noise = random() * 2 - 1;
    const bright = noise - previousNoise * 0.86;
    previousNoise = noise;
    if (kind === 'ball') {
      const click = bright * (0.2 + 0.5 * intensity) * Math.exp(-time * 2400);
      const clack = ring([
        [1180, 190, 0.22], [2740, 260, 0.5], [4350, 330, 0.34 + 0.2 * intensity],
        [6120, 420, 0.18 + 0.3 * intensity], [8900, 560, 0.08 + 0.25 * intensity],
      ], time, pitch);
      data[i] = (1 - Math.exp(-time * 9000)) * (clack + click);
    } else if (kind === 'cue') {
      softNoise += (noise - softNoise) * Math.min(1, 2500 * 2 * Math.PI / sampleRate);
      const chalk = softNoise * 0.3 * Math.exp(-time * 240);
      // Leather on resin: a quick, woody tock that dies before it can hum.
      const tock = ring([
        [260, 110, 0.12], [470, 140, 0.3], [880, 170, 0.4], [1650, 220, 0.3], [2900, 300, 0.12 + 0.2 * intensity],
      ], time, pitch);
      data[i] = (1 - Math.exp(-time * 2200)) * (tock + chalk);
    } else {
      // Resin into rubber: a damped, papery thup with a short knock from the rail wood.
      softNoise += (noise - softNoise) * Math.min(1, (900 + 900 * intensity) * 2 * Math.PI / sampleRate);
      lowNoise += (softNoise - lowNoise) * Math.min(1, (900 + 900 * intensity) * 2 * Math.PI / sampleRate);
      const knock = ring([[240, 150, 0.25], [520, 190, 0.3], [930, 260, 0.15 * intensity]], time, pitch);
      data[i] = (1 - Math.exp(-time * 1800)) * (lowNoise * 2.2 * Math.exp(-time * 70) + knock);
    }
  }
  // A ball driven into the cushion also shakes the rail behind it.
  if (kind === 'rail' && tier === 3) addDrop(data, sampleRate, 0, 0.2, 260, 130, 40, 32);
  normalize(data, 0.9);
  return data;
}

/** A small, soft room: a few early reflections and a short diffuse tail. */
function renderRoom(sampleRate: number, channel: number, random = Math.random) {
  const data = new Float32Array(Math.ceil(sampleRate * 0.42));
  let smooth = 0;
  for (let i = 0; i < data.length; i++) {
    const time = i / sampleRate;
    // The tail darkens as it decays, as soft furnishings swallow the highs first.
    smooth += ((random() * 2 - 1) - smooth) * Math.max(0.08, 0.7 * Math.exp(-time * 9));
    data[i] = smooth * Math.exp(-time * 11) * (1 - Math.exp(-time * 400));
  }
  for (const [at, level] of [[0.011, 0.5], [0.019, -0.36], [0.031, 0.27], [0.047, -0.18]]) {
    const index = Math.floor((at + channel * 0.0023) * sampleRate);
    if (index < data.length) data[index] += level;
  }
  return data;
}

/** Bell notes [frequency, start, level] struck in turn; `decay` is how fast each one fades. */
function renderBells(notes: [number, number, number][], seconds: number, sampleRate: number, decay = 3.4, peak = 0.8) {
  const data = new Float32Array(Math.ceil(sampleRate * seconds));
  for (let i = 0; i < data.length; i++) {
    const time = i / sampleRate;
    let sample = 0;
    for (const [frequency, at, level] of notes) {
      const since = time - at;
      if (since <= 0) continue;
      const angle = since * 2 * Math.PI * frequency;
      sample += level * (1 - Math.exp(-since * 900)) * (Math.sin(angle) * Math.exp(-since * decay)
        + 0.42 * Math.sin(angle * 2) * Math.exp(-since * decay * 1.6) + 0.2 * Math.sin(angle * 3.01) * Math.exp(-since * decay * 2.35));
    }
    data[i] = sample;
  }
  normalize(data, peak);
  return data;
}

/** A rising bell arpeggio that settles on the full chord. */
const renderFanfare = (sampleRate: number) => renderBells([
  [523.25, 0, 0.5], [659.25, 0.1, 0.5], [783.99, 0.2, 0.5], [1046.5, 0.3, 0.62],
  [523.25, 0.52, 0.3], [783.99, 0.52, 0.3], [1318.51, 0.52, 0.34],
], 1.9, sampleRate);

/** After a loss: three soft, falling notes that settle rather than mourn. */
const renderLoss = (sampleRate: number) => renderBells([
  [392, 0, 0.42], [311.13, 0.2, 0.42], [261.63, 0.42, 0.5], [392, 0.42, 0.16],
], 1.5, sampleRate, 3, 0.6);

/** Highest step of the pot chime: five semitones up, then it holds. */
export const potChimeSteps = 5;
/** One pot in a visit: a small brass bell, a semitone higher for each pot before it. */
const renderPotChime = (step: number, sampleRate: number) => {
  const frequency = 1046.5 * 2 ** (Math.min(potChimeSteps - 1, Math.max(0, Math.floor(step))) / 12);
  return renderBells([[frequency, 0, 0.6], [frequency * 1.5, 0.012, 0.12]], 0.7, sampleRate, 6.5, 0.6);
};

export type UiSound = 'tap' | 'back' | 'confirm' | 'coin' | 'sting' | 'foul';
// Seconds each sound lasts; knocks are short, chimes ring a little.
const uiLengths: Record<UiSound, number> = { tap: 0.09, back: 0.09, confirm: 0.34, coin: 0.46, sting: 0.5, foul: 0.32 };
// Where a knock's noise attack lands: the foul is two knocks.
const uiKnocks: Partial<Record<UiSound, number[]>> = { tap: [0], back: [0], foul: [0, 0.13] };
/**
 * Interface sounds made of the same stuff as the room: a wooden knock, a brass chime, a coin,
 * a brighter brass sting for a great shot and a soft, low double knock for a foul.
 */
function renderUi(kind: UiSound, sampleRate: number) {
  const seconds = uiLengths[kind];
  const data = new Float32Array(Math.ceil(sampleRate * seconds));
  const notes: [number, number, number, number][] = kind === 'tap' ? [[1180, 0, 0.8, 70], [1890, 0, 0.35, 110]]
    : kind === 'back' ? [[760, 0, 0.8, 60], [1210, 0, 0.3, 95]]
    : kind === 'confirm' ? [[880, 0, 0.55, 11], [1318.51, 0.07, 0.6, 10], [2637.02, 0.07, 0.16, 16]]
    : kind === 'sting' ? [[1318.51, 0, 0.45, 10], [1760, 0.06, 0.5, 9], [2637.02, 0.12, 0.55, 8], [3520, 0.12, 0.14, 15]]
    : kind === 'foul' ? [[196, 0, 0.8, 42], [311, 0, 0.3, 70], [174.61, 0.13, 0.75, 40], [277, 0.13, 0.26, 70]]
    : [[1975.53, 0, 0.5, 9], [2637.02, 0.06, 0.55, 8], [3951.07, 0.06, 0.18, 14]];
  const knocks = uiKnocks[kind] ?? [];
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    const time = i / sampleRate;
    let sample = 0;
    for (const [frequency, at, level, decay] of notes) {
      const since = time - at;
      if (since > 0) sample += level * (1 - Math.exp(-since * 2400)) * Math.sin(since * 2 * Math.PI * frequency) * Math.exp(-since * decay);
    }
    // A few milliseconds of noise give the knock its attack.
    seed = (seed * 16807) % 2147483647;
    for (const at of knocks) if (time >= at) sample += (seed / 2147483647 - 0.5) * 0.5 * Math.exp(-(time - at) * 900);
    data[i] = sample;
  }
  normalize(data, 0.7);
  return data;
}

export type FxSound = 'thunder' | 'shockwave' | 'magnet' | 'charge' | 'hurt' | 'heal' | 'ko' | 'gold';
/** Seconds each effect lasts, how loud it plays, and whether a lighter one is also pitched up (blows are, tuned sounds are not). */
const fxSounds: Record<FxSound, { seconds: number; level: number; blow?: boolean }> = {
  thunder: { seconds: 1.2, level: 0.55, blow: true },
  shockwave: { seconds: 0.9, level: 0.55, blow: true },
  magnet: { seconds: 1, level: 0.34 },
  charge: { seconds: 0.95, level: 0.3 },
  hurt: { seconds: 0.45, level: 0.5, blow: true },
  heal: { seconds: 1, level: 0.3 },
  ko: { seconds: 1.4, level: 0.62, blow: true },
  gold: { seconds: 0.8, level: 0.26 },
};

/** One struck bell made of two voices a hair apart, so it shimmers. `metal` moves the overtones from pure to clangy. */
function addBell(data: Float32Array, sampleRate: number, at: number, level: number, frequency: number, decay: number, metal = 0, attack = 1200) {
  const start = Math.floor(at * sampleRate);
  const partials: Mode[] = [[1, 1, 1], [2 + 0.76 * metal, 1.7, 0.36], [3.01 + 2.39 * metal, 2.6, 0.18]];
  for (const [ratio, fade, amplitude] of partials) {
    // Each voice steps a decaying oscillator instead of calling sin and exp for every sample, and stops once inaudible.
    const end = Math.min(data.length, start + Math.ceil(sampleRate * 7 / (decay * fade)));
    const shrink = Math.exp(-decay * fade / sampleRate);
    for (const detune of [0.9985, 1.0015]) {
      const turn = 2 * Math.PI * frequency * ratio * detune / sampleRate;
      const next = 2 * Math.cos(turn) * shrink;
      let before = -Math.sin(turn) / shrink;
      let now = 0;
      let silence = 1;
      const settle = Math.exp(-attack / sampleRate);
      for (let i = start; i < end; i++) {
        data[i] += level * 0.5 * amplitude * (1 - silence) * now;
        silence *= settle;
        const after = next * now - shrink * shrink * before;
        before = now;
        now = after;
      }
    }
  }
}

/** Gentle saturation, which also gives a small speaker overtones of the sub bass, then an even peak. */
function finishFx(data: Float32Array, drive: number) {
  normalize(data, 1);
  let slow = 0;
  for (let i = 0; i < data.length; i++) {
    const shaped = Math.tanh(data[i] * drive);
    slow += (shaped - slow) * 0.002;
    data[i] = shaped - slow;
  }
  normalize(data, 0.9);
  return data;
}

/** The Showdown effects: powers, special balls and the blows the two players trade. */
function renderFx(kind: FxSound, sampleRate: number, random = Math.random) {
  const data = new Float32Array(Math.ceil(sampleRate * fxSounds[kind].seconds));
  const noise = (sweep: NoiseSweep) => addNoise(data, sampleRate, sweep, random);
  const drop = (at: number, level: number, from: number, to: number, glide: number, decay: number) => addDrop(data, sampleRate, at, level, from, to, glide, decay);
  const bell = (at: number, level: number, frequency: number, decay: number, metal?: number, attack?: number) => addBell(data, sampleRate, at, level, frequency, decay, metal, attack);
  if (kind === 'thunder') {
    // The bolt, its ragged crackle, then the roll over a sub drop.
    noise({ level: 1.5, from: 9000, to: 1100, glide: 30, attack: 5000, decay: 24 });
    let at = 0.03;
    for (let crackle = 0; crackle < 9; crackle++) {
      noise({ at, level: 0.9 * 0.84 ** crackle, from: 3000 + random() * 3500, to: 500, glide: 22, attack: 5000, decay: 48 });
      at += 0.018 + random() * 0.05;
    }
    noise({ at: 0.02, level: 2.8, from: 1700, to: 200, glide: 3.5, attack: 40, decay: 2.3, low: true });
    drop(0, 0.5, 175, 42, 9, 4.6);
    return finishFx(data, 1.8);
  }
  if (kind === 'shockwave') {
    // A wall of air going out, its slap back, and a thin ring hanging in the middle.
    noise({ level: 1.5, from: 6500, to: 190, glide: 8, decay: 6 });
    drop(0, 0.62, 160, 40, 8, 5);
    noise({ at: 0.09, level: 0.8, from: 2200, to: 170, glide: 9, attack: 300, decay: 9 });
    drop(0.09, 0.28, 105, 42, 9, 7);
    bell(0, 0.14, 311, 6.5, 1);
    return finishFx(data, 1.7);
  }
  if (kind === 'magnet') {
    // A coil winding up: the hum climbs while its pulse quickens.
    let turn = 0;
    let pulse = 0;
    for (let i = 0; i < data.length; i++) {
      const time = i / sampleRate;
      const progress = i / data.length;
      turn += 2 * Math.PI * 92 * (1 + 0.45 * progress) / sampleRate;
      pulse += 2 * Math.PI * (8 + 20 * progress) / sampleRate;
      let hum = 0;
      for (let partial = 1; partial <= 7; partial++) {
        const colour = Math.exp(-(((partial - 1.5 - 4 * progress) / 2.2) ** 2));
        hum += (0.25 + colour) / partial ** 0.6 * (Math.sin(turn * partial) + Math.sin(turn * partial * 1.007 + partial));
      }
      data[i] = hum * 0.3 * (0.6 + 0.4 * Math.sin(pulse)) * (1 - Math.exp(-time * 45)) * (1 - progress) ** 1.1;
    }
    noise({ level: 1.5, from: 500, to: 3600, glide: 2.4, attack: 14, decay: 3.4, width: 0.35 });
    bell(0.04, 0.16, 1479.98, 4, 1, 60);
    return finishFx(data, 1.3);
  }
  if (kind === 'charge') {
    // A riser that lands on a bright bell: ready to fire.
    const landing = 0.36;
    let turn = 0;
    for (let i = 0; i < landing * sampleRate; i++) {
      const progress = i / sampleRate / landing;
      turn += 2 * Math.PI * 220 * 4 ** progress / sampleRate;
      const swell = progress ** 1.3 * Math.min(1, (1 - progress) * 14) * 0.34;
      data[i] = swell * (Math.sin(turn) + Math.sin(turn * 1.008) + 0.5 * Math.sin(turn * 2.004) + 0.5 * (random() * 2 - 1) * progress);
    }
    bell(landing, 0.62, 1318.51, 6);
    bell(landing, 0.44, 1975.53, 6.5);
    bell(landing + 0.05, 0.36, 2637.02, 7);
    drop(landing, 0.5, 240, 110, 30, 16);
    noise({ at: landing, level: 0.6, from: 8000, to: 4000, glide: 20, decay: 32 });
    return finishFx(data, 1.2);
  }
  if (kind === 'hurt') {
    // A body blow, with two falling voices that rub against each other.
    noise({ level: 1.6, from: 4200, to: 320, glide: 26, decay: 24 });
    drop(0, 0.8, 210, 70, 22, 12);
    drop(0.012, 0.3, 392, 196, 9, 10);
    drop(0.012, 0.26, 415.3, 207.65, 9, 10);
    return finishFx(data, 1.8);
  }
  if (kind === 'heal') {
    // Warm bells climbing a major chord through a breath of air.
    bell(0, 0.42, 523.25, 4, 0, 160);
    bell(0.075, 0.42, 659.25, 4, 0, 160);
    bell(0.15, 0.42, 783.99, 4, 0, 160);
    bell(0.225, 0.52, 1046.5, 4.2, 0, 160);
    bell(0, 0.26, 261.63, 3.2, 0, 60);
    noise({ level: 0.6, from: 3000, to: 7000, glide: 5, attack: 9, decay: 4.5 });
    return finishFx(data, 1.1);
  }
  if (kind === 'ko') {
    // The finishing blow: two hits, a long sub drop, a low gong and the hall answering.
    noise({ level: 1.7, from: 8000, to: 260, glide: 17, attack: 5000, decay: 13 });
    drop(0, 0.62, 165, 38, 6, 3.4);
    noise({ at: 0.17, level: 1.1, from: 3600, to: 220, glide: 14, decay: 11 });
    drop(0.17, 0.36, 130, 44, 10, 5);
    noise({ at: 0.03, level: 2.4, from: 1800, to: 210, glide: 3, attack: 30, decay: 2.2, low: true });
    bell(0, 0.36, 146.83, 2.4, 1);
    bell(0, 0.2, 220, 3.4, 1);
    bell(0.17, 0.16, 554.37, 4.5, 1);
    return finishFx(data, 1.9);
  }
  // Gold: a bright run of bells and a spill of coins.
  for (const [at, level, frequency] of [[0, 0.5, 1567.98], [0.05, 0.46, 1975.53], [0.1, 0.46, 2349.32], [0.155, 0.56, 3135.96]]) bell(at, level, frequency, 7.5, 0.4);
  let at = 0.2;
  for (let coin = 0; coin < 6; coin++) {
    bell(at, 0.2 * 0.86 ** coin, 3900 + random() * 1900, 26, 1);
    at += 0.03 + random() * 0.05;
  }
  noise({ level: 0.3, from: 9000, to: 6000, glide: 10, decay: 40 });
  return finishFx(data, 1.2);
}

export class GameAudio {
  private context?: AudioContext;
  private output?: GainNode;
  private clothGain?: GainNode;
  private clothFilter?: BiquadFilterNode;
  private recordings?: Partial<Record<RecordedSoundKind, AudioBuffer[]>>;
  private recordingsLoading?: Promise<void>;
  private pending: SoundEvent[] = [];
  private studio = new Map<string, AudioBuffer>();
  private room?: AudioNode;
  private fanfareBuffer?: AudioBuffer;
  private lossBuffer?: AudioBuffer;
  private chimeBuffers = new Map<number, AudioBuffer>();
  private uiBuffers = new Map<UiSound, AudioBuffer>();
  private fxBuffers = new Map<FxSound, AudioBuffer>();
  private hardClips = new Map<string, AudioBuffer>();
  private crackReady = 0;
  private prewarmed = false;
  private warming = false;
  private idleJobs: (() => unknown)[] = [];
  enabled = true;
  /** Menu clicks can be turned off on their own, leaving the table sounds on. */
  uiEnabled = true;
  volume = 0.45;
  style: SoundStyle = 'classic';

  async unlock() {
    if (!this.enabled) return;
    try {
      // On supported iOS versions, request playback audio so the Ring/Silent
      // switch does not mute game effects. Older WebKit versions may ignore it.
      const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (audioSession) {
        try { audioSession.type = 'playback'; } catch { /* Unsupported audio session type. */ }
      }
      this.context ??= new AudioContext();
      if (!this.output) {
        this.output = this.context.createGain();
        const limiter = this.context.createDynamicsCompressor();
        this.output.connect(limiter);
        this.startClothBed(this.context);
        if (typeof this.context.createWaveShaper === 'function') {
          // The limiter lets the first milliseconds of a hard crack through, which would clip at full volume.
          const halve = this.context.createGain();
          const ceiling = this.context.createWaveShaper();
          halve.gain.value = 0.5;
          ceiling.curve = softCeiling();
          limiter.connect(halve);
          halve.connect(ceiling);
          ceiling.connect(this.context.destination);
        } else limiter.connect(this.context.destination);
      }
      // Resume within the user gesture; recorded assets must not delay audio.
      // iOS WebKit needs an actual source started from a user activation.
      // Resume and start a silent buffer before yielding to any promise.
      if (this.context.state !== 'running') void this.context.resume();
      const silence = this.context.createBuffer(1, 1, this.context.sampleRate);
      const primer = this.context.createBufferSource();
      primer.buffer = silence;
      primer.connect(this.context.destination);
      primer.onended = () => primer.disconnect();
      primer.start(0);
      void this.loadRecordings(this.context);
      this.prewarm(this.context);
    } catch {
      // Gameplay remains available if the browser cannot start audio.
    }
  }

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.context && this.output) this.output.gain.setTargetAtTime(enabled ? this.volume : 0, this.context.currentTime, 0.02);
    if (!enabled) this.pending.length = 0;
  }

  setStyle(style: SoundStyle) {
    this.style = style;
  }

  /** Plays one strike, contact and pocket drop so a style can be auditioned from settings. */
  async preview() {
    await this.unlock();
    const context = this.context;
    if (!this.enabled || !context || !this.output) return;
    try { await context.resume(); } catch { /* Playback stays optional. */ }
    await this.loadRecordings(context);
    this.output.gain.setTargetAtTime(this.volume, context.currentTime, 0.02);
    this.play(context, 'cue', 2.4);
    this.play(context, 'ball', 2.1, 0.2);
    this.play(context, 'rail', 1.6, 0.42);
    this.play(context, 'pocket', 1.5, 0.62);
  }

  /** A short victory chime for the result screen. */
  fanfare() {
    const context = this.ready();
    if (!context) return;
    this.fanfareBuffer ??= this.buffer(context, renderFanfare(context.sampleRate));
    this.playOnce(context, this.fanfareBuffer, 0.3, true, 0.05);
  }

  /** The gentle counterpart of the fanfare, for a match the player lost. */
  lossSting() {
    const context = this.ready();
    if (!context) return;
    this.playOnce(context, this.loss(context), 0.24, true, 0.05);
  }

  /** A pot: the chime climbs a semitone for each pot already in the visit, up to five steps, then holds. */
  potChime(step: number) {
    const context = this.ready();
    if (!context || !Number.isFinite(step)) return;
    this.playOnce(context, this.chime(context, step), 0.16, true);
  }

  /** A Showdown effect; `strength` 0-1 runs from a glancing one to the full blow. Follows the sound switch and volume. */
  fx(kind: FxSound, strength = 1) {
    const context = this.ready();
    if (!context || !Number.isFinite(strength)) return;
    const force = clamp01(strength);
    const { level, blow } = fxSounds[kind];
    this.playOnce(context, this.fxBuffer(context, kind), level * (0.5 + 0.5 * force), true, 0, blow ? 1.12 - 0.12 * force : 1);
  }

  /** Table feedback (callouts): follows the sound switch and volume, not the menu-sound switch. */
  feedback(kind: UiSound) {
    if (this.ready()) this.playUi(kind);
  }

  /** A short interface sound for a pressed key, a confirmed choice or a paid reward. */
  ui(kind: UiSound = 'tap') {
    if (this.uiEnabled && this.ready()) this.playUi(kind);
  }

  /** The running context when sound may play now, else nothing. */
  private ready() {
    const context = this.context;
    if (!this.enabled || !context || !this.output || context.state !== 'running' || document.hidden) return;
    return context;
  }

  private buffer(context: AudioContext, data: Float32Array) {
    const buffer = context.createBuffer(1, data.length, context.sampleRate);
    buffer.getChannelData(0).set(data);
    return buffer;
  }

  private playOnce(context: AudioContext, buffer: AudioBuffer, level: number, room: boolean, delay = 0, rate = 1) {
    this.output!.gain.setTargetAtTime(this.volume, context.currentTime, 0.02);
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = level;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(gain);
    gain.connect(this.output!);
    const send = room ? this.roomSend(context) : undefined;
    if (send) gain.connect(send);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(context.currentTime + delay);
  }

  private playUi(kind: UiSound) {
    const context = this.context!;
    this.playOnce(context, this.uiBuffer(context, kind), kind === 'tap' || kind === 'back' ? 0.2 : kind === 'foul' ? 0.3 : 0.26, false);
  }

  private chime(context: AudioContext, step: number) {
    const index = Math.min(potChimeSteps - 1, Math.max(0, Math.floor(step)));
    let buffer = this.chimeBuffers.get(index);
    if (!buffer) {
      buffer = this.buffer(context, renderPotChime(index, context.sampleRate));
      this.chimeBuffers.set(index, buffer);
    }
    return buffer;
  }

  private loss(context: AudioContext) {
    return this.lossBuffer ??= this.buffer(context, renderLoss(context.sampleRate));
  }

  private uiBuffer(context: AudioContext, kind: UiSound) {
    let buffer = this.uiBuffers.get(kind);
    if (!buffer) {
      buffer = this.buffer(context, renderUi(kind, context.sampleRate));
      this.uiBuffers.set(kind, buffer);
    }
    return buffer;
  }

  private fxBuffer(context: AudioContext, kind: FxSound) {
    let buffer = this.fxBuffers.get(kind);
    if (!buffer) {
      buffer = this.buffer(context, renderFx(kind, context.sampleRate));
      this.fxBuffers.set(kind, buffer);
    }
    return buffer;
  }

  private studioBuffer(context: AudioContext, kind: SoundKind, tier: number, variant: number) {
    const key = kind + tier + variant;
    let buffer = this.studio.get(key);
    if (!buffer) {
      buffer = this.buffer(context, renderStudio(kind, tier, variant, context.sampleRate));
      this.studio.set(key, buffer);
    }
    return buffer;
  }

  /**
   * Renders the synthesised sounds that play mid-shot (pot chimes, callouts, effects, pocket and rail impacts) or as the
   * result card appears (the fanfare and the loss sting) ahead of time, one per idle moment, so none is synthesised inside a frame.
   */
  private prewarm(context: AudioContext) {
    if (this.prewarmed) return;
    this.prewarmed = true;
    this.whenIdle([
      ...Array.from({ length: potChimeSteps }, (_, step) => () => this.chime(context, step)),
      ...(['sting', 'foul', 'tap', 'back', 'confirm', 'coin'] as const).map(kind => () => this.uiBuffer(context, kind)),
      () => this.roomSend(context),
      ...(Object.keys(fxSounds) as FxSound[]).map(kind => () => this.fxBuffer(context, kind)),
      () => this.loss(context),
      () => { this.fanfareBuffer ??= this.buffer(context, renderFanfare(context.sampleRate)); },
      ...(['pocket', 'rail'] as const).map(kind => tierIntensity.map((_, tier) => () => {
        for (let variant = 0; variant < studioVariants; variant++) this.studioBuffer(context, kind, tier, variant);
      })).reduce((all, jobs) => all.concat(jobs), []),
    ]);
  }

  /** Prepares the layered hard hits as soon as the recording is in: the first break may be seconds away. */
  private prewarmHardStrikes(context: AudioContext) {
    const jobs: (() => unknown)[] = [];
    for (const kind of ['ball', 'cue'] as const) {
      const clips = this.recordings?.[kind] ?? [];
      hardLayers[kind].forEach((layer, tier) => clips.forEach((clip, index) => jobs.push(() => {
        const sides = Array.from({ length: clip.numberOfChannels }, (_, channel) => clip.getChannelData(channel));
        const rendered = renderHardStrike(sides, layer, clip.sampleRate);
        const buffer = context.createBuffer(rendered.length, rendered[0].length, clip.sampleRate);
        rendered.forEach((side, channel) => buffer.getChannelData(channel).set(side));
        this.hardClips.set(kind + tier + index, buffer);
      })));
    }
    this.idleJobs.unshift(...jobs);
    this.whenIdle([]);
  }

  private whenIdle(jobs: (() => unknown)[]) {
    this.idleJobs.push(...jobs);
    if (this.warming) return;
    this.warming = true;
    const later = (job: () => void) => typeof requestIdleCallback === 'function' ? requestIdleCallback(job) : setTimeout(job, 120);
    const next = () => {
      const job = this.idleJobs.shift();
      if (!job) {
        this.warming = false;
        return;
      }
      try { job(); } catch { /* A sound that cannot be prepared now is rendered or left out when it is played. */ }
      later(next);
    };
    later(next);
  }

  updateMotion(balls: readonly { vx: number; vz: number; pocketed: boolean }[]) {
    if (!this.enabled || !this.context || !this.clothGain || !this.clothFilter) return;
    let rollingSpeed = 0;
    for (const ball of balls) {
      if (!ball.pocketed) rollingSpeed += Math.hypot(ball.vx, ball.vz);
    }
    const now = this.context.currentTime;
    const level = Math.min(0.07, Math.max(0, rollingSpeed - 0.12) * 0.006);
    this.clothGain.gain.setTargetAtTime(level, now, rollingSpeed ? 0.08 : 0.18);
    this.clothFilter.frequency.setTargetAtTime(420 + Math.min(1100, rollingSpeed * 180), now, 0.1);
  }

  queue = (kind: SoundKind, strength: number) => {
    if (!this.enabled || !Number.isFinite(strength) || strength <= 0.06) return;
    const event = { kind, strength };
    if (this.pending.length < maxPendingSounds) {
      this.pending.push(event);
      return;
    }
    const quietest = this.pending.reduce((lowest, queued, index, events) =>
      queued.strength < events[lowest].strength ? index : lowest, 0);
    if (strength > this.pending[quietest].strength) this.pending[quietest] = event;
  };

  flush() {
    const context = this.context;
    if (!this.enabled || document.hidden) {
      this.pending.length = 0;
      return;
    }
    if (!context || !this.output || context.state !== 'running') return;
    this.output.gain.setTargetAtTime(this.volume, context.currentTime, 0.02);
    const events = this.pending.sort((a, b) => b.strength - a.strength).slice(0, maxSoundsPerFlush);
    this.pending.length = 0;
    events.forEach(({ kind, strength }, index) => this.play(context, kind, strength, undefined, crowding ** index));
  }

  private play(context: AudioContext, kind: SoundKind, strength: number, delay = Math.random() * 0.006, share = 1) {
    if (kind === 'ball' || (kind === 'cue' && this.style === 'classic')) {
      const variants = this.recordings?.[kind];
      if (variants?.length) {
        this.playRecording(context, kind, strength, this.strikeClip(context, kind, strength, Math.floor(Math.random() * variants.length)), delay, share);
        return;
      }
    }
    this.playStudio(context, kind, strength, delay, share);
  }

  /** The recorded clip for this strength: plain for a touch, layered for a hard hit once those are prepared. */
  private strikeClip(context: AudioContext, kind: RecordedSoundKind, strength: number, index: number) {
    const layers = hardLayers[kind];
    let tier = layers.length - 1;
    while (tier >= 0 && strength <= layers[tier].above) tier--;
    if (tier >= 0 && layers[tier].tail) {
      if (context.currentTime < this.crackReady) tier = 0;
      else this.crackReady = context.currentTime + crackGap;
    }
    return this.hardClips.get(kind + tier + index) ?? this.recordings![kind]![index];
  }

  private playStudio(context: AudioContext, kind: SoundKind, strength: number, delay: number, share: number) {
    const { intensity, hard } = strike(kind, strength);
    const tier = intensity < 0.34 ? 0 : intensity < 0.7 ? 1 : hard < 0.2 ? 2 : 3;
    const buffer = this.studioBuffer(context, kind, tier, Math.floor(Math.random() * studioVariants));
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    // Softer contacts are duller as well as quieter.
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'pocket' ? 6500 + intensity * 4000 + hard * 3000 : kind === 'rail' ? 1500 + intensity * 1500 + hard * 2600
      : kind === 'cue' ? 3600 + intensity * 5000 + hard * 5000 : 4800 + intensity * 12000;
    gain.gain.value = share * (Math.min(0.62, (kind === 'pocket' ? 0.16 : 0.02) + 0.52 * intensity ** 0.85) + 0.33 * hard);
    source.buffer = buffer;
    source.playbackRate.value = 0.975 + Math.random() * 0.05 + (kind === 'ball' ? intensity * 0.03 : 0);
    source.connect(filter);
    filter.connect(gain);
    const nodes: AudioNode[] = [source, filter, gain];
    let last: AudioNode = gain;
    if (typeof context.createStereoPanner === 'function') {
      // A little width keeps a busy break from collapsing into one point.
      const panner = context.createStereoPanner();
      panner.pan.value = (Math.random() * 2 - 1) * (kind === 'pocket' ? 0.45 : 0.28);
      gain.connect(panner);
      nodes.push(panner);
      last = panner;
    }
    last.connect(this.output!);
    const room = this.roomSend(context);
    if (room) {
      const send = context.createGain();
      send.gain.value = (kind === 'pocket' ? 0.18 : kind === 'rail' ? 0.12 : 0.2) * (1 + hard);
      last.connect(send);
      send.connect(room);
      nodes.push(send);
    }
    source.onended = () => { for (const node of nodes) node.disconnect(); };
    source.start(context.currentTime + delay);
  }

  /** The shared room reverb, created on first use where the browser supports it. */
  private roomSend(context: AudioContext) {
    if (this.room || typeof context.createConvolver !== 'function') return this.room;
    const convolver = context.createConvolver();
    const impulse = context.createBuffer(2, Math.ceil(context.sampleRate * 0.42), context.sampleRate);
    for (let channel = 0; channel < 2; channel++) impulse.getChannelData(channel).set(renderRoom(context.sampleRate, channel));
    convolver.buffer = impulse;
    const level = context.createGain();
    level.gain.value = 0.55;
    convolver.connect(level);
    level.connect(this.output!);
    this.room = convolver;
    return this.room;
  }

  private loadRecordings(context: AudioContext) {
    if (this.recordings) return Promise.resolve();
    if (!this.recordingsLoading) {
      this.recordingsLoading = (async () => {
        try {
          const response = await fetch(new URL('audio/playing-pool.wav', document.baseURI));
          if (!response.ok) throw new Error(`Pool sound request failed (${response.status})`);
          const recording = await context.decodeAudioData(await response.arrayBuffer());
          // A cut stops before the next strike on the tape; silence pads it to `seconds`.
          const slice = (attack: number, end: number, seconds: number) => {
            const start = attack - clipLead;
            const firstFrame = Math.floor(start * recording.sampleRate);
            const frameCount = Math.min(recording.length - firstFrame, Math.floor((end - start) * recording.sampleRate));
            const clip = context.createBuffer(recording.numberOfChannels, Math.floor(seconds * recording.sampleRate), recording.sampleRate);
            for (let channel = 0; channel < recording.numberOfChannels; channel++) {
              const samples = recording.getChannelData(channel).subarray(firstFrame, firstFrame + frameCount);
              const output = clip.getChannelData(channel);
              const riseFrames = Math.floor(recording.sampleRate * 0.001);
              const fadeFrames = Math.floor(recording.sampleRate * 0.02);
              for (let frame = 0; frame < frameCount; frame++) {
                const fadeIn = riseFrames ? Math.min(1, frame / riseFrames) : 1;
                const fadeOut = fadeFrames ? Math.min(1, (frameCount - 1 - frame) / fadeFrames) : 1;
                output[frame] = samples[frame] * Math.min(fadeIn, fadeOut);
              }
            }
            return clip;
          };
          this.recordings = {
            cue: [slice(0.033, 0.24, 0.215)],
            // The two clean ball strikes on the tape; what follows them is only balls trickling to rest.
            ball: [slice(0.255, 0.35, 0.18), slice(0.371, 0.53, 0.18)],
          };
          this.prewarmHardStrikes(context);
        } catch (error) {
          this.recordings = {};
          console.warn('Could not load the billiards recording; using synthesized sound effects.', error);
        }
      })();
    }
    return this.recordingsLoading;
  }

  private playRecording(context: AudioContext, kind: RecordedSoundKind, strength: number, buffer: AudioBuffer, delay: number, share: number) {
    const { intensity, hard } = strike(kind, strength);
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const variation = 0.97 + Math.random() * 0.06;
    source.buffer = buffer;
    source.playbackRate.value = variation;
    filter.type = 'lowpass';
    filter.frequency.value = 12000 + hard * 7000;
    gain.gain.value = share * (0.025 + 0.48 * intensity ** 0.82 + 0.4 * hard);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output!);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(context.currentTime + delay);
  }

  private startClothBed(context: AudioContext) {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low += ((Math.random() * 2 - 1) - low) * 0.045;
      data[i] = low * 1.8;
    }
    const source = context.createBufferSource();
    const highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter();
    this.clothGain = context.createGain();
    this.clothFilter = lowpass;
    source.buffer = buffer;
    source.loop = true;
    highpass.type = 'highpass';
    highpass.frequency.value = 100;
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 420;
    this.clothGain.gain.value = 0;
    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.clothGain);
    this.clothGain.connect(this.output!);
    source.start();
  }
}

/** One audio engine for the whole app, so settings can audition what the table plays. */
export const gameAudio = new GameAudio();
