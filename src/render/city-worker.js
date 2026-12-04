import { makeChunk } from './city-chunk.js';

self.onmessage = (event) => {
  const start = event.data,
    chunk = makeChunk(start);
  const buffers = [chunk.lights.buffer];
  for (const layer of Object.values(chunk.layers))
    for (const attr of Object.values(layer)) buffers.push(attr.buffer);
  self.postMessage({ start, chunk }, buffers);
};
