import { chromium } from "playwright";
import fs from "node:fs/promises";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { git } from "./git";
import { root } from "./store";
import type { Project } from "../src/model";
export const key = (route: string) =>
  createHash("sha256").update(route).digest("hex").slice(0, 16);
export async function capture(project: Project, isolatedHash?: string) {
  const head = await git(project.repo, "rev-parse", "HEAD");
  const clean = async () => {
    if (
      (!isolatedHash && (await git(project.repo, "status", "--porcelain"))) ||
      (await git(project.repo, "rev-parse", "HEAD")) !== head
    )
      throw Error(
        "Capture requires a clean checkout at the selected revision.",
      );
  };
  await clean();
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  const folder = join(root, project.id, head),
    pending = folder + "-" + randomUUID();
  await fs.mkdir(pending, { recursive: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
    });
    for (const route of project.routes) {
      const target = new URL(route, project.base);
      if (target.origin !== project.base)
        throw Error("Route outside project URL.");
      const res = await page.goto(target.href, {
        waitUntil: "load",
        timeout: 25000,
      });
      if (!res?.ok() || new URL(page.url()).origin !== target.origin)
        throw Error("Could not capture " + route);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(pending, key(route) + ".png"),
        animations: "disabled",
        timeout: 15000,
      });
    }
    await clean();
    await fs.mkdir(folder, { recursive: true });
    for (const file of await fs.readdir(pending))
      await fs.rename(join(pending, file), join(folder, file));
  } finally {
    await browser.close();
    await fs.rm(pending, { recursive: true, force: true });
  }
  return head;
}
