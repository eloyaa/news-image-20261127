// News poster for Friday 27 November 2026 — make.fun news-image-20261127.
// Draws a 1024x1024 PNG from code (5x7 bitmap font + hand-written PNG encoder,
// node:zlib only, no network, fully deterministic) and writes /output/entry.png.
// Stories verified live on 27 Nov 2026 before drawing:
//   1. Kuwait — Iranian drone strike kills two Italian workers; Iran denies role.
//   2. Gaza — Hamas weighs response after Israel kills 10 in Gaza.
//   3. Musk — two SpaceX shares for every US child, an $18bn pledge.
//   4. Chess — Gukesh draws Game 3 in a 60-move marathon; match level 1.5-1.5.
//   5. UK — net migration falls to 77,000, lowest since 1997.
//   6. Trump — seeks probe into "fake" GDP figures after growth revised to 4.3%.
// Dropped from the brief: the Macy's parade postponement — it was announced on
// 25 Nov, not a 27 Nov story. Replaced with the Musk SpaceX-shares story.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import * as crypto from "node:crypto";

const W = 1024;
const H = 1024;
const fb = new Uint8Array(W * H * 3);

function hex(h: string): [number, number, number] {
  return [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
}
const INK = {
  bg: hex("#0f1c2e"),
  panel: hex("#182a45"),
  panel2: hex("#1b3050"),
  border: hex("#2a4368"),
  white: hex("#f4f7fb"),
  muted: hex("#8fa8c8"),
  red: hex("#d33a2c"),
  redSoft: hex("#ff6b5e"),
  gold: hex("#f2c94c"),
  orange: hex("#f5a524"),
  blue: hex("#4aa8ff"),
  green: hex("#3fb68b"),
  purple: hex("#9b7ede"),
  sky: hex("#0b1526"),
  ground: hex("#1d2f4a"),
  smoke: hex("#7d8aa0"),
  flame: hex("#ffb02e"),
  flame2: hex("#ff7a1a"),
};

function px(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0];
  fb[i + 1] = c[1];
  fb[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) px(i, j, c);
}
function hline(x0: number, x1: number, y: number, c: [number, number, number], t = 1): void {
  for (let t0 = 0; t0 < t; t0++) for (let x = x0; x <= x1; x++) px(x, y + t0, c);
}
function vline(x: number, y0: number, y1: number, c: [number, number, number], t = 1): void {
  for (let t0 = 0; t0 < t; t0++) for (let y = y0; y <= y1; y++) px(x + t0, y, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: [number, number, number]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function circle(cx: number, cy: number, r: number, c: [number, number, number]): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, c: [number, number, number], t = 2): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      px(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: [number, number, number]): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) px(x, y, c);
    }
  }
}
// Deterministic pseudo-random (fixed seed) for stars.
let seed = 1234567;
function rnd(): number {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---- 5x7 bitmap font (uppercase, digits, punctuation) ----
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "'": ["..#..", "..#..", "..#..", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": ["##...", "..#..", "...#.", "...#.", "...#.", "..#..", "##..."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "&": [".##..", "#..#.", "#..#.", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "*": [".....", ".#.#.", "..#..", "#####", "..#..", ".#.#.", "....."],
  _: [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: [number, number, number]): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "#") {
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) px(cx + col * scale + dx, y + r * scale + dy, c);
        }
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(y: number, s: string, scale: number, c: [number, number, number]): void {
  drawText(Math.round((W - textWidth(s, scale)) / 2), y, s, scale, c);
}
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, scale) <= maxW) {
      cur = t;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawLines(x: number, y: number, lines: string[], scale: number, c: [number, number, number], lh: number): void {
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, scale, c));
}

// ---- PNG encoding (deterministic: no timestamps, fixed deflate level) ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---- poster drawing ----
function panel(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, INK.panel);
  hline(x, x + w - 1, y, INK.border, 2);
  hline(x, x + w - 1, y + h - 2, INK.border, 2);
  vline(x, y, y + h - 1, INK.border, 2);
  vline(x + w - 2, y, y + h - 1, INK.border, 2);
}
function kicker(x: number, y: number, s: string, c: [number, number, number]): void {
  drawText(x, y, s, 2, c);
}

function drawLeadScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, INK.sky);
  seed = 987654;
  for (let i = 0; i < 46; i++) {
    px(x + Math.floor(rnd() * w), y + Math.floor(rnd() * (h - 70)), INK.muted);
  }
  // ground + skyline
  rect(x, y + h - 42, w, 42, INK.ground);
  const bw = [46, 30, 58, 26, 40, 52, 34];
  let bx = x + 8;
  for (const b of bw) {
    const bh = 26 + Math.floor(rnd() * 34);
    rect(bx, y + h - 42 - bh, b, bh, hex("#0a1220"));
    bx += b + 6;
  }
  // radar tower
  vline(x + 300, y + h - 42 - 74, y + h - 42, INK.muted, 3);
  tri(x + 288, y + h - 42 - 74, x + 312, y + h - 42 - 74, x + 300, y + h - 42 - 58, INK.muted);
  // explosion burst (right-center)
  const ex = x + 250;
  const ey = y + 118;
  for (let a = 0; a < 12; a++) {
    const ang = (a * Math.PI) / 6;
    tri(
      ex, ey,
      Math.round(ex + 52 * Math.cos(ang - 0.16)), Math.round(ey + 52 * Math.sin(ang - 0.16)),
      Math.round(ex + 52 * Math.cos(ang + 0.16)), Math.round(ey + 52 * Math.sin(ang + 0.16)),
      a % 2 === 0 ? INK.flame2 : INK.flame,
    );
  }
  circle(ex, ey, 30, INK.flame);
  circle(ex, ey, 18, hex("#ffd76a"));
  circle(ex, ey, 9, hex("#fff3c4"));
  // smoke puffs
  circle(ex - 34, ey - 44, 12, INK.smoke);
  circle(ex - 12, ey - 58, 15, INK.smoke);
  circle(ex + 14, ey - 50, 11, INK.smoke);
  // drone (upper left)
  const dx = x + 66;
  const dy = y + 62;
  rect(dx - 34, dy - 7, 68, 14, hex("#c8d4e4"));
  rect(dx - 10, dy - 12, 20, 24, hex("#c8d4e4"));
  hline(dx - 52, dx + 52, dy - 16, hex("#c8d4e4"), 2);
  circle(dx - 52, dy - 16, 7, INK.muted);
  circle(dx + 52, dy - 16, 7, INK.muted);
  circle(dx, dy, 4, INK.redSoft);
  // searchlight beam
  line(dx, dy + 12, dx + 40, y + h - 42, hex("#e8eef7"));
}

function drawRocket(x: number, y: number, s: number): void {
  // small rocket, s = scale unit (px)
  rect(x, y, 3 * s, 6 * s, INK.white);
  tri(x, y, x + 3 * s, y, x + 1.5 * s, y - 2 * s, INK.redSoft);
  tri(x - s, y + 4 * s, x, y + 4 * s, x - s, y + 6 * s, INK.redSoft);
  tri(x + 3 * s, y + 4 * s, x + 4 * s, y + 4 * s, x + 4 * s, y + 6 * s, INK.redSoft);
  tri(x + s, y + 6 * s, x + 2 * s, y + 6 * s, x + 1.5 * s, y + 9 * s, INK.flame);
  circle(x + 1.5 * s, y + 2 * s, Math.max(2, Math.round(0.5 * s)), INK.blue);
  seed = 4242;
  for (let i = 0; i < 10; i++) px(x + Math.floor(rnd() * 6 * s) - s, y + Math.floor(rnd() * 10 * s) - 2 * s, INK.gold);
}

function drawChessboard(x: number, y: number, cell: number): void {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 0) rect(x + c * cell, y + r * cell, cell, cell, hex("#e8dcc0"));
      else rect(x + c * cell, y + r * cell, cell, cell, hex("#3a3f4a"));
    }
  }
  // white rook on a1, black king on e8 (simple piece glyphs)
  const wk = (col: number, row: number, colr: [number, number, number]) => {
    const px0 = x + col * cell;
    const py0 = y + row * cell;
    rect(px0 + 2, py0 + 2, cell - 4, cell - 4, colr);
    rect(px0 + 2, py0 + 2, cell - 4, 3, colr);
  };
  wk(0, 7, INK.white);
  wk(4, 0, hex("#14181f"));
  circle(x + 4 * cell + cell / 2, y + cell / 2, cell / 3, hex("#14181f"));
  circle(x + 2 * cell + cell / 2, y + 5 * cell + cell / 2, cell / 3, INK.white);
}

function drawDownChart(x: number, y: number, w: number, h: number): void {
  const pts: [number, number][] = [
    [x, y + 8],
    [x + w * 0.3, y + h * 0.3],
    [x + w * 0.55, y + h * 0.45],
    [x + w * 0.8, y + h * 0.75],
    [x + w, y + h - 4],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], INK.redSoft);
    line(pts[i][0], pts[i][1] + 1, pts[i + 1][0], pts[i + 1][1] + 1, INK.redSoft);
  }
  tri(x + w - 12, y + h - 4, x + w, y + h - 16, x + w, y + h + 2, INK.redSoft);
  hline(x, x + w, y + h + 8, INK.muted, 2);
  vline(x, y, y + h + 8, INK.muted, 2);
}

function drawBars(x: number, y: number, w: number, h: number): void {
  const bars = [0.35, 0.55, 0.45, 0.75, 1.0];
  const bw = Math.floor(w / (bars.length * 2));
  bars.forEach((f, i) => {
    const bx = x + i * 2 * bw + Math.floor(bw / 2);
    const bh = Math.floor(h * f);
    rect(bx, y + h - bh, bw, bh, i === bars.length - 1 ? INK.gold : INK.blue);
  });
  hline(x, x + w, y + h + 2, INK.muted, 2);
}

function drawPoster(): void {
  rect(0, 0, W, H, INK.bg);
  // top accent bar
  rect(0, 0, W, 10, INK.red);
  // masthead
  drawTextCentered(30, "WORLD NEWS IN ONE IMAGE", 3, INK.muted);
  drawTextCentered(66, "FRIDAY 27 NOVEMBER 2026", 6, INK.white);
  hline(80, 944, 122, INK.gold, 3);

  // ---- lead story: Kuwait ----
  const lx = 24;
  const ly = 156;
  const lw = 976;
  const lh = 300;
  panel(lx, ly, lw, lh, INK.panel);
  drawLeadScene(lx + 20, ly + 20, 340, lh - 40);
  const tx = lx + 380;
  kicker(tx, ly + 22, "LEAD STORY - MIDDLE EAST", INK.redSoft);
  drawLines(tx, ly + 52, ["DRONE STRIKE IN", "KUWAIT KILLS TWO", "ITALIAN WORKERS"], 4, INK.white, 34);
  drawLines(
    tx,
    ly + 168,
    wrap(
      "Iranian drones hit a military site in Kuwait. Kuwait and Italy blame Iran; Tehran denies any role. Two more people were wounded in the blast.",
      2,
      lw - 400,
    ),
    2,
    INK.muted,
    19,
  );
  drawText(tx, ly + 258, "2 KILLED, 2 WOUNDED", 2, INK.gold);

  // ---- row 2: Gaza + Musk ----
  const r2y = 476;
  const r2h = 210;
  // Gaza
  panel(24, r2y, 476, r2h);
  kicker(44, r2y + 16, "GAZA - MIDDLE EAST", INK.redSoft);
  drawLines(44, r2y + 42, ["HAMAS WEIGHS", "RESPONSE AS", "ISRAEL KILLS 10"], 3, INK.white, 26);
  drawLines(44, r2y + 132, wrap("Ten killed in Gaza strikes; Hamas considers its reply.", 2, 300), 2, INK.muted, 18);
  // Gaza icon: skyline + smoke, top right of panel
  const gx = 380;
  const gy = r2y + 30;
  rect(gx, gy + 44, 100, 34, hex("#0a1220"));
  rect(gx + 8, gy + 22, 22, 56, hex("#0a1220"));
  rect(gx + 40, gy + 30, 18, 48, hex("#0a1220"));
  rect(gx + 66, gy + 14, 24, 64, hex("#0a1220"));
  circle(gx + 20, gy + 8, 9, INK.smoke);
  circle(gx + 48, gy - 2, 12, INK.smoke);
  circle(gx + 76, gy + 6, 9, INK.smoke);
  // Musk
  panel(524, r2y, 476, r2h);
  kicker(544, r2y + 16, "USA - SPACE", INK.blue);
  drawLines(544, r2y + 42, ["MUSK GIVES EVERY", "US CHILD TWO", "SPACEX SHARES"], 3, INK.white, 26);
  drawLines(544, r2y + 132, wrap("An $18bn pledge: one share from SpaceX, one from Musk.", 2, 300), 2, INK.muted, 18);
  drawRocket(920, r2y + 96, 7);

  // ---- row 3: Chess + UK + Trump ----
  const r3y = 706;
  const r3h = 240;
  // Chess
  panel(24, r3y, 312, r3h);
  kicker(40, r3y + 14, "SPORT - CHESS", INK.green);
  drawLines(40, r3y + 40, ["GUKESH DRAWS", "GAME 3 IN A", "60-MOVE MARATHON"], 3, INK.white, 26);
  drawLines(40, r3y + 130, wrap("Match level 1.5-1.5 after three games. Game 4 Saturday.", 2, 280), 2, INK.muted, 18);
  drawChessboard(268, r3y + 176, 7);
  // UK
  panel(348, r3y, 312, r3h);
  kicker(364, r3y + 14, "UK - MIGRATION", INK.purple);
  drawLines(364, r3y + 40, ["NET MIGRATION", "LOWEST SINCE", "1997: 77,000"], 3, INK.white, 26);
  drawLines(364, r3y + 130, wrap("ONS: 738,000 arrived, 661,000 left in the year to June 2026.", 2, 280), 2, INK.muted, 18);
  drawDownChart(400, r3y + 176, 140, 40);
  // Trump / GDP
  panel(672, r3y, 328, r3h);
  kicker(688, r3y + 14, "USA - ECONOMY", INK.gold);
  drawLines(688, r3y + 40, ["TRUMP SEEKS", "PROBE INTO", "'FAKE' GDP DATA"], 3, INK.white, 26);
  drawLines(688, r3y + 130, wrap("Growth revised up to 4.3%. Trump calls it a 'massive, purposeful error'.", 2, 296), 2, INK.muted, 18);
  drawBars(716, r3y + 196, 180, 30);

  // ---- footer ----
  drawTextCentered(968, "ALL STORIES FIRST REPORTED 27 NOVEMBER 2026", 2, INK.muted);
  drawTextCentered(990, "NEWS-IMAGE-20261127", 2, INK.muted);
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  fs.mkdirSync(outDir, { recursive: true });
  drawPoster();
  const png = encodePNG();
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  // Verify IHDR is 1024x1024.
  const back = fs.readFileSync(outPath);
  if (back[0] !== 137 || back[1] !== 80 || back[2] !== 78 || back[3] !== 71) {
    throw new Error("not a PNG");
  }
  const w = back.readUInt32BE(16);
  const h = back.readUInt32BE(20);
  if (w !== 1024 || h !== 1024) {
    throw new Error(`bad IHDR dimensions: ${w}x${h}`);
  }
  const sha = crypto.createHash("sha256").update(back).digest("hex");
  console.log(`wrote ${outPath} ${back.length} bytes ${w}x${h} sha256=${sha}`);
}

main();
