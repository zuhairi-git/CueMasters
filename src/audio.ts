export type SoundKind = 'cue' | 'ball' | 'rail' | 'pocket';
/** Classic uses a recorded cue strike. Studio models the cue strike. Both use recorded ball contact. */
export type SoundStyle = 'classic' | 'studio';
export const soundStyles: readonly SoundStyle[] = ['studio', 'classic'];
type RecordedSoundKind = Extract<SoundKind, 'cue' | 'ball'>;

type SoundEvent = { kind: SoundKind; strength: number };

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
 * A pot: the ball knocks the pocket jaw, drops onto the leather or return
 * floor, clacks against balls already there, then trickles to rest.
 * Bounce gaps shrink geometrically, as they do for a real ball losing energy.
 */
function renderPocket(tier: number, variant: number, sampleRate: number, random = Math.random) {
  const intensity = [0.3, 0.62, 1][tier];
  const pitch = 1 + (variant - (studioVariants - 1) / 2) * 0.04;
  const data = new Float32Array(Math.ceil(sampleRate * 0.86));
  addThud(data, sampleRate, 0, 0.35 + 0.35 * intensity, 1600 + 1400 * intensity, 70, pitch, random);
  const landing = 0.05 + random() * 0.025;
  addThud(data, sampleRate, landing, 1, 700 + 900 * intensity, 48, pitch * 0.9, random);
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
  normalize(data, 0.9);
  return data;
}

/**
 * Studio sounds are rendered once per strength tier and variant, then replayed.
 * Each models what is struck: resin on resin, leather on resin, resin on rubber,
 * and a ball dropping through a leather pocket onto the return rail.
 */
function renderStudio(kind: SoundKind, tier: number, variant: number, sampleRate: number, random = Math.random) {
  if (kind === 'pocket') return renderPocket(tier, variant, sampleRate, random);
  const intensity = [0.3, 0.62, 1][tier];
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
  private warming = false;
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
        limiter.connect(this.context.destination);
        this.startClothBed(this.context);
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

  private playOnce(context: AudioContext, buffer: AudioBuffer, level: number, room: boolean, delay = 0) {
    this.output!.gain.setTargetAtTime(this.volume, context.currentTime, 0.02);
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = level;
    source.buffer = buffer;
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

  /**
   * Renders the synthesised sounds that play mid-shot (pot chimes, callouts) or as the result card appears (the
   * fanfare and the loss sting) ahead of time, one per idle moment, so none is synthesised inside a frame.
   */
  private prewarm(context: AudioContext) {
    if (this.warming) return;
    this.warming = true;
    const jobs: (() => unknown)[] = [
      ...Array.from({ length: potChimeSteps }, (_, step) => () => this.chime(context, step)),
      ...(['sting', 'foul', 'tap', 'back', 'confirm', 'coin'] as const).map(kind => () => this.uiBuffer(context, kind)),
      () => this.loss(context),
      () => { this.fanfareBuffer ??= this.buffer(context, renderFanfare(context.sampleRate)); },
    ];
    const later = (job: () => void) => typeof requestIdleCallback === 'function' ? requestIdleCallback(job) : setTimeout(job, 120);
    const next = () => {
      const job = jobs.shift();
      if (!job) return;
      try { job(); } catch { return; }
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
    for (const { kind, strength } of events) this.play(context, kind, strength);
  }

  private play(context: AudioContext, kind: SoundKind, strength: number, delay = Math.random() * 0.006) {
    if (kind === 'ball' || (kind === 'cue' && this.style === 'classic')) {
      const variants = this.recordings?.[kind];
      if (variants?.length) {
        this.playRecording(context, kind, strength, variants[Math.floor(Math.random() * variants.length)], delay);
        return;
      }
    }
    this.playStudio(context, kind, strength, delay);
  }

  private playStudio(context: AudioContext, kind: SoundKind, strength: number, delay: number) {
    const intensity = Math.min(1, Math.max(0, strength / (kind === 'cue' ? 4 : kind === 'rail' ? 3 : kind === 'pocket' ? 3 : 2.5)));
    const tier = intensity < 0.34 ? 0 : intensity < 0.7 ? 1 : 2;
    const variant = Math.floor(Math.random() * studioVariants);
    const key = kind + tier + variant;
    let buffer = this.studio.get(key);
    if (!buffer) {
      const data = renderStudio(kind, tier, variant, context.sampleRate);
      buffer = context.createBuffer(1, data.length, context.sampleRate);
      buffer.getChannelData(0).set(data);
      this.studio.set(key, buffer);
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    // Softer contacts are duller as well as quieter.
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'pocket' ? 6500 + intensity * 4000 : kind === 'rail' ? 1500 + intensity * 1500
      : kind === 'cue' ? 3600 + intensity * 5000 : 4800 + intensity * 12000;
    gain.gain.value = Math.min(0.62, (kind === 'pocket' ? 0.16 : 0.02) + 0.52 * intensity ** 0.85);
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
      send.gain.value = kind === 'pocket' ? 0.18 : kind === 'rail' ? 0.12 : 0.2;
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
          const slice = (start: number, end: number) => {
            const firstFrame = Math.floor(start * recording.sampleRate);
            const frameCount = Math.min(recording.length - firstFrame, Math.floor((end - start) * recording.sampleRate));
            const clip = context.createBuffer(recording.numberOfChannels, frameCount, recording.sampleRate);
            for (let channel = 0; channel < recording.numberOfChannels; channel++) {
              const samples = recording.getChannelData(channel).subarray(firstFrame, firstFrame + frameCount);
              const output = clip.getChannelData(channel);
              const fadeFrames = Math.min(Math.floor(recording.sampleRate * 0.006), Math.floor(frameCount / 2));
              for (let frame = 0; frame < frameCount; frame++) {
                const fadeIn = fadeFrames ? Math.min(1, frame / fadeFrames) : 1;
                const fadeOut = fadeFrames ? Math.min(1, (frameCount - 1 - frame) / fadeFrames) : 1;
                output[frame] = samples[frame] * Math.min(fadeIn, fadeOut);
              }
            }
            return clip;
          };
          this.recordings = {
            cue: [slice(0.025, 0.24)],
            ball: [slice(0.24, 0.46), slice(0.47, 0.72), slice(0.73, 0.96)],
          };
        } catch (error) {
          this.recordings = {};
          console.warn('Could not load the billiards recording; using synthesized sound effects.', error);
        }
      })();
    }
    return this.recordingsLoading;
  }

  private playRecording(context: AudioContext, kind: RecordedSoundKind, strength: number, buffer: AudioBuffer, delay: number) {
    const intensity = Math.min(1, Math.max(0, strength / (kind === 'cue' ? 4 : 2.5)));
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const variation = 0.97 + Math.random() * 0.06;
    source.buffer = buffer;
    source.playbackRate.value = variation;
    filter.type = 'lowpass';
    filter.frequency.value = 12000;
    gain.gain.value = Math.min(0.55, 0.025 + 0.48 * intensity ** 0.82);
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
