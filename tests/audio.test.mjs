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
    delete globalThis.requestIdleCallback;
  }
});
