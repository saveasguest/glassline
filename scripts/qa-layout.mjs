import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(process.env.GLASSLINE_TEST_URL || "http://localhost:3000");
  await p.locator(".wipe-seam").waitFor();
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const check = async () => {
    await p.waitForTimeout(210);
    const delta = await p.evaluate(() => {
      const cx = (e) => {
        const r = e.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      return Math.abs(
        cx(document.querySelector(".film-knob")) -
          cx(document.querySelector(".frames [aria-pressed=true]")),
      );
    });
    assert(delta <= 2, delta + "px");
  };
  await check();
  await btn("Toggle inspector").click();
  await check();
  await btn("Collapse navigation").click();
  await check();
  await btn("Presentation mode").click();
  await p.keyboard.press("Escape");
  await check();
  await p.setViewportSize({ width: 1280, height: 720 });
  await check();
  await btn("After").click();
  const bad = await p.evaluate(async () => {
    let bad = 0;
    for (let i = 0; i < 15; i++) {
      await new Promise(requestAnimationFrame);
      const active = document.querySelectorAll(
        ".mode-dock [aria-pressed=true]",
      );
      if (
        active.length !== 1 ||
        !active[0].textContent.includes("After") ||
        getComputedStyle(active[0]).backgroundImage === "none"
      )
        bad++;
    }
    return bad;
  });
  assert.equal(bad, 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await check();
  const slider = p.getByRole("slider", { name: "Review commit" });
  await slider.focus();
  for (const key of ["End", "Home", "ArrowRight"]) {
    await p.keyboard.press(key);
    await check();
  }
  console.log(
    "Geometry passed after panel toggles, presentation exit, resizing and scrolled keyboard navigation; active After material remained on the correct button across 15 frames.",
  );
} finally {
  await b.close();
}
