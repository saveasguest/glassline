import { pixelBounds, type Selection } from "./regions";
import type { Project, Review } from "./model";
export function bundle(
  p: Project,
  i: number,
  route: string,
  r: Review | null,
  selection?: Selection,
) {
  const c = p.commits[i] ?? { hash: "", title: "No revisions", files: [] };
  const pathname = route.split(/[?#]/, 1)[0];
  return {
    captureDimensions: selection
      ? { width: selection.width, height: selection.height }
      : null,
    selectedRegion:
      r && selection && r.regions[selection.index]
        ? {
            number: selection.index + 1,
            ...r.regions[selection.index],
            pixels: pixelBounds(
              r.regions[selection.index],
              selection.width,
              selection.height,
            ),
          }
        : null,
    project: p.name,
    commit: c.hash,
    previous: p.commits[i - 1]?.hash || null,
    route: pathname,
    source: p.id === "demo" ? "Simulated demo history" : "Local git history",
    changedFiles: c.files.filter(
      (f) => !/(^|\/)(\.env($|\.)|\.aws\/|\.ssh\/)|\.(pem|key|p12)$/i.test(f),
    ),
    screenshots: {
      before: r ? "before.png" : null,
      after: r ? "after.png" : null,
      diff: r ? "diff.png" : null,
    },
    regions: r?.regions || [],
    changedPercent: r?.percent ?? null,
    summary: `Review "${c.title}" on ${pathname}. Inspect the before and after captures, explain the visual changes, and identify any unintended changes in the listed files.`,
  };
}
