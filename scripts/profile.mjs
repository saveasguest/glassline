import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(process.argv[2]);
await p.waitForTimeout(900);
if (process.argv[3] === "before")
  await p.screenshot({ path: "release/v2/before.png" });
const slider = p.getByRole("slider", { name: "Review commit" });
const r = await slider.boundingBox();
const req = [];
p.on("request", (r) => req.push(r.url()));
await p.evaluate(() => {
  window.framesLog = [];
  let last = 0;
  function frame(t) {
    if (last) window.framesLog.push(t - last);
    last = t;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
await p.mouse.move(r.x + 5, r.y + r.height / 2);
await p.mouse.down();
for (let n = 0; n < 3; n++) {
  await p.mouse.move(r.x + r.width - 5, r.y + r.height / 2, { steps: 36 });
  await p.mouse.move(r.x + 5, r.y + r.height / 2, { steps: 36 });
}
await p.mouse.up();
const summary = await p.evaluate(() => {
  let d = window.framesLog.sort((a, b) => a - b);
  return {
    frames: d.length,
    meanMs: d.reduce((a, b) => a + b, 0) / d.length,
    p95Ms: d[Math.floor(0.95 * d.length)],
    over25ms: d.filter((x) => x > 25).length,
  };
});
console.log(
  JSON.stringify({
    ...summary,
    requests: req.length,
    metadata: req.filter(
      (x) => x.includes(".json") || x.includes("/api/review"),
    ).length,
  }),
);
await b.close();
