function F(x: number, y: number, z: number) { return (x & y) | (~x & z); }
function G(x: number, y: number, z: number) { return (x & z) | (y & ~z); }
function H(x: number, y: number, z: number) { return x ^ y ^ z; }
function I(x: number, y: number, z: number) { return y ^ (x | ~z); }
function rotl(x: number, n: number) { return (x << n) | (x >>> (32 - n)); }
function add(a: number, b: number) { return (a + b) >>> 0; }

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export function hexMD5(text: string) {
  const raw = Uint8Array.from(text, ch => ch.charCodeAt(0) & 0xff);
  const bitLen = raw.length * 8;
  const paddedLen = (((raw.length + 8) >> 6) + 1) << 6;
  const bytes = new Uint8Array(paddedLen);
  bytes.set(raw);
  bytes[raw.length] = 0x80;
  const view = new DataView(bytes.buffer);
  view.setUint32(paddedLen - 8, bitLen, true);
  view.setUint32(paddedLen - 4, 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let i = 0; i < paddedLen; i += 64) {
    const m = new Uint32Array(16);
    for (let j = 0; j < 16; j++) m[j] = view.getUint32(i + j * 4, true);
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let j = 0; j < 64; j++) {
      let f = 0;
      let g = 0;
      if (j < 16) { f = F(b, c, d); g = j; }
      else if (j < 32) { f = G(b, c, d); g = (5 * j + 1) % 16; }
      else if (j < 48) { f = H(b, c, d); g = (3 * j + 5) % 16; }
      else { f = I(b, c, d); g = (7 * j) % 16; }
      const temp = d;
      d = c;
      c = b;
      b = add(b, rotl(add(add(a, f), add(K[j], m[g])), S[j]));
      a = temp;
    }
    a0 = add(a0, a);
    b0 = add(b0, b);
    c0 = add(c0, c);
    d0 = add(d0, d);
  }

  const out = new DataView(new ArrayBuffer(16));
  out.setUint32(0, a0, true);
  out.setUint32(4, b0, true);
  out.setUint32(8, c0, true);
  out.setUint32(12, d0, true);
  return Array.from(new Uint8Array(out.buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}
