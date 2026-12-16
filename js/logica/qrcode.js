// QR code (ISO/IEC 18004) para o Pix copia e cola: modo byte, correção M, versão escolhida pelo tamanho.
// Feito aqui, sem biblioteca nem serviço de fora (o QR não sai do aparelho). Segue o algoritmo de referência
// do Project Nayuki (MIT). matrizQR devolve linhas de booleanos (true = módulo escuro); svgQR desenha.

const ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
const BLOCOS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
const FORMATO_M = 0;

function modulosBrutos(ver) {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) { const n = Math.floor(ver / 7) + 2; r -= (25 * n - 10) * n - 55; if (ver >= 7) r -= 36; }
  return r;
}
const palavrasDeDados = ver => Math.floor(modulosBrutos(ver) / 8) - ECC_M[ver] * BLOCOS_M[ver];

function mul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function divisor(grau) {
  const r = new Array(grau - 1).fill(0).concat([1]);
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    raiz = mul(raiz, 0x02);
  }
  return r;
}
function resto(dados, div) {
  const r = div.map(() => 0);
  for (const b of dados) {
    const f = b ^ r.shift(); r.push(0);
    div.forEach((c, i) => { r[i] ^= mul(c, f); });
  }
  return r;
}

function posicoesAlinhamento(ver, tam) {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2, passo = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = tam - 7; r.length < n; p -= passo) r.splice(1, 0, p);
  return r;
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
];

// Pontuação de penalidade (N1 sequências, N2 blocos 2x2, N3 padrão parecido com localizador, N4 equilíbrio).
function penalidade(m) {
  const t = m.length; let p = 0, escuros = 0;
  const linha = get => {
    let corAnt = null, run = 0;
    const bits = [];
    for (let i = 0; i < t; i++) {
      const c = get(i); bits.push(c);
      if (c === corAnt) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { corAnt = c; run = 1; }
    }
    const s = bits.map(b => (b ? 1 : 0)).join("");
    for (const padrao of ["10111010000", "00001011101"]) { let i = s.indexOf(padrao); while (i >= 0) { p += 40; i = s.indexOf(padrao, i + 1); } }
  };
  for (let y = 0; y < t; y++) linha(x => m[y][x]);
  for (let x = 0; x < t; x++) linha(y => m[y][x]);
  for (let y = 0; y < t - 1; y++) for (let x = 0; x < t - 1; x++) {
    const c = m[y][x];
    if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
  }
  for (const l of m) for (const c of l) if (c) escuros++;
  const total = t * t;
  p += (Math.ceil(Math.abs(escuros * 20 - total * 10) / total) - 1) * 10;
  return p;
}

export function matrizQR(texto, { mascara = null } = {}) {
  const bytes = [...new TextEncoder().encode(String(texto))];
  let ver = 1;
  for (; ver <= 40; ver++) {
    const usados = 4 + (ver < 10 ? 8 : 16) + bytes.length * 8;
    if (usados <= palavrasDeDados(ver) * 8) break;
  }
  if (ver > 40) throw new Error("Texto grande demais para o QR code.");
  const cap = palavrasDeDados(ver) * 8, bits = [];
  const por = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  por(4, 4); por(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => por(b, 8));
  por(0, Math.min(4, cap - bits.length));
  por(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) por(pad, 8);
  const dados = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // Correção de erros e intercalação dos blocos.
  const nBlocos = BLOCOS_M[ver], eccLen = ECC_M[ver], brutas = Math.floor(modulosBrutos(ver) / 8);
  const curtos = nBlocos - (brutas % nBlocos), tamCurto = Math.floor(brutas / nBlocos), div = divisor(eccLen), blocos = [];
  for (let i = 0, k = 0; i < nBlocos; i++) {
    const d = dados.slice(k, k + tamCurto - eccLen + (i < curtos ? 0 : 1)); k += d.length;
    const ecc = resto(d, div);
    if (i < curtos) d.push(0);
    blocos.push(d.concat(ecc));
  }
  const final = [];
  for (let i = 0; i < blocos[0].length; i++) blocos.forEach((b, j) => { if (i !== tamCurto - eccLen || j >= curtos) final.push(b[i]); });

  const tam = ver * 4 + 17;
  const m = Array.from({ length: tam }, () => new Array(tam).fill(false));
  const fn = Array.from({ length: tam }, () => new Array(tam).fill(false));
  const fixo = (x, y, v) => { m[y][x] = v; fn[y][x] = true; };
  for (let i = 0; i < tam; i++) { fixo(6, i, i % 2 === 0); fixo(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [tam - 4, 3], [3, tam - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < tam && y >= 0 && y < tam) fixo(x, y, dist !== 2 && dist !== 4);
    }
  }
  const al = posicoesAlinhamento(ver, tam), n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fixo(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formato = masc => {
    const d = (FORMATO_M << 3) | masc;
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) fixo(8, i, bit(i));
    fixo(8, 7, bit(6)); fixo(8, 8, bit(7)); fixo(7, 8, bit(8));
    for (let i = 9; i < 15; i++) fixo(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) fixo(tam - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) fixo(8, tam - 15 + i, bit(i));
    fixo(8, tam - 8, true);
  };
  formato(0);
  if (ver >= 7) {
    let r = ver;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const v = ((b >>> i) & 1) !== 0, a = tam - 11 + (i % 3), c = Math.floor(i / 3); fixo(a, c, v); fixo(c, a, v); }
  }
  let i = 0;
  for (let dir = tam - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let v = 0; v < tam; v++) for (let j = 0; j < 2; j++) {
      const x = dir - j, subindo = ((dir + 1) & 2) === 0, y = subindo ? tam - 1 - v : v;
      if (!fn[y][x] && i < final.length * 8) { m[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
    }
  }
  const aplicar = k => { for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) if (!fn[y][x] && MASCARAS[k](x, y)) m[y][x] = !m[y][x]; };
  let melhor = mascara;
  if (melhor === null) {
    let menor = Infinity;
    for (let k = 0; k < 8; k++) {
      aplicar(k); formato(k);
      const p = penalidade(m);
      if (p < menor) { menor = p; melhor = k; }
      aplicar(k);
    }
  }
  aplicar(melhor); formato(melhor);
  return m;
}

// SVG com a margem de 4 módulos que os leitores pedem; escala pelo tamanho do contêiner.
export function svgQR(texto, rotulo = "QR code do Pix") {
  const m = matrizQR(texto), t = m.length, q = 4, lado = t + q * 2;
  let d = "";
  m.forEach((l, y) => l.forEach((c, x) => { if (c) d += `M${x + q} ${y + q}h1v1h-1z`; }));
  return `<svg class="qr" viewBox="0 0 ${lado} ${lado}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${d}" fill="#151517"/></svg>`;
}
