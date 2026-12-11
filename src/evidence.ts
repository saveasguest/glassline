import { asset } from "./assets";
import type { Project, Review } from "./model";
export type Evidence = {
  review: Review | null;
  image: string | null;
  width: number;
  height: number;
};
const decoded = new Map<string, Promise<HTMLImageElement>>();
function decode(url: string) {
  let task = decoded.get(url);
  if (!task) {
    const img = new Image();
    img.src = url;
    task = img
      .decode()
      .then(() => img)
      .catch((e) => {
        decoded.delete(url);
        throw e;
      });
    decoded.set(url, task);
    if (decoded.size > 32) decoded.delete(decoded.keys().next().value!);
  }
  return task;
}
const cache = new Map<string, Promise<Evidence>>();
export function clearEvidence() {
  cache.clear();
  decoded.clear();
}
export function loadEvidence(
  p: Project,
  route: string,
  i: number,
  images: (string | null)[],
) {
  const hash = p.commits[i].hash,
    k = [p.id, route, hash, p.commits[i - 1]?.hash].join(":");
  let request = cache.get(k);
  if (request) return request;
  request = (async () => {
    const image = images[i];
    if (!image) return { review: null, image: null, width: 1, height: 1 };
    const img = await decode(image);
    let review: Review | null = null;
    if (i > 0 && images[i - 1]) {
      const res = await fetch(
        p.id === "demo"
          ? asset("/demo/" + hash + "-" + p.routes.indexOf(route) + ".json")
          : "/api/review/" + p.id + "?" + new URLSearchParams({ hash, route }),
      );
      if (!res.ok) throw Error("Could not load comparison");
      const data = await res.json();
      if (!data.missing) {
        for (const key of ["before", "after", "diff"])
          data[key] = asset(data[key]);
        await Promise.all([decode(data.before), decode(data.diff)]);
        review = data;
      }
    }
    return {
      review,
      image,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  })().catch((e) => {
    cache.delete(k);
    throw e;
  });
  cache.set(k, request);
  if (cache.size > 48) cache.delete(cache.keys().next().value!);
  return request;
}
