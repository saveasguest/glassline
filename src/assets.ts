// The offline edition supplies a map of local URLs. The server edition uses normal paths.
declare global {
  interface Window {
    glasslineDemoAssets?: Record<string, string>;
  }
}
export function asset(path: string) {
  return window.glasslineDemoAssets?.[path] ?? path;
}
