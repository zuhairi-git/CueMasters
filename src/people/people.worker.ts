// Draws people off the main thread, one errand at a time (client.ts), and makes them small enough to keep.
import { has, portrait } from './cast';
import type { Errand, Packed, PackedPerson, Picture, Reply } from './contract';

const desk = self as unknown as {
  onmessage: ((event: { data: Errand }) => void) | null;
  postMessage(reply: Reply, transfer?: Transferable[]): void;
};

function pack({ width, height, data }: Picture): Packed {
  const own = data.byteLength === data.buffer.byteLength ? data : data.slice();
  return { width, height, bytes: own.buffer as ArrayBuffer };
}

async function encode({ width, height, data }: Picture): Promise<Packed> {
  const canvas = new OffscreenCanvas(width, height), context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  image.data.set(data);
  context.putImageData(image, 0, 0);
  // A browser that cannot write WebP answers with a PNG.
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: .92 });
  return { width, height, type: blob.type, bytes: await blob.arrayBuffer() };
}

desk.onmessage = async ({ data: { id, key, use, width, preset } }) => {
  try {
    if (!has(key)) throw new Error('No sculpture of ' + key);
    const { body, face, blink, region } = portrait(key, width, preset, { use });
    let kept: PackedPerson | undefined;
    try { kept = { body: await encode(body), face: await encode(face), blink: await encode(blink), region }; } catch {}
    const drawn = { body: pack(body), face: pack(face), blink: pack(blink), region };
    desk.postMessage({ id, drawn, kept }, [drawn, ...kept ? [kept] : []].flatMap(person => [person.body.bytes, person.face.bytes, person.blink.bytes]));
  } catch (error) {
    console.warn('CueMasters could not draw ' + key + '.', error);
    desk.postMessage({ id, failed: error instanceof RangeError ? 'memory' : 'art' });
  }
};
desk.postMessage({ ready: true });
