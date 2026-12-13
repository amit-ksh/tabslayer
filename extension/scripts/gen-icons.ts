// Pixel-art toolbar icons: a 16x16 "tab monster" (a browser tab with angry eyes and fangs),
// scaled by whole numbers so pixels stay crisp. Writes public/icon/{16,32,48,96,128}.png.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

// Left half of each row; the right half is the mirror image.
const HALF = [
  '........',
  '...kkkkk',
  '..kllmmm',
  '.klmmmmm',
  '.kmmmmmm',
  'kmkkmmmm',
  'kmmmkkkm',
  'kmmkeekm',
  'kmmkeekm',
  'kmmmkkmm',
  'kmkkkkkk',
  'kmkakkak',
  'kmmkakkk',
  'kdmmkmmm',
  'kddddddd',
  'kkkkkkkk',
];
const COLORS: Record<string, [number, number, number, number]> = {
  k: [7, 4, 12, 255],
  m: [196, 49, 75, 255],
  d: [122, 29, 48, 255],
  l: [255, 107, 129, 255],
  e: [245, 230, 99, 255],
  a: [239, 233, 214, 255],
  '.': [0, 0, 0, 0],
};
const grid = HALF.map((h) => h + [...h].reverse().join(''));

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size: number): Buffer {
  const scale = size / 16;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const ch = grid[Math.floor(y / scale)]![Math.floor(x / scale)]!;
      const [r, g, b, a] = COLORS[ch]!;
      raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const size of [16, 32, 48, 96, 128]) {
  writeFileSync(new URL(`../public/icon/${size}.png`, import.meta.url), png(size));
}
// A big preview for docs and the store listing.
writeFileSync(new URL('../public/icon/512.png', import.meta.url), png(512));
console.log('icons written');
