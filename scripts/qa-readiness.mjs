import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
const origin = process.env.GLASSLINE_TEST_URL || "http://localhost:3000";
const b = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const btn = (n) => p.getByRole("button", { name: n, exact: true });
  await p.route("**/demo/*-2.json", async (r) => {
    await new Promise((res) => setTimeout(res, 400));
    await r.continue().catch(() => {});
  });
  await p.goto(origin);
  await p.locator(".wipe-seam").waitFor();
  await btn("Product route").click();
  assert(await btn("Export review").isDisabled());
  assert(
    (await p.locator("main").getAttribute("data-display")).startsWith("/|"),
  );
  await btn("About route").click();
  await p.locator(".frames button").first().click();
  await p.getByText("Baseline revision", { exact: true }).waitFor();
  await p.waitForTimeout(600);
  assert.equal(
    await p.locator("main").getAttribute("data-display"),
    "/about|f1a92bc",
  );
  assert(await btn("Export review").isDisabled());
  await p.close();
  const repo = await mkdtemp(join(tmpdir(), "glassline-qa-revisions-"));
  const git = (...args) => execFileSync("git", ["-C", repo, ...args]);
  git("init", "-qb", "main");
  const post = async (path, data) => {
    const res = await fetch(origin + "/api/" + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-glassline-request": "local",
      },
      body: JSON.stringify(data),
    });
    assert(res.ok, await res.clone().text());
    return res.json();
  };
  for (const count of [0, 1]) {
    if (count) {
      await writeFile(join(repo, "index.html"), "<h1>Baseline</h1>");
      git("add", ".");
      git(
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=qa@localhost",
        "commit",
        "-qm",
        "Baseline",
      );
    }
    const pr = await post("projects", {
      repo,
      base: "http://localhost:5173",
      routes: ["/"],
    });
    assert.equal(pr.commits.length, count);
    const page = await b.newPage();
    await page.addInitScript(
      (id) => localStorage.setItem("gl-project", id),
      pr.id,
    );
    await page.goto(origin);
    await page.waitForFunction(
      (n) => document.querySelectorAll(".frames button").length === n,
      count,
    );
    assert(
      await page.getByRole("slider", { name: "Review commit" }).isDisabled(),
    );
    assert(
      await page.getByRole("button", { name: "Play commits" }).isDisabled(),
    );
    assert(
      await page.getByRole("button", { name: "Export review" }).isDisabled(),
    );
    await page.close();
  }
  const offline = await b.newPage();
  const external = [];
  await offline.route("**/*", async (route) => {
    if (route.request().url() === origin + "/standalone") {
      await route.fulfill({
        contentType: "text/html",
        body: await readFile("release/v2.1/GLASSLINE-V2.1.html"),
      });
      return;
    }
    if (/^https?:/.test(route.request().url())) {
      external.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  await offline.goto(origin + "/standalone");
  await offline.locator(".wipe-seam").waitFor();
  await offline.getByRole("button", { name: "Product route" }).click();
  await offline.locator(".frames button").last().click();
  await offline.getByRole("button", { name: /Touches right edge/ }).click();
  await offline.getByRole("button", { name: "Export review" }).click();
  const dl = offline.waitForEvent("download");
  await offline.getByRole("button", { name: "Download ZIP" }).click();
  assert(await (await dl).path());
  await offline.close();
  assert.deepEqual(external, []);
  console.log(
    "Stale route rejection, baseline export gating, zero/one revision controls and standalone offline export passed.",
  );
} finally {
  await b.close();
}
