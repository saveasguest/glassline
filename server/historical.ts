import fs from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { git } from "./git";
import { capture } from "./capture";
import type { Project } from "../src/model";
export async function captureRevision(p: Project, hash: string) {
  if (!p.commits.find((c) => c.hash === hash))
    throw Error("Refresh history and select a commit.");
  const temp = await fs.mkdtemp(join(tmpdir(), "glassline-revision-")),
    dir = join(temp, "repo");
  try {
    await git(p.repo, "worktree", "add", "--detach", dir, hash);
    try {
      await fs.access(join(p.repo, "node_modules"));
      await fs.symlink(
        join(p.repo, "node_modules"),
        join(dir, "node_modules"),
        "dir",
      );
    } catch {}
    const app = await createServer({
      root: dir,
      server: { host: "127.0.0.1", port: 0, open: false, hmr: false },
      clearScreen: false,
      logLevel: "error",
    });
    try {
      await app.listen();
      const url = app.resolvedUrls?.local[0];
      if (!url) throw Error("Revision server unavailable.");
      await capture({ ...p, repo: dir, base: new URL(url).origin }, hash);
    } finally {
      await app.close();
    }
  } finally {
    await git(p.repo, "worktree", "remove", "--force", dir).catch(() => {});
    await fs.rm(temp, { recursive: true, force: true });
  }
}
