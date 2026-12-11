import { storefront, viewport } from "./storefront";
import fs from "node:fs/promises";
import { chromium } from "playwright";
import { demo } from "../src/demo";
import { PNG } from "pngjs";
import { compare } from "../server/diff";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const page = await browser.newPage({
  viewport,
  deviceScaleFactor: 1,
});
const art =
  "data:image/webp;base64," +
  (await fs.readFile("public/demo/form-01.webp")).toString("base64");
await fs.mkdir("public/demo", { recursive: true });
for (const [j, route] of demo.routes.entries()) {
  for (const [i, c] of demo.commits.entries()) {
    const dir = "public/demo/" + c.hash + "-" + j;
    await page.setContent(storefront(j, i, art));
    await page
      .locator("img")
      .evaluateAll((images) =>
        Promise.all(images.map((el) => (el as HTMLImageElement).decode())),
      );
    if (j===2) {
      const clipped=await page.locator(".buy").evaluate(el=>el.getBoundingClientRect().right>innerWidth);
      if(clipped!==(i===4))throw Error("Product CTA regression must appear only in the last fixture revision.");
    }
    await page.screenshot({ path: dir + ".png" });
    if (i > 0) {
      const prev = "public/demo/" + demo.commits[i - 1].hash + "-" + j;
      const d = await compare(prev + ".png", dir + ".png", dir + "-diff.png");
      const n = PNG.sync.read(await fs.readFile(dir + ".png"));
      const o = PNG.sync.read(await fs.readFile(prev + ".png"));
      const blocks = [
        {
          label: "Hero composition",
          x: 0.45,
          y: 64 / 620,
          w: 0.55,
          h: 512 / 620,
        },
        { label: "Hero typography", x: 0, y: 64 / 620, w: 0.45, h: 512 / 620 },
        { label: "Navigation bar", x: 0, y: 0, w: 1, h: 64 / 620 },
      ];
      const regions = j
        ? d.regions
        : blocks
            .map((b) => {
              let count = 0;
              for (
                let y = Math.floor(b.y * n.height);
                y < Math.floor((b.y + b.h) * n.height);
                y++
              )
                for (
                  let x = Math.floor(b.x * n.width);
                  x < Math.floor((b.x + b.w) * n.width);
                  x++
                ) {
                  const k = (y * n.width + x) * 4;
                  if (
                    [0, 1, 2].some(
                      (c) => Math.abs(o.data[k + c] - n.data[k + c]) > 24,
                    )
                  )
                    count++;
                }
              return {
                ...b,
                percent: +((100 * count) / (n.width * n.height)).toFixed(1),
              };
            })
            .filter((r) => r.percent > 0);
      await fs.writeFile(
        dir + ".json",
        JSON.stringify({
          ...d,
          regions,
          before: prev.replace("public", "") + ".png",
          after: dir.replace("public", "") + ".png",
          diff: dir.replace("public", "") + "-diff.png",
        }),
      );
    }
  }
}
await browser.close();
