import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { chromium } from "playwright";
import { unzipSync, strFromU8 } from "fflate";
const server = process.env.GLASSLINE_TEST_URL || "http://127.0.0.1:3000";
const output = "release/v2.1";
await fs.mkdir(output, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const errors = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
    [1280, 720],
    [390, 844],
  ]) {
    const page = await b.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server);
    const btn = (name) => page.getByRole("button", { name, exact: true });
    await page.locator(".wipe-left img").evaluate((i) => i.decode());
    await page.waitForTimeout(240);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      "Viewport overflow " + width,
    );
    const alignment = () =>
      page.evaluate(() => {
        const cap = document
          .querySelector(".film-knob")
          .getBoundingClientRect();
        const card = document
          .querySelector('.frames [aria-pressed="true"]')
          .getBoundingClientRect();
        return Math.abs(cap.x + cap.width / 2 - card.x - card.width / 2);
      });
    assert((await alignment()) <= 2, "Thumb misalignment at " + width);
    await page.screenshot({ path: output + "/workspace-" + width + ".png" });
    if (width === 1440) {
      const wipe = page.getByRole("slider", { name: "Before and after wipe" });
      const dimensions = () => page.locator(".sheet").first().boundingBox();
      const before = await dimensions();
      const rect = await wipe.boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + 22);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width * 0.75, rect.y + 22, {
        steps: 8,
      });
      await page.mouse.up();
      assert(+(await wipe.inputValue()) > 65);
      assert.deepEqual(await dimensions(), before);
      for (const m of ["Before", "After", "Split", "Diff", "Heatmap", "Wipe"]) {
        await btn(m).click();
        assert.equal(await btn(m).getAttribute("aria-pressed"), "true");
      }
      await btn("Split").click();
      await btn("Zoom in").click();
      await page.waitForTimeout(220);
      const sheets = await page
        .locator(".sheet")
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
      assert.equal(sheets[0], sheets[1]);
      await page.getByLabel("Canvas sizing").selectOption("Actual size");
      await page.waitForTimeout(220);
      assert.equal(Math.round((await dimensions()).width), 1200);
      const stage = await page.locator(".evidence-stage").boundingBox();
      await page.mouse.move(stage.x + 60, stage.y + 50);
      await page.mouse.down();
      await page.mouse.move(stage.x + 100, stage.y + 70, { steps: 3 });
      await page.mouse.up();
      assert(
        (await page.locator(".sheet").first().getAttribute("style")).includes(
          "40px",
        ),
      );
      await btn("Reset view").click();
      await page.locator(".region-item").first().click();
      await page.locator(".zone.focused").first().waitFor();
      assert.equal(await page.locator(".zone.focused").count(), 2);
      await page.screenshot({ path: output + "/region-focus.png" });
      await btn("Export review").click();
      const dl = page.waitForEvent("download");
      await btn("Download ZIP").click();
      const download = await dl;
      const files = unzipSync(await fs.readFile(await download.path()));
      for (const f of [
        "before.png",
        "after.png",
        "diff.png",
        "changed-files.txt",
        "manifest.json",
        "REVIEW.md",
      ])
        assert(files[f]);
      const meta = JSON.parse(strFromU8(files["manifest.json"]));
      assert.equal(meta.commit, "8b2e4f1");
      assert.equal(meta.previous, "c4f81d0");
      assert(!JSON.stringify(meta).includes("/workspace/"));
      assert.equal(files["before.png"][0], 137);
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      const slider = page.getByRole("slider", { name: "Review commit" });
      await slider.focus();
      await page.keyboard.press("Home");
      await page.getByText("Baseline revision", { exact: true }).waitFor();
      assert(await btn("Export review").isDisabled());
      await page.keyboard.press("ArrowRight");
      await page
        .getByText("Changes detected outside assigned regions.")
        .waitFor();
      await page.getByLabel("Playback speed").selectOption("4");
      await btn("Play commits").click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".frames button:last-child")
            .getAttribute("aria-pressed") === "true",
      );
      await btn("Reverse playback").click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".frames button:nth-child(3)")
            .getAttribute("aria-pressed") === "true",
      );
      await btn("Pause playback").click();
      await btn("Presentation mode").click();
      assert.equal(await page.locator(".studio-inspector").count(), 0);
      await page.keyboard.press("Escape");
      await btn("Collapse navigation").click();
      await btn("Toggle inspector").click();
      assert(await btn("Expand navigation").isVisible());
      await btn("Toggle inspector").click();
      await btn("Collection route").click();
      await page
        .locator('img[alt="after screenshot of /collection"]')
        .first()
        .waitFor();
      await btn("Product route").click();
      await page
        .locator('img[alt="after screenshot of /product"]')
        .first()
        .waitFor();
      await page.locator(".frames button").last().click();
      await btn("After").click();
      await page.waitForFunction(() =>
        document.querySelector(".sheet img")?.src.includes("a97c3de-2"),
      );
      await page.screenshot({ path: output + "/product-regression.png" });
      await page.getByRole("button", { name: /Touches right edge/ }).click();
      await page.waitForTimeout(220);
      assert.equal(await page.locator(".zone.focused").count(), 2);
      const edges = await page.locator(".pane").evaluateAll((panes) =>
        panes.map((p) => {
          const frame = p.getBoundingClientRect(),
            image = p.querySelector(".sheet").getBoundingClientRect();
          return image.right >= frame.left && image.right <= frame.right + 1;
        }),
      );
      assert.deepEqual(edges, [true, true]);
      await page.screenshot({ path: output + "/product-edge-focus.png" });
      await btn("Export review").click();
      const transfer = page.waitForEvent("download");
      await btn("Download ZIP").click();
      const example = await transfer;
      await example.saveAs(output + "/product-agent-review.zip");
      const entries = unzipSync(await fs.readFile(await example.path()));
      const manifest = JSON.parse(strFromU8(entries["manifest.json"]));
      assert.deepEqual(manifest.selectedRegion.pixels, {
        x: 1142,
        y: 406,
        width: 58,
        height: 42,
      });
      assert.deepEqual(manifest.captureDimensions, {
        width: 1200,
        height: 620,
      });
      assert.equal(manifest.route, "/product");
      assert.equal(manifest.commit, "a97c3de");
      assert.equal(manifest.previous, "8b2e4f1");
      for (const [entry, source] of Object.entries({
        before: "8b2e4f1-2",
        after: "a97c3de-2",
        diff: "a97c3de-2-diff",
      })) {
        assert.deepEqual(
          Buffer.from(entries[entry + ".png"]),
          await fs.readFile("public/demo/" + source + ".png"),
        );
      }
      await page.getByRole("button", { name: /Return to view/ }).click();
      assert.equal(await btn("After").getAttribute("aria-pressed"), "true");
      await btn("Fullscreen canvas").click();
      await page.waitForFunction(() => !!document.fullscreenElement);
      await page.evaluate(() => document.exitFullscreen());
      await page.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(
        await page
          .locator(".sheet")
          .evaluate((e) => getComputedStyle(e).transitionDuration),
        "0s",
      );
    }
    if (width === 390) {
      await btn("Toggle inspector").click();
      await btn("Close inspector").click();
      await btn("Expand navigation").click();
      await btn("About route").click();
      await page
        .locator('img[alt="after screenshot of /about"]')
        .first()
        .waitFor();
    }
    await page.close();
    console.log(width + " × " + height + " passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
