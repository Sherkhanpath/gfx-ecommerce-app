// Finds the artwork inside a cover picture that is really a product photo: a case on a white
// background, with its own black rim. Pure function on RGBA pixels, so it can be tested without a browser.
//
// Returns { x, y, w, h } as fractions (0..1) of the picture, or null when the picture has no white /
// empty margin (flat artwork: nothing to crop).

const isEmpty = (d, i) => d[i + 3] < 20 || (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235); // transparent or white
const isDark = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 70; // the black rim of a case

export function findArtworkBox(d, w, h) {
  // 1. Bounding box of everything that is not white / transparent (ignores specks)
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isEmpty(d, (y * w + x) * 4)) (rows[y]++, cols[x]++);
    }
  }
  const tx = Math.max(2, w * 0.01);
  const ty = Math.max(2, h * 0.01);
  let y0 = rows.findIndex((n) => n > tx);
  let x0 = cols.findIndex((n) => n > ty);
  let y1 = h - 1 - [...rows].reverse().findIndex((n) => n > tx);
  let x1 = w - 1 - [...cols].reverse().findIndex((n) => n > ty);
  if (y0 < 0 || x0 < 0 || y1 <= y0 || x1 <= x0) return null; // empty picture

  // No margin worth cropping: leave the picture alone
  const m = 0.02;
  if (x0 < w * m && y0 < h * m && w - 1 - x1 < w * m && h - 1 - y1 < h * m) return null;

  // 2. Take the case's black rim (and side buttons) off each side: lines that are almost all dark
  const bx0 = x0, bx1 = x1, by0 = y0, by1 = y1;
  const darkRow = (y) => {
    let n = 0, dark = 0;
    for (let x = bx0; x <= bx1; x++) {
      const i = (y * w + x) * 4;
      if (isEmpty(d, i)) continue;
      n++;
      if (isDark(d, i)) dark++;
    }
    return n > 0 && dark / n >= 0.85;
  };
  const darkCol = (x) => {
    let n = 0, dark = 0;
    for (let y = by0; y <= by1; y++) {
      const i = (y * w + x) * 4;
      if (isEmpty(d, i)) continue;
      n++;
      if (isDark(d, i)) dark++;
    }
    return n > 0 && dark / n >= 0.85;
  };
  // How many lines to cut from one side: the last dark line within the first 15%, allowing a few soft
  // (blurred / anti-aliased) lines in between so a fuzzy edge does not stop the trim early.
  const cut = (isDarkLine, from, step, max) => {
    let last = -1;
    let gap = 0;
    for (let k = 0; k < max; k++) {
      if (isDarkLine(from + step * k)) (last = k, (gap = 0));
      else if (++gap > 3) break;
    }
    return last + 1;
  };
  const maxY = Math.round((by1 - by0) * 0.15);
  const maxX = Math.round((bx1 - bx0) * 0.15);
  const top = cut(darkRow, y0, 1, maxY);
  const bottom = cut(darkRow, y1, -1, maxY);
  const left = cut(darkCol, x0, 1, maxX);
  const right = cut(darkCol, x1, -1, maxX);
  y0 += top;
  y1 -= bottom;
  x0 += left;
  x1 -= right;
  if (x1 - x0 < w * 0.2 || y1 - y0 < h * 0.2) return null; // nonsense result: do not crop

  // One pixel in, to drop the soft edge of the rim
  x0++; y0++; x1--; y1--;
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}
