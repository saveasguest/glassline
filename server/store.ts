import fs from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { Project } from "../src/model";
export const root = resolve(process.env.GLASSLINE_DATA || ".glassline");
export async function save(file: string, data: unknown) {
  await fs.mkdir(root, { recursive: true });
  const tmp = file + "." + randomUUID();
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}
export async function projects(): Promise<Project[]> {
  try {
    return JSON.parse(await fs.readFile(join(root, "projects.json"), "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}
let queue = Promise.resolve();
export function persist(p: Project) {
  const op = queue.then(async () => {
    const all = await projects();
    await save(join(root, "projects.json"), [
      ...all.filter((x) => x.id !== p.id),
      p,
    ]);
  });
  queue = op.catch(() => {});
  return op;
}
export function localUrl(v: string) {
  const u = new URL(v);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ||
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password
  )
    throw Error("Use a loopback dev server URL.");
  return u.origin;
}
export function routes(v: string[]) {
  if (
    !Array.isArray(v) ||
    !v.length ||
    v.length > 24 ||
    v.some(
      (r) => typeof r !== "string" || !/^\/(?!\/)/.test(r) || r.includes("\\"),
    )
  )
    throw Error("Enter up to 24 routes beginning with /.");
  return [...new Set(v)];
}
