import type { Review } from "../src/model";
export function compare(
  a: string,
  b: string,
  dest: string,
): Promise<
  Required<Pick<Review, "changedPixels" | "regions" | "percent" | "heatmap">>
>;
