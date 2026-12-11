import type { Region } from "./model";
export function pixelBounds(r: Region, width: number, height: number) {
  const x = Math.round(r.x * width),
    y = Math.round(r.y * height);
  return {
    x,
    y,
    width: Math.round((r.x + r.w) * width) - x,
    height: Math.round((r.y + r.h) * height) - y,
  };
}
export function regionContext(r: Region, width: number, height: number) {
  const box = pixelBounds(r, width, height);
  return box.x + box.width === width
    ? "Touches right edge"
    : box.x === 0
      ? "Touches left edge"
      : box.y === 0
        ? "Touches top edge"
        : box.y + box.height === height
          ? "Touches bottom edge"
          : box.width + " × " + box.height + " px";
}
export type Selection = { width: number; height: number; index: number };
