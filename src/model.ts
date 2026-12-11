export type Commit = {
  hash: string;
  title: string;
  author: string;
  date: string;
  files: string[];
};
export type Project = {
  id: string;
  name: string;
  repo: string;
  base: string;
  routes: string[];
  branch: string;
  commits: Commit[];
};
export type Region = {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  percent: number;
};
export type Review = {
  before: string;
  after: string;
  diff: string;
  changedPixels?: number;
  heatmap?: { cols: number; rows: number; values: number[] };
  regions: Region[];
  percent: number;
};
export const routeName = (route: string) =>
  route === "/"
    ? "Home"
    : route
        .slice(1)
        .replaceAll("/", " · ")
        .replace(/^./, (c) => c.toUpperCase());
