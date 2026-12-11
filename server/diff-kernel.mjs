import { PNG } from "pngjs";
import fs from "node:fs/promises";

export async function compare(a, b, dest) {
  const [old, now] = await Promise.all(
    [a, b].map(async (f) => PNG.sync.read(await fs.readFile(f))),
  );
  const { width: w, height: h } = now;
  if (old.width !== w || old.height !== h)
    throw Error("Capture both revisions at the same viewport.");
  const out = new PNG({ width: w, height: h });
  const tile = 16,
    cols = Math.ceil(w / tile),
    rows = Math.ceil(h / tile);
  const cells = new Map();
  const heatCols = 24,
    heatRows = 16;
  const heatCounts = new Array(heatCols * heatRows).fill(0),
    heatTotals = new Array(heatCols * heatRows).fill(0);
  let changed = 0;
  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    const delta = Math.max(
      ...[0, 1, 2].map((c) => Math.abs(old.data[k + c] - now.data[k + c])),
    );
    const hit = delta > 24;
    const x = i % w,
      y = Math.floor(i / w),
      cell =
        Math.floor((y / h) * heatRows) * heatCols +
        Math.floor((x / w) * heatCols);
    heatTotals[cell]++;
    if (hit && x && y) {
      const edge = (data, offset) =>
        Math.abs(
          (data[k] - data[k - offset]) * 0.299 +
            (data[k + 1] - data[k - offset + 1]) * 0.587 +
            (data[k + 2] - data[k - offset + 2]) * 0.114,
        );
      if (
        Math.max(
          Math.abs(edge(now.data, 4) - edge(old.data, 4)),
          Math.abs(edge(now.data, w * 4) - edge(old.data, w * 4)),
        ) > 12
      )
        heatCounts[cell]++;
    }
    if (hit) {
      changed++;
      const id = Math.floor(y / tile) * cols + Math.floor(x / tile);
      const bounds = cells.get(id);
      if (bounds) {
        bounds.left = Math.min(bounds.left, x);
        bounds.right = Math.max(bounds.right, x);
        bounds.bottom = y;
        bounds.count++;
      } else cells.set(id, { left: x, right: x, top: y, bottom: y, count: 1 });
    }
    const gray =
      now.data[k] * 0.15 + now.data[k + 1] * 0.28 + now.data[k + 2] * 0.07;
    out.data.set(hit ? [179, 124, 255, 255] : [gray, gray, gray, 255], k);
  }
  await fs.writeFile(dest, PNG.sync.write(out));
  const regions = [];
  // Join neighboring occupied tiles, then report the actual changed-pixel extents.
  for (const [start, first] of cells) {
    const box = { ...first },
      todo = [start];
    cells.delete(start);
    while (todo.length) {
      const id = todo.pop(),
        cx = id % cols,
        cy = Math.floor(id / cols);
      for (let y = Math.max(0, cy - 1); y <= Math.min(rows - 1, cy + 1); y++) {
        for (
          let x = Math.max(0, cx - 1);
          x <= Math.min(cols - 1, cx + 1);
          x++
        ) {
          const neighbor = y * cols + x,
            cell = cells.get(neighbor);
          if (!cell) continue;
          cells.delete(neighbor);
          todo.push(neighbor);
          box.left = Math.min(box.left, cell.left);
          box.right = Math.max(box.right, cell.right);
          box.top = Math.min(box.top, cell.top);
          box.bottom = Math.max(box.bottom, cell.bottom);
          box.count += cell.count;
        }
      }
    }
    const x = box.left / w,
      y = box.top / h,
      rw = (box.right - box.left + 1) / w,
      rh = (box.bottom - box.top + 1) / h;
    const horizontal =
      x + rw / 2 < 0.33 ? "left" : x + rw / 2 > 0.67 ? "right" : "center";
    const vertical =
      y + rh / 2 < 0.33 ? "Upper" : y + rh / 2 > 0.67 ? "Lower" : "Middle";
    regions.push({
      x,
      y,
      w: rw,
      h: rh,
      label: vertical + " " + horizontal,
      percent: (100 * box.count) / (w * h),
    });
  }
  regions.sort((a, b) => b.percent - a.percent);
  regions.splice(6);
  regions.forEach((r) => (r.percent = +r.percent.toFixed(2)));
  const density = heatCounts.map((n, i) => n / Math.max(1, heatTotals[i]));
  const peak = Math.max(0.01, ...density);
  return {
    changedPixels: changed,
    heatmap: {
      cols: heatCols,
      rows: heatRows,
      values: density.map((n) => Math.round(100 * Math.sqrt(n / peak))),
    },
    percent: +((100 * changed) / (w * h)).toFixed(2),
    regions,
  };
}
