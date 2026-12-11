import type { Selection } from "./regions";
import { bundle } from "./export";
import { zipSync, strToU8 } from "fflate";
import type { Project, Review } from "./model";
export async function exportReview(
  p: Project,
  i: number,
  route: string,
  r: Review,
  selection: Selection,
) {
  const commit = p.commits[i],
    meta = {
      ...bundle(p, i, route, r, selection),
      commitTitle: commit.title,
      regionSource:
        p.id === "demo"
          ? "Fixture annotations or image grid"
          : "Image grid; source association unverified",
    },
    files = meta.changedFiles;
  const prompt = `# Review ${p.name}\n\nInspect ${meta.route} between ${meta.previous} and ${commit.hash}. Capture dimensions: ${selection.width} × ${selection.height}. ${meta.selectedRegion ? "Inspect region " + meta.selectedRegion.number + " (" + meta.selectedRegion.label + "), pixel bounds " + JSON.stringify(meta.selectedRegion.pixels) + " from the top-left of BOTH images. " : ""}Compare before.png, after.png and diff.png at native resolution. Describe intended changes and possible regressions. For each finding cite an image, bounds, user impact and a verification step. Use changed-files.txt as investigation context. Verify component associations in source.\n\nEvidence source: ${meta.source}.\n`;
  const entries: Record<string, Uint8Array> = {
    "manifest.json": strToU8(JSON.stringify(meta, null, 2)),
    "changed-files.txt": strToU8(files.join("\n")),
    "REVIEW.md": strToU8(prompt),
  };
  await Promise.all(
    (["before", "after", "diff"] as const).map(async (k) => {
      const res = await fetch(r[k]);
      if (!res.ok) throw Error("Image unavailable: " + k);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes[0] !== 137 || bytes[1] !== 80)
        throw Error("Capture is not PNG");
      entries[k + ".png"] = bytes;
    }),
  );
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], {
      type: "application/zip",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "glassline-" + commit.hash.slice(0, 7) + ".zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
