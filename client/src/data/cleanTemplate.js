// Some template files are exported with the grey / white "transparency" checkerboard painted in as real pixels
// (no alpha channel). The design is drawn underneath the template, so such a file hides it completely.
// cleanTemplate() turns that checkerboard into real transparency, cuts away the labels around the phone and crops
// to the phone. Files that already have real transparency are returned unchanged.

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => (URL.revokeObjectURL(url), resolve(img));
    img.onerror = () => (URL.revokeObjectURL(url), reject(new Error("Could not read the template image")));
    img.src = url;
  });

export default async function cleanTemplate(file) {
  try {
    const img = await loadImage(file);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;

    // Real transparency already there: nothing to do
    let clear = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) clear++;
    if (clear > (w * h) * 0.01) return file;

    // Checkerboard squares are light and colourless (white and light grey)
    const isChk = (p) => {
      const r = px[p * 4], g = px[p * 4 + 1], b = px[p * 4 + 2];
      return Math.max(r, g, b) - Math.min(r, g, b) <= 16 && Math.min(r, g, b) >= 180;
    };

    // 1) erase the checkerboard connected to the image edges and to the middle of the phone
    const erased = new Uint8Array(w * h);
    const stack = [];
    const seed = (x, y) => {
      const p = y * w + x;
      if (!erased[p] && isChk(p)) (erased[p] = 1, stack.push(p));
    };
    for (let x = 0; x < w; x++) (seed(x, 0), seed(x, h - 1));
    for (let y = 0; y < h; y++) (seed(0, y), seed(w - 1, y));
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) seed((w >> 1) + dx, (h >> 1) + dy);
    while (stack.length) {
      const p = stack.pop();
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) seed(x - 1, y);
      if (x < w - 1) seed(x + 1, y);
      if (y > 0) seed(x, y - 1);
      if (y < h - 1) seed(x, y + 1);
    }
    // Nothing erased in the middle = this is not a checkerboard template: keep the file as it is
    if (!erased[(h >> 1) * w + (w >> 1)]) return file;

    // 2) find the phone: the solid shape reached by walking left from the middle until a kept pixel
    let sx = w >> 1;
    while (sx > 0 && erased[(h >> 1) * w + sx]) sx--;
    const start = (h >> 1) * w + sx;
    if (erased[start]) return file;
    const seen = new Uint8Array(w * h);
    let minX = w, minY = h, maxX = 0, maxY = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % w;
      const y = (p - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (!seen[q] && !erased[q]) (seen[q] = 1, stack.push(q));
        }
      }
    }
    // Not found a phone-sized shape: keep the file as it is
    if ((maxX - minX) * (maxY - minY) < w * h * 0.2) return file;

    // 2b) smooth edges: pixels next to erased squares are a blend of the dark case and the light checkerboard.
    // Turn that blend into the dark colour with partial transparency, so no light fringe stays around the
    // camera, the buttons or the rim.
    const src = px.slice();
    const lum = (p) => 0.299 * src[p * 4] + 0.587 * src[p * 4 + 1] + 0.114 * src[p * 4 + 2];
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const p = y * w + x;
        if (erased[p]) continue;
        let bgSum = 0, bgN = 0, darkP = -1, darkL = 999;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = ny * w + nx;
            if (erased[q]) {
              if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) (bgSum += lum(q), bgN++);
            } else {
              const l = lum(q);
              if (l < darkL) (darkL = l, darkP = q);
            }
          }
        }
        if (!bgN || darkP < 0) continue; // not at an edge
        const bg = bgSum / bgN;
        if (bg - darkL < 40) continue; // no real dark shape here
        const a = Math.min(1, Math.max(0, (bg - lum(p)) / (bg - darkL)));
        px[p * 4] = src[darkP * 4];
        px[p * 4 + 1] = src[darkP * 4 + 1];
        px[p * 4 + 2] = src[darkP * 4 + 2];
        px[p * 4 + 3] = Math.round(a * 255);
      }
    }

    // 3) everything outside the phone's box (labels, notes) becomes transparent; inside it the erased squares are transparent
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (erased[p] || x < minX || x > maxX || y < minY || y > maxY) px[p * 4 + 3] = 0;
      }
    }
    ctx.putImageData(data, 0, 0);

    // 4) crop to the phone
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    out.getContext("2d").drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
    const blob = await new Promise((resolve) => out.toBlob(resolve, "image/png"));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".png", { type: "image/png" });
  } catch {
    return file; // canvas blocked or unreadable: upload as it was
  }
}
