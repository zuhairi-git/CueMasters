import assert from 'node:assert/strict';

/** A canvas that draws nothing, remembers every call, and refuses numbers that are not numbers. */
export function fakeCanvas(width = 1, height = 1, log = []) {
  const state = { fillStyle: '#000000', strokeStyle: '#000000' };
  const gradient = kind => ({ kind, addColorStop(offset, color) {
    assert.ok(offset >= 0 && offset <= 1, kind + ' stop at ' + offset);
    assert.match(color, /^#([0-9a-f]{6}|[0-9a-f]{8})$/i, kind + ' colour');
  } });
  const context = new Proxy(state, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key !== 'string') return undefined;
      return (...args) => {
        for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value), key + ' was given ' + value);
        log.push([key, ...args, state.fillStyle, state.strokeStyle]);
        if (/Gradient$/.test(key)) return gradient(key);
        if (key === 'createImageData') return { data: new Uint8ClampedArray(args[0] * args[1] * 4) };
        if (key === 'getImageData') return { data: new Uint8ClampedArray(args[2] * args[3] * 4) };
        if (key === 'createPattern') return {};
      };
    },
    set(target, key, value) {
      if (key === 'fillStyle' || key === 'strokeStyle') {
        if (typeof value === 'string') assert.match(value, /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i, String(key));
        else assert.ok(value, String(key));
      }
      if (typeof value === 'number') assert.ok(Number.isFinite(value), String(key));
      target[key] = value;
      return true;
    },
  });
  return { width, height, log, context, getContext: () => context };
}
