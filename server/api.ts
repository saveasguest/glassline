import type { Plugin, Connect } from "vite";
import fs from "node:fs/promises";
import { basename, join } from "node:path";
import { randomUUID } from "node:crypto";
import { projects, persist, root, localUrl, routes, save } from "./store";
import { history } from "./git";
import { capture, key } from "./capture";
import { captureRevision } from "./historical";
import { queuedComparison } from "./comparison-queue";
const locks = new Set<string>();
const mid: Connect.NextHandleFunction = async (req, res, next) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (!url.pathname.startsWith("/api/")) return next();
  const json = (obj: unknown, status = 200) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(obj));
  };
  try {
    const previewHost = process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS;
    const hostname = new URL("http://" + req.headers.host).hostname;
    if (!["localhost", "127.0.0.1", "[::1]", previewHost].includes(hostname))
      return json({ error: "Unrecognized workspace host." }, 403);
    const parts = url.pathname.split("/").slice(2);
    if (
      req.method === "POST" &&
      (req.headers["x-glassline-request"] !== "local" ||
        (req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host &&
          new URL(req.headers.origin).host !== previewHost))
    )
      return json({ error: "Same-origin requests required." }, 403);
    let body: any = {};
    if (req.method === "POST") {
      let s = "";
      for await (const chunk of req) {
        s += chunk;
        if (s.length > 16384) throw Error("Request too large.");
      }
      body = JSON.parse(s || "{}");
    }
    const all = await projects();
    if (parts[0] === "projects" && !parts[1]) {
      if (req.method === "GET") return json(all);
      if (req.method === "POST") {
        const h = await history(body.repo);
        const existing = all.find((p) => p.repo === h.repo);
        const p = {
          ...h,
          id: existing?.id || randomUUID(),
          name: basename(h.repo),
          routes: routes(body.routes),
          base: localUrl(body.base),
        };
        await persist(p);
        return json(p);
      }
    }
    const p = all.find((p) => p.id === parts[1]);
    if (!p) return json({ error: "Project unavailable." }, 404);
    if (parts[0] === "refresh" && req.method === "POST") {
      Object.assign(p, await history(p.repo));
      await persist(p);
      return json(p);
    }
    if (parts[0] === "capture" && req.method === "POST") {
      if (locks.has(p.id)) throw Error("Capture already in progress.");
      locks.add(p.id);
      try {
        if (body.mode === "revision") await captureRevision(p, body.hash);
        else await capture(p);
        return json({ ok: true });
      } finally {
        locks.delete(p.id);
      }
    }
    if (
      parts[0] === "image" &&
      req.method === "GET" &&
      /^[a-f0-9]{40,64}$/.test(parts[2]) &&
      /^[a-f0-9-]+\.png$/.test(parts[3])
    ) {
      res.setHeader("Content-Type", "image/png");
      res.end(await fs.readFile(join(root, p.id, parts[2], parts[3])));
      return;
    }
    if (parts[0] === "captures" && req.method === "GET") {
      const route = url.searchParams.get("route") || "/";
      if (!p.routes.includes(route)) throw Error("Unknown route.");
      const file = key(route) + ".png";
      return json(
        await Promise.all(
          p.commits.map(async (c) => {
            try {
              await fs.access(join(root, p.id, c.hash, file));
              return "/api/image/" + p.id + "/" + c.hash + "/" + file;
            } catch {
              return null;
            }
          }),
        ),
      );
    }
    if (parts[0] === "review" && req.method === "GET") {
      const hash = url.searchParams.get("hash"),
        route = url.searchParams.get("route") || "/";
      const i = p.commits.findIndex((c) => c.hash === hash);
      if (i < 1 || !p.routes.includes(route))
        throw Error("Choose a revision with a previous commit.");
      const prev = p.commits[i - 1].hash,
        curr = p.commits[i].hash,
        k = key(route),
        name = k + ".png",
        diff = k + "-" + prev + ".png";
      const folder = join(root, p.id, curr);
      const prefix = "/api/image/" + p.id + "/";
      const a = join(root, p.id, prev, name),
        b = join(folder, name);
      try {
        await Promise.all([fs.access(a), fs.access(b)]);
      } catch {
        return json({ missing: true });
      }
      const cacheFile = join(folder, k + "-review.json");
      const stamp = (await Promise.all([fs.stat(a), fs.stat(b)]))
        .map((st) => st.mtimeMs + "-" + st.size)
        .join("/");
      try {
        const cached = JSON.parse(await fs.readFile(cacheFile, "utf8"));
        if (
          cached.regionVersion === 2 &&
          cached.stamp === stamp &&
          cached.before === prefix + prev + "/" + name
        ) {
          await fs.access(join(folder, diff));
          return json(cached);
        }
      } catch {}
      const d = await queuedComparison(a, b, join(folder, diff), stamp);
      const review = {
        ...d,
        regionVersion: 2,
        stamp,
        before: prefix + prev + "/" + name,
        after: prefix + curr + "/" + name,
        diff: prefix + curr + "/" + diff,
      };
      await save(join(folder, k + "-review.json"), review);
      return json(review);
    }
    return json({ error: "Unknown request." }, 404);
  } catch (e) {
    json({ error: (e as Error).message }, 400);
  }
};
export function localApi(): Plugin {
  return {
    name: "glassline-local",
    configureServer(s) {
      s.middlewares.use(mid);
    },
    configurePreviewServer(s) {
      s.middlewares.use(mid);
    },
  };
}
