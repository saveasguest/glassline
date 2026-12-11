import type { Project } from "./model";
export const titles = [
  "Initial storefront",
  "Build product grid",
  "Refine typography",
  "Update hero layout",
  "Polish navigation",
];
export const hashes = ["f1a92bc", "3e78d2a", "c4f81d0", "8b2e4f1", "a97c3de"];
export const demo: Project = {
  id: "demo",
  name: "Forma Supply",
  repo: "~/projects/forma-supply",
  base: "http://localhost:5173",
  routes: ["/", "/collection", "/product", "/about"],
  branch: "main",
  commits: titles.map((title, i) => ({
    hash: hashes[i],
    title,
    author: "Alex Morgan",
    date:
      "2026-10-24T" + ["10:12", "10:38", "11:06", "11:42", "12:18"][i] + ":00Z",
    files: [
      "src/components/Hero.tsx",
      "src/styles/theme.css",
      "src/components/Button.tsx",
    ].slice(0, i === 3 ? 3 : 2),
  })),
};
