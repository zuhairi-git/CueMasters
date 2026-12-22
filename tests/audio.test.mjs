import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

class AudioNodeMock {
  constructor() {
    this.gain = { value: 1, setTargetAtTime(value) { this.value = value; } };
    this.frequency = { value: 0, setTargetAtTime(value) { this.value = value; } };
    this.playbackRate = { value: 1 };
  }
  connect() {}
  disconnect() {}
}

class AudioContextMock {
  state = 'running';
  sampleRate = 8000;
  currentTime = 1;
  destination = new AudioNodeMock();
  sources = [];
  gainNodes = [];
  createGain() {
    const node = new AudioNodeMock();
    this.gainNodes.push(node);
    return node;
  }
  createDynamicsCompressor() { return new AudioNodeMock(); }
  createBiquadFilter() { return new AudioNodeMock(); }
  createBuffer(_channels, length) {
    const data = Array.from({ length: _channels }, () => new Float32Array(length));
    return {
      data: data[0],
      duration: length / this.sampleRate,
      length,
      numberOfChannels: _channels,
      sampleRate: this.sampleRate,
      getChannelData: channel => data[channel],
    };
  }
  async decodeAudioData() {
    const buffer = this.createBuffer(2, 12000);
    for (const frame of [0.06, 0.3, 0.52, 0.78].map(time => Math.floor(time * this.sampleRate))) {
      buffer.getChannelData(0)[frame] = 1;
      buffer.getChannelData(1)[frame] = 1;
    }
    return buffer;
  }
  createBufferSource() {
    const source = new AudioNodeMock();
    source.loop = false;
    source.start = () => this.sources.push(source);
    return source;
  }
}

globalThis.AudioContext = AudioContextMock;
globalThis.document = { hidden: false, baseURI: 'http://localhost/' };
const fetchUrls = [];
globalThis.fetch = async url => {
  fetchUrls.push(String(url));
  return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
};
const source = await readFile(new URL('../src/audio.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
// Idle rendering must not keep the finished test process alive.
const idleLater = job => setTimeout(job, 120).unref();
globalThis.requestIdleCallback = idleLater;
// The one-frame buffer that unlocks audio on iOS is not a game sound.
const impacts = audio => audio.context.sources.filter(item => !item.loop && item.buffer.length > 1);
const { GameAudio, gameAudio } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('cue, ball, rail, and pocket impacts have distinct sounds and responsive intensity', async () => {
  const audio = new GameAudio();
  await audio.unlock();
  // The recording decodes in the background so it never delays the first shot.
  await new Promise(resolve => setTimeout(resolve));
  audio.configure(true, 0.8);
  audio.queue('ball', 0.4);
  audio.queue('ball', 3);
  audio.queue('cue', 2);
  audio.queue('rail', 1);
  audio.queue('pocket', 1);
  audio.flush();

  const sources = impacts(audio);
  assert.equal(sources.length, 5);
  const durations = sources.map(item => item.buffer.duration);
  assert.ok(durations.filter(duration => duration < 0.3).length === 4);
  assert.ok(durations.some(duration => duration >= 0.36));
  const pocketImpact = sources.find(item => item.buffer.duration >= 0.36);
  assert.equal(pocketImpact.buffer.numberOfChannels, 1);
  assert.ok(sources.every(item => item.buffer.data.some(sample => sample !== 0)));
  const [ballImpact, , railImpact] = sources;
  assert.equal(ballImpact.buffer.numberOfChannels, 2);
  assert.equal(railImpact.buffer.numberOfChannels, 1);
  assert.ok(railImpact.buffer.duration < ballImpact.buffer.duration);
  const impactGains = audio.context.gainNodes.slice(2).map(node => node.gain.value);
  assert.ok(Math.max(...impactGains) > Math.min(...impactGains));
  assert.equal(audio.context.sources.filter(item => item.loop).length, 1);
  assert.equal(fetchUrls[0], 'http://localhost/audio/playing-pool.wav');
});

test('busy collisions remain polyphonic while the strongest impacts are kept', async () => {
  const audio = new GameAudio();
  await audio.unlock();
  for (let strength = 1; strength <= 12; strength++) audio.queue('ball', strength);
  audio.queue('ball', Number.NaN);
  audio.flush();

  const sources = impacts(audio);
  assert.equal(sources.length, 8);
  const impactGains = audio.context.gainNodes.slice(2).map(node => node.gain.value);
  assert.ok(impactGains[0] >= impactGains.at(-1));
});

test('cloth texture fades with ball motion and settles to silence', async () => {
  const audio = new GameAudio();
  await audio.unlock();
  const ball = { vx: 0, vz: 0, pocketed: false };
  audio.updateMotion([ball]);
  const clothGain = audio.context.gainNodes[1].gain.value;
  ball.vz = 2;
  audio.updateMotion([ball]);
  assert.ok(audio.context.gainNodes[1].gain.value > clothGain);
  ball.pocketed = true;
  audio.updateMotion([ball]);
  assert.equal(audio.context.gainNodes[1].gain.value, 0);
});

test('the studio style uses recorded ball contact and reuses its synthesized cue renders', async () => {
  fetchUrls.length = 0;
  const audio = new GameAudio();
  audio.setStyle('studio');
  await audio.unlock();
  await new Promise(resolve => setTimeout(resolve));
  audio.configure(true, 0.8);
  for (const [kind, strength] of [['ball', 0.4], ['ball', 3], ['cue', 2], ['rail', 1], ['pocket', 1]]) audio.queue(kind, strength);
  audio.flush();

  assert.deepEqual(fetchUrls, ['http://localhost/audio/playing-pool.wav']);
  const sources = impacts(audio);
  assert.equal(sources.length, 5);
  assert.deepEqual(sources.map(item => item.buffer.numberOfChannels), [2, 1, 1, 1, 2]);
  assert.ok(sources.every(item => item.buffer.data.some(sample => sample !== 0)));
  assert.ok(sources.every(item => item.buffer.data.every(sample => Number.isFinite(sample) && Math.abs(sample) <= 1)));
  const [ball, cue, rail, pocket] = sources.map(item => item.buffer.duration);
  assert.ok(rail < cue && cue < ball && ball < pocket);
  const gains = audio.context.gainNodes.slice(2).map(node => node.gain.value);
  assert.ok(Math.max(...gains) > Math.min(...gains));

  for (let i = 0; i < 60; i++) audio.queue('cue', 3);
  audio.flush();
  const hardHits = new Set(impacts(audio).slice(5).map(item => item.buffer));
  assert.ok(hardHits.size <= 4, 'rendered variants are reused');
});

test('switching to classic uses the already loaded cue recording, and the app shares one engine', async () => {
  fetchUrls.length = 0;
  const audio = new GameAudio();
  audio.setStyle('studio');
  await audio.unlock();
  await new Promise(resolve => setTimeout(resolve));
  audio.setStyle('classic');
  audio.queue('cue', 2.5);
  audio.queue('ball', 2);
  audio.flush();
  assert.deepEqual(fetchUrls, ['http://localhost/audio/playing-pool.wav']);
  assert.deepEqual(impacts(audio).map(item => item.buffer.numberOfChannels), [2, 2]);
  assert.ok(gameAudio instanceof GameAudio);
  assert.equal(gameAudio.style, 'classic');
});

test('a muted game stays silent for previews and the victory chime', async () => {
  const audio = new GameAudio();
  audio.setStyle('studio');
  audio.configure(false, 0.5);
  await audio.preview();
  audio.fanfare();
  assert.equal(audio.context, undefined);
  audio.configure(true, 0.5);
  await audio.unlock();
  audio.fanfare();
  const chime = impacts(audio).at(-1);
  assert.ok(chime.buffer.duration > 1.5);
  assert.ok(chime.buffer.data.some(sample => sample !== 0));
});

test('a pot is a short knock and clacks that fade out, not a sustained tone', async () => {
  for (const style of ['studio', 'classic']) {
    const audio = new GameAudio();
    audio.setStyle(style);
    await audio.unlock();
    audio.configure(true, 0.8);
    audio.queue('pocket', 2.5);
    audio.flush();
    const { data, length } = impacts(audio).at(-1).buffer;
    const rms = (from, to) => Math.sqrt(data.slice(from, to).reduce((sum, sample) => sum + sample * sample, 0) / (to - from));
    const window = Math.floor(length / 10);
    const opening = rms(0, window);
    // The landing and clacks are over well before the end; only a faint trickle remains.
    assert.ok(rms(length - 3 * window, length) < opening * 0.25, `${style} pocket tail stays quiet`);
  }
});

test('the pot chime climbs a semitone per pot for five steps, then holds', async () => {
  const audio = new GameAudio();
  await audio.unlock();
  audio.configure(true, 0.6);
  // Count zero crossings to compare pitch: each step is one semitone above the last.
  const crossings = data => data.slice(0, 2000).reduce((sum, sample, i, all) => sum + (i && Math.sign(sample) !== Math.sign(all[i - 1]) ? 1 : 0), 0);
  const steps = [0, 1, 2, 3, 4, 5, 9].map(step => {
    audio.potChime(step);
    return impacts(audio).at(-1).buffer;
  });
  const pitches = steps.map(buffer => crossings(buffer.data));
  for (let i = 1; i < 5; i++) assert.ok(pitches[i] > pitches[i - 1], 'step ' + i + ' is higher');
  assert.ok(Math.abs(pitches[4] / pitches[0] - 2 ** (4 / 12)) < 0.05, 'four semitones over four steps');
  assert.equal(steps[5], steps[4], 'the sixth pot holds the top step');
  assert.equal(steps[6], steps[4]);
  const { data, length } = steps[0];
  const peak = (from, to) => data.slice(from, to).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  assert.ok(peak(Math.floor(length * 0.8), length) < peak(0, Math.floor(length * 0.2)) * 0.2, 'the chime rings out');
});

test('callout feedback and the loss sting follow the sound switch, not the menu-sound switch', async () => {
  const audio = new GameAudio();
  await audio.unlock();
  audio.configure(true, 0.5);
  audio.uiEnabled = false;
  const before = impacts(audio).length;
  audio.ui('confirm');
  assert.equal(impacts(audio).length, before, 'menu sounds are off');
  for (const kind of ['confirm', 'sting', 'foul']) audio.feedback(kind);
  audio.lossSting();
  const played = impacts(audio).slice(before);
  assert.equal(played.length, 4);
  const [confirm, sting, foul, loss] = played.map(item => item.buffer);
  assert.ok(sting.duration > confirm.duration, 'the sting rings longer than the confirm');
  assert.ok(loss.duration > 1 && loss.data.some(sample => sample !== 0));
  // The foul is two knocks: two separate bursts of energy, not one.
  const rms = (from, to) => Math.sqrt(foul.data.slice(from, to).reduce((sum, sample) => sum + sample * sample, 0) / (to - from));
  const at = seconds => Math.floor(seconds * foul.sampleRate);
  assert.ok(rms(at(0.13), at(0.17)) > rms(at(0.1), at(0.13)), 'the second knock lands after a lull');
  audio.configure(false, 0.5);
  audio.feedback('foul');
  audio.potChime(2);
  audio.lossSting();
  assert.equal(impacts(audio).length, before + 4, 'a muted game stays silent');
});

test('pot chimes, callouts and the result stings are rendered ahead in idle time, never inside a frame', async () => {
  const idle = [];
  globalThis.requestIdleCallback = job => idle.push(job);
  try {
    const audio = new GameAudio();
    await audio.unlock();
    assert.equal(audio.chimeBuffers.size, 0, 'nothing is synthesised inside the unlocking gesture');
    assert.ok(idle.length >= 1, 'the work waits for an idle moment');
    for (let guard = 0; idle.length && guard < 100; guard++) idle.shift()();
    assert.equal(audio.chimeBuffers.size, 5, 'every chime step is ready');
    assert.ok(audio.lossBuffer && audio.fanfareBuffer, 'both result stings are ready');
    assert.ok(audio.uiBuffers.has('sting') && audio.uiBuffers.has('foul'), 'the callout sounds are ready');
    const prepared = audio.chimeBuffers.get(2);
    audio.configure(true, 0.5);
    audio.potChime(2);
    assert.equal(impacts(audio).at(-1).buffer, prepared, 'a pot replays the prepared buffer');
  } finally {
    globalThis.requestIdleCallback = idleLater;
  }
});

/** An engine with its recording loaded and every idle render done. */
async function warmEngine(style = 'classic') {
  const idle = [];
  globalThis.requestIdleCallback = job => idle.push(job);
  try {
    const audio = new GameAudio();
    audio.setStyle(style);
    await audio.unlock();
    await new Promise(resolve => setTimeout(resolve));
    for (let guard = 0; idle.length && guard < 200; guard++) idle.shift()();
    audio.configure(true, 0.8);
    return audio;
  } finally {
    globalThis.requestIdleCallback = idleLater;
  }
}
const rootMeanSquare = data => Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
const largest = data => data.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
/** The gain a single impact plays at, which is the first gain made for it. */
function impactGain(audio, kind, strength) {
  const before = audio.context.gainNodes.length;
  audio.queue(kind, strength);
  audio.flush();
  return audio.context.gainNodes[before].gain.value;
}

test('a soft touch keeps its level and a hard hit keeps growing up to a powered shot', async () => {
  const audio = await warmEngine();
  assert.ok(Math.abs(impactGain(audio, 'ball', 0.4) - (0.025 + 0.48 * 0.16 ** 0.82)) < 1e-9, 'a soft touch is as audible as ever');
  assert.ok(Math.abs(impactGain(audio, 'cue', 1) - (0.025 + 0.48 * 0.25 ** 0.82)) < 1e-9);
  for (const [kind, speeds] of [['ball', [0.4, 1.5, 2.5, 4, 5.5, 6.6, 9]], ['cue', [0.5, 2, 4, 5.5, 6.6, 9]], ['rail', [0.5, 2, 3, 4.5, 6, 7]], ['pocket', [0.6, 1.5, 3, 4.5, 6, 7]]]) {
    const gains = speeds.map(speed => impactGain(audio, kind, speed));
    for (let i = 1; i < gains.length; i++) assert.ok(gains[i] > gains[i - 1] + 0.02, `${kind} at ${speeds[i]} m/s is louder than at ${speeds[i - 1]}`);
    assert.ok(gains.at(-1) <= 1, `${kind} never plays above its own peak`);
  }
});

test('a rack opened above 4 m/s cracks brighter with a room tail, once per burst, from prepared buffers', async () => {
  const audio = await warmEngine();
  const play = strength => {
    audio.queue('ball', strength);
    audio.flush();
    return impacts(audio).at(-1).buffer;
  };
  const prepared = new Set(audio.hardClips.values());
  const plain = play(2);
  assert.ok(!prepared.has(plain), 'medium pace plays the recording as it is');
  const crack = play(6.3);
  assert.ok(prepared.has(crack), 'nothing is rendered in the frame of the break');
  assert.equal(crack.numberOfChannels, 2);
  assert.ok(plain.duration < 0.3 && crack.duration > 0.4 && crack.duration < 0.8, 'the crack rings on in the room, briefly');
  assert.ok(rootMeanSquare(crack.data.slice(Math.floor(crack.length * 0.35))) > 0.001, 'the tail is there');
  assert.ok(rootMeanSquare(crack.data.slice(Math.floor(crack.length * 0.8))) < rootMeanSquare(crack.data.slice(0, 400)) * 0.05, 'and dies away');
  assert.ok(largest(crack.data) <= 1);
  assert.ok(play(6).duration < 0.3, 'the next contact of the same burst brings no second tail');
  audio.context.currentTime += 1;
  assert.ok(play(4.5).duration > 0.4, 'a later hard hit cracks again');
});

test('both ball clips are real strikes: neither is empty and both start on their attack', async () => {
  const wav = await readFile(new URL('../public/audio/playing-pool.wav', import.meta.url));
  const samples = new Int16Array(wav.buffer.slice(wav.byteOffset + wav.indexOf('data') + 8, wav.byteOffset + wav.length - (wav.length - wav.indexOf('data') - 8) % 2));
  const rate = wav.readUInt32LE(24);
  const channels = wav.readUInt16LE(22);
  const [, cues, balls] = source.match(/cue: \[(.*)\],[\s\S]*?ball: \[(.*)\],\r?\n\s*\};/);
  const attacks = [...(cues + balls).matchAll(/slice\(([\d.]+)/g)].map(match => Number(match[1]));
  assert.equal(attacks.length, 3);
  for (const attack of attacks) {
    const loudest = (from, to) => largest(Array.from(samples.slice(Math.floor(from * rate) * channels, Math.floor(to * rate) * channels)));
    assert.ok(loudest(attack - 0.0005, attack + 0.004) > 0.7 * 32768, `the strike at ${attack} s is loud at once`);
    assert.ok(loudest(attack - 0.006, attack - 0.0015) < 0.12 * 32768, `nothing sounds just before ${attack} s`);
  }
});

test('hard pots carry more low weight than soft ones and still die away', async () => {
  const audio = await warmEngine();
  // Energy below about 150 Hz; three smoothing passes keep the knock and the clacks out of it.
  const low = data => {
    const smooth = [0, 0, 0];
    let energy = 0;
    for (const sample of data) {
      let value = sample;
      for (let pass = 0; pass < 3; pass++) value = smooth[pass] += (value - smooth[pass]) * 150 * 2 * Math.PI / 8000;
      energy += value * value;
    }
    return energy;
  };
  const weight = tier => [0, 1, 2, 3].reduce((sum, variant) => sum + low(audio.studio.get('pocket' + tier + variant).data), 0);
  assert.ok(weight(3) > weight(1) * 2, 'a slammed ball lands heavier');
  for (let variant = 0; variant < 4; variant++) {
    const { data, length } = audio.studio.get('pocket3' + variant);
    assert.ok(rootMeanSquare(data.slice(Math.floor(length * 0.7))) < rootMeanSquare(data.slice(0, Math.floor(length / 10))) * 0.25);
  }
});

test('the eight Showdown effects are short, clean, distinct and prepared before they are needed', async () => {
  const kinds = ['thunder', 'shockwave', 'magnet', 'charge', 'hurt', 'heal', 'ko', 'gold'];
  const audio = await warmEngine();
  assert.deepEqual([...audio.fxBuffers.keys()].sort(), [...kinds].sort());
  const played = kinds.map(kind => {
    audio.fx(kind);
    const { buffer } = impacts(audio).at(-1);
    assert.equal(buffer, audio.fxBuffers.get(kind), kind + ' replays its prepared buffer');
    assert.ok(buffer.duration >= 0.3 && buffer.duration <= 1.4, kind + ' is short enough for play');
    assert.ok(buffer.data.every(Number.isFinite) && largest(buffer.data) <= 0.91, kind + ' never clips');
    assert.ok(rootMeanSquare(buffer.data) > 0.08, kind + ' has body');
    assert.ok(Math.abs(buffer.data.reduce((sum, sample) => sum + sample, 0) / buffer.length) < 0.01, kind + ' is centred');
    assert.ok(largest(buffer.data.slice(-40)) < 0.05, kind + ' ends in silence, without a click');
    return buffer;
  });
  assert.equal(new Set(played).size, 8);
  const [thunder, , , , hurt, , ko] = played;
  assert.ok(ko.duration > thunder.duration && thunder.duration > hurt.duration, 'the finishing blow is the longest, a hit the shortest');
});

test('effects follow the sound switch and their strength', async () => {
  const audio = await warmEngine();
  audio.uiEnabled = false;
  const level = strength => {
    const before = audio.context.gainNodes.length;
    audio.fx('hurt', strength);
    return audio.context.gainNodes[before].gain.value;
  };
  const full = level(1);
  assert.ok(level(0.2) < level(0.6) && level(0.6) < full, 'a harder blow is louder');
  assert.equal(level(20), full, 'strength is capped');
  const before = impacts(audio).length;
  audio.fx('ko', Number.NaN);
  audio.configure(false, 0.8);
  audio.fx('ko');
  assert.equal(impacts(audio).length, before, 'a muted game stays silent');
});
