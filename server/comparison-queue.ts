import { Worker } from "node:worker_threads";
import type { compare } from "./diff";
type Result = Awaited<ReturnType<typeof compare>>;
const pending = new Map<string, Promise<Result>>();
let tail: Promise<void> = Promise.resolve();
export function queuedComparison(
  a: string,
  b: string,
  dest: string,
  stamp: string,
) {
  const key = dest + "|" + stamp;
  const existing = pending.get(key);
  if (existing) return existing;
  if (pending.size >= 24)
    throw Error(
      "Comparison queue is full. Retry after the current capture finishes.",
    );
  const task = tail
    .then(
      () =>
        new Promise<Result>((resolve, reject) => {
          const worker = new Worker(
            new URL("./comparison-worker.mjs", import.meta.url),
            { workerData: [a, b, dest] },
          );
          worker.once("message", resolve);
          worker.once("error", reject);
          worker.once("exit", (code) => {
            if (code) reject(Error("Comparison worker exited with " + code));
          });
        }),
    )
    .finally(() => pending.delete(key));
  tail = task.then(
    () => {},
    () => {},
  );
  pending.set(key, task);
  return task;
}
