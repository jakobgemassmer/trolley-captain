/* QR-Code-Erzeugung (Byte-Modus, Fehlerkorrektur M, Version 1-10), ohne fremde Bibliothek */
function qrMatrix(text) {
  const data = Array.from(new TextEncoder().encode(text));
  const CAP = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];
  const BL = [
    [10, [[1, 16]]],
    [16, [[1, 28]]],
    [26, [[1, 44]]],
    [18, [[2, 32]]],
    [24, [[2, 43]]],
    [16, [[4, 27]]],
    [18, [[4, 31]]],
    [
      22,
      [
        [2, 38],
        [2, 39],
      ],
    ],
    [
      22,
      [
        [3, 36],
        [2, 37],
      ],
    ],
    [
      26,
      [
        [4, 43],
        [1, 44],
      ],
    ],
  ];
  const AL = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const v = CAP.findIndex(c => c >= data.length);
  if (v < 0) throw new Error("Text zu lang für den QR-Code");
  const ver = v + 1,
    N = 17 + 4 * ver,
    [ecn, groups] = BL[v],
    nd = groups.reduce((a, [c, d]) => a + c * d, 0);
  const bits = [],
    put = (x, l) => {
      for (let i = l - 1; i >= 0; i--) bits.push((x >> i) & 1);
    };
  put(4, 4);
  put(data.length, ver < 10 ? 8 : 16);
  data.forEach(b => put(b, 8));
  put(0, Math.min(4, nd * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let p = 0; cw.length < nd; p++) cw.push(p % 2 ? 17 : 236);
  const EX = [],
    LG = [];
  for (let i = 0, x = 1; i < 255; i++) {
    EX[i] = x;
    LG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  const mul = (a, b) => (a && b ? EX[(LG[a] + LG[b]) % 255] : 0);
  let g = [1];
  for (let i = 0; i < ecn; i++) {
    const h = [];
    g.forEach((c, j) => {
      h[j] = (h[j] || 0) ^ c;
      h[j + 1] = (h[j + 1] || 0) ^ mul(c, EX[i]);
    });
    g = h;
  }
  const rs = d => {
    const r = new Array(ecn).fill(0);
    d.forEach(b => {
      const f = b ^ r[0];
      r.shift();
      r.push(0);
      if (f)
        g.slice(1).forEach((c, i) => {
          r[i] ^= mul(c, f);
        });
    });
    return r;
  };
  const blocks = [];
  let pos = 0;
  groups.forEach(([c, d]) => {
    for (let i = 0; i < c; i++) {
      blocks.push(cw.slice(pos, pos + d));
      pos += d;
    }
  });
  const ecs = blocks.map(rs),
    out = [],
    maxd = Math.max(...blocks.map(b => b.length));
  for (let i = 0; i < maxd; i++)
    blocks.forEach(b => {
      if (i < b.length) out.push(b[i]);
    });
  for (let i = 0; i < ecn; i++) ecs.forEach(e => out.push(e[i]));
  const fin = [];
  out.forEach(b => {
    for (let i = 7; i >= 0; i--) fin.push((b >> i) & 1);
  });
  const M = Array.from({ length: N }, () => new Array(N).fill(0)),
    F = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (r, c, x) => {
    if (r >= 0 && r < N && c >= 0 && c < N) {
      M[r][c] = x;
      F[r][c] = true;
    }
  };
  const finder = (r, c) => {
    for (let i = -1; i <= 7; i++)
      for (let j = -1; j <= 7; j++)
        set(
          r + i,
          c + j,
          i >= 0 &&
            i <= 6 &&
            j >= 0 &&
            j <= 6 &&
            (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4))
            ? 1
            : 0,
        );
  };
  finder(0, 0);
  finder(0, N - 7);
  finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) {
    set(6, i, i % 2 ? 0 : 1);
    set(i, 6, i % 2 ? 0 : 1);
  }
  const ap = AL[v],
    la = ap[ap.length - 1];
  ap.forEach(r =>
    ap.forEach(c => {
      if ((r === 6 && c === 6) || (r === 6 && c === la) || (r === la && c === 6)) return;
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1 ? 1 : 0);
    }),
  );
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      set(8, i, 0);
      set(i, 8, 0);
    }
  }
  for (let i = 0; i < 8; i++) {
    set(8, N - 1 - i, 0);
    set(N - 1 - i, 8, 0);
  }
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    const vb = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const x = (vb >> i) & 1,
        a = N - 11 + (i % 3),
        b = Math.floor(i / 3);
      set(b, a, x);
      set(a, b, x);
    }
  }
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j,
          y = ((right + 1) & 2) === 0 ? N - 1 - vert : vert;
        if (!F[y][x]) {
          M[y][x] = fin[k] || 0;
          k++;
        }
      }
  }
  const MK = [
    (r, c) => (r + c) % 2 === 0,
    r => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];
  const build = m => {
    const A = M.map((row, r) => row.map((x, c) => (F[r][c] ? x : MK[m](r, c) ? x ^ 1 : x)));
    const d = m;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    const fb = ((d << 10) | rem) ^ 0x5412,
      bt = i => (fb >> i) & 1;
    for (let i = 0; i <= 5; i++) A[i][8] = bt(i);
    A[7][8] = bt(6);
    A[8][8] = bt(7);
    A[8][7] = bt(8);
    for (let i = 9; i < 15; i++) A[8][14 - i] = bt(i);
    for (let i = 0; i < 8; i++) A[8][N - 1 - i] = bt(i);
    for (let i = 8; i < 15; i++) A[N - 15 + i][8] = bt(i);
    A[N - 8][8] = 1;
    return A;
  };
  const pen = A => {
    let p = 0;
    const R = A.map(r => r.join("")),
      C = A[0].map((_, c) => A.map(r => r[c]).join(""));
    [R, C].forEach(liste =>
      liste.forEach(s => {
        (s.match(/0{5,}|1{5,}/g) || []).forEach(x => (p += x.length - 2));
        (s.match(/(?=10111010000|00001011101)/g) || []).forEach(() => (p += 40));
      }),
    );
    for (let r = 0; r < N - 1; r++)
      for (let c = 0; c < N - 1; c++) {
        const a = A[r][c];
        if (a === A[r][c + 1] && a === A[r + 1][c] && a === A[r + 1][c + 1]) p += 3;
      }
    const dk = A.flat().filter(x => x).length,
      t = N * N;
    return p + (Math.ceil(Math.abs(dk * 20 - t * 10) / t) - 1) * 10;
  };
  let best = null,
    bp = 1e9;
  for (let m = 0; m < 8; m++) {
    const A = build(m),
      p = pen(A);
    if (p < bp) {
      bp = p;
      best = A;
    }
  }
  return best;
}
function qrSvg(text) {
  const g = qrMatrix(text),
    N = g.length,
    q = 4;
  let d = "";
  g.forEach((row, r) => {
    let c = 0;
    while (c < N) {
      if (row[c]) {
        let e = c;
        while (e < N && row[e]) e++;
        d += `M${c + q} ${r + q}h${e - c}v1h-${e - c}z`;
        c = e;
      } else c++;
    }
  });
  return `<svg class="qr" viewBox="0 0 ${N + 2 * q} ${N + 2 * q}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
