import fs from "node:fs/promises";
import path from "node:path";
const read = (file) => fs.readFile("dist/" + file, "utf8");
const mime = {
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".json": "application/json",
};
async function data(file) {
  return (
    "data:" +
    mime[path.extname(file)] +
    ";base64," +
    (await fs.readFile("dist/" + file)).toString("base64")
  );
}
const assets = {};
for (const f of await fs.readdir("dist/demo"))
  if (/\.(json|png)$/.test(f)) assets["/demo/" + f] = await data("demo/" + f);
const glassDir = "assets/glass/";
for (const file of [
  "mark.svg",
  ...[
    "generated/stack.webp",
    "hero-ribbon.webp",
    "edge.svg",
    "glint.svg",
    "lens.svg",
    "refraction.svg",
  ].map((f) => glassDir + f),
])
  assets["/" + file] = await data(file);
const index = await read("index.html"),
  js = await read(index.match(/src="\/([^"]+\.js)"/)[1]);
const css =
  (await read(glassDir + "slots.css")) +
  "\n" +
  (await read(index.match(/href="\/(assets\/index-[^"]+\.css)"/)[1]));
const inline = css.replace(/url\(["']?(\/[^)"']+)["']?\)/g, (match, file) =>
  assets[file] ? "url(" + assets[file] + ")" : match,
);
await fs.mkdir("release/v2.1", { recursive: true });
await fs.writeFile(
  "release/v2.1/GLASSLINE-V2.1.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GLASSLINE V2.1 · Offline demo</title><style>' +
    inline +
    '</style><div id="root"></div><script>window.glasslineDemoAssets=' +
    JSON.stringify(assets) +
    '</script><script type="module">' +
    js.replace(/<\/script/gi, "<\\/script") +
    "</script></html>",
);
