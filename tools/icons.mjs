// Generates clean geometric architectural house + cap-check icon PNGs (180, 192, 512).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      // Roof gable + house walls + horizontal ceiling bar
      const inRoof = ny >= 0.22 && ny <= 0.48 && Math.abs(nx - 0.5) <= (ny - 0.20) * 1.12;
      const inRoofCut = ny >= 0.30 && ny <= 0.48 && Math.abs(nx - 0.5) <= (ny - 0.28) * 1.05;
      const inBody = nx >= 0.28 && nx <= 0.72 && ny >= 0.46 && ny <= 0.76;
      const inBodyCut = nx >= 0.34 && nx <= 0.66 && ny >= 0.52 && ny <= 0.70;
      const inCapBar = nx >= 0.22 && nx <= 0.78 && ny >= 0.17 && ny <= 0.22;
      const inHouse = (inRoof && !inRoofCut) || (inBody && !inBodyCut) || inCapBar;
      const inDoorBar = nx >= 0.42 && nx <= 0.58 && ny >= 0.59 && ny <= 0.64;
      const ink = inHouse || inDoorBar;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x2f5444, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
