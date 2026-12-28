// QR versión 11-L en modo byte. Los enlaces ASCII admitidos caben en 321 bytes.
// Cuatro bloques de 81 bytes con 20 símbolos de corrección Reed-Solomon cada uno.
function multiply(a, b) {
  let result = 0;
  while (b) {
    if (b & 1) result ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
    b >>= 1;
  }
  return result;
}

function encode(url) {
  const bytes = new TextEncoder().encode(url);
  if (bytes.length > 321) throw new RangeError("Enlace demasiado largo");
  const data = [64, bytes.length >> 4, (bytes.length & 15) << 4];
  for (const byte of bytes) {
    data[data.length - 1] |= byte >> 4;
    data.push((byte & 15) << 4);
  }
  for (let i = 0; data.length < 324; i++) data.push(i % 2 ? 17 : 236);

  let generator = [1];
  for (let i = 0, root = 1; i < 20; i++, root = multiply(root, 2)) {
    generator = [...generator, 0].map((v, j) => v ^ multiply(generator[j - 1] ?? 0, root));
  }
  const interleaved = [];
  for (let block = 0; block < 4; block++) {
    const chunk = data.slice(block * 81, block * 81 + 81);
    const parity = Array(20).fill(0);
    for (const value of chunk) {
      const lead = parity.shift() ^ value;
      parity.push(0);
      for (let i = 0; i < 20; i++) parity[i] ^= multiply(lead, generator[i + 1]);
    }
    [...chunk, ...parity].forEach((value, i) => { interleaved[4 * i + block] = value; });
  }
  return interleaved;
}

export function rdvUrbAccessQr(url) {
  const data = encode(url);
  const grid = Array.from({ length: 61 }, () => Array(61).fill(null));
  function target(x, y, radius) {
    for (let i = -radius; i <= radius; i++) {
      for (let j = -radius; j <= radius; j++) {
        const d = Math.max(Math.abs(i), Math.abs(j));
        if (grid[y + i]?.[x + j] === null) grid[y + i][x + j] = radius === 4 ? d !== 4 && d !== 2 : d !== 1;
      }
    }
  }
  target(3, 3, 4);
  target(57, 3, 4);
  target(3, 57, 4);
  for (const x of [6, 30, 54]) {
    for (const y of [6, 30, 54]) if (grid[y][x] === null) target(x, y, 2);
  }
  for (let i = 8; i < 53; i++) grid[6][i] = grid[i][6] = grid[6][i] ?? (i % 2 === 0);
  // Información de versión 11 y formato L con máscara 0.
  for (let i = 0; i < 18; i++) {
    const a = Math.floor(i / 3), b = 50 + i % 3;
    grid[a][b] = grid[b][a] = Boolean((0x0bbf6 >> i) & 1);
  }
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((0x77c4 >> i) & 1);
    grid[i < 6 ? i : i < 8 ? i + 1 : i + 46][8] = bit;
    grid[8][i < 8 ? 60 - i : i === 8 ? 7 : 14 - i] = bit;
  }
  grid[53][8] = true;
  let index = 0, up = true;
  for (let right = 60; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < 61; row++) {
      const y = up ? 60 - row : row;
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== null) continue;
        const bit = (data[index >> 3] >> (7 - index % 8)) & 1;
        grid[y][x] = Boolean(bit) !== ((x + y) % 2 === 0);
        index++;
      }
    }
    up = !up;
  }
  return grid;
}
