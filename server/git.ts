import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
const run = promisify(execFile);
export async function git(repo: string, ...args: string[]) {
  return (
    await run("git", ["-C", repo, ...args], { maxBuffer: 8e6 })
  ).stdout.trimEnd();
}
export async function history(repo: string) {
  const root = await git(resolve(repo), "rev-parse", "--show-toplevel");
  const branch =
    (await git(root, "branch", "--show-current")) || "detached HEAD";
  try {
    await git(root, "rev-parse", "--verify", "HEAD");
  } catch {
    return { repo: root, branch, commits: [] };
  }
  const log = await git(
    root,
    "log",
    "--first-parent",
    "-n",
    "18",
    "--format=%H%x1f%s%x1f%an%x1f%aI",
  );
  const commits = await Promise.all(
    log
      .split("\n")
      .reverse()
      .map(async (line) => {
        const [hash, title, author, date] = line.split("\x1f");
        return {
          hash,
          title,
          author,
          date,
          files: (
            await git(
              root,
              "diff-tree",
              "--root",
              "-m",
              "--first-parent",
              "--no-commit-id",
              "--name-only",
              "-r",
              hash,
            )
          )
            .split("\n")
            .filter(Boolean),
        };
      }),
  );
  return {
    repo: root,
    branch,
    commits,
  };
}
