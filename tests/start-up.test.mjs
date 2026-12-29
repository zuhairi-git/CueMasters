// What a player does not look at is not painted: the 3D view waits until it is opened, the Showdown poster until the
// lobby is on screen.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL('../src/' + path, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));
const [main, home] = await Promise.all(['main.ts', 'home.ts'].map(read));
const part = name => main.match(new RegExp('\\nfunction ' + name + '\\([\\s\\S]*?\\n\\}'))?.[0] ?? assert.fail('missing ' + name);

test('a match seen from above paints nothing for the 3D view', () => {
  const dress = part('dressScene'), rest = main.replace(dress, '').replace(/^import [\s\S]*?;$/gm, '');
  for (const paint of ['tableReflections', 'furnishRoom', 'paintWood', 'paintLeather', 'paintBrushed', 'paintWeave', 'paintContact', 'tile', 'mirror', 'ballMarkings']) {
    assert.match(dress, new RegExp('\\b' + paint + '\\('), paint);
    assert.doesNotMatch(rest.replace(/function ballMarkings\(/, ''), new RegExp('\\b' + paint + '\\('), paint + ' is painted at the start');
  }
  // Another game's pockets need another cloth, but only once there is one.
  assert.match(part('buildTableGeometry'), /if \(reflections\) \{\n  cloth\.diffuseTexture\?\.dispose\(\);\n  cloth\.diffuseTexture = weave\(\);/);
  assert.equal(rest.match(/\bdressScene\(\)/g).length, 1);
  assert.match(part('sceneDressed'), /if \(reflections\) return true;[\s\S]*holdLoader\(\)[\s\S]*try \{ dressScene\(\); \}\n  finally \{/);
  // The frame that would draw the 3D table is the one that asks for it, and waits.
  assert.equal(rest.match(/\bsceneDressed\(\)/g).length, 2);
  assert.match(main, /if \(!uses2dTable\(\) && graphics\) graphics = sceneDressed\(\);\n[^\n]*\n  else if \(dressing && !reflections\) \{ dressing = 0; uncoverScene\(\); \}\n  if \(!uses2dTable\(\) && graphics\) \{/);
  // Behind the loading screen neither a timed challenge nor the computer's turn runs on.
  assert.match(main, /if \(challengeClockRunning [^\n]*!tableCovered [^\n]*challengeTime \+= dt;/);
  assert.match(main, /matchIntro\.hidden && !tableCovered\);\n  if \(autopilot && !cpuTurn\)/);
});

test('a graphics level picked during a match is worn at once, relief included', () => {
  assert.match(part('pickGraphics'), /graphicsLevel = resolveGraphics\(quality\.value\);[\s\S]*applyGraphicsPreset\(\);/);
  assert.match(main, /quality\.addEventListener\('change', pickGraphics\);/);
  assert.match(part('applyGraphicsPreset'), /showRelief\(\);/);
  assert.match(part('showRelief'), /graphicsLevel !== 'Low';\n  if \(shown\) addRelief\?\.\(\);/);
  assert.match(part('dressScene'), /addRelief = \(\) => \{\n      addRelief = undefined;[\s\S]*room\.refine\([\s\S]*\n  showRelief\(\);/);
});

test('the Showdown poster is drawn after the lobby, when it is about to be seen', () => {
  assert.equal(home.match(/showdownKeyArt\(/g).length, 1);
  assert.match(home, /const drawKeyArt = \(\) => \{\n\s+keyArt\.innerHTML = showdownKeyArt\(experience, 'hero'\);/);
  assert.equal(home.match(/drawKeyArt\b/g).length, 3);
  assert.equal(home.match(/setTimeout\(drawKeyArt\)/g).length, 2, 'never in the task that opens the lobby');
  assert.match(home, /entry\.isIntersecting\)\) return;\n\s+sight\.disconnect\(\);/);
});
