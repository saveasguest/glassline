import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Minus,
  Plus,
  RotateCcw,
  Maximize,
  Columns2,
  PanelLeftClose,
  PanelRightClose,
  Blend,
  Flame,
  GripVertical,
  Image as ImageIcon,
} from "lucide-react";
import type { Evidence } from "./evidence";
export const views = ["Before", "After", "Split", "Wipe", "Diff", "Heatmap"];
const glyphs = [
  PanelLeftClose,
  PanelRightClose,
  Columns2,
  GripVertical,
  Blend,
  Flame,
];
type Props = {
  data: Evidence | null;
  mode: string;
  setMode: (m: string) => void;
  region: number;
  route: string;
  hash: string;
  prior?: string;
  ready: boolean;
  baseline: boolean;
  capture: () => void;
  demo: boolean;
  emptyHistory: boolean;
  exitFocus: () => void;
  pending?: string;
};
export default function Canvas({
  data,
  mode,
  setMode,
  region,
  route,
  hash,
  prior,
  ready,
  baseline,
  capture,
  demo,
  exitFocus,
  pending,
  emptyHistory,
}: Props) {
  const stage = useRef<HTMLDivElement>(null),
    whole = useRef<HTMLElement>(null),
    gesture = useRef<{ x: number; y: number; px: number; py: number } | null>(
      null,
    );
  const [size, setSize] = useState({ w: 1, h: 1 }),
    [fit, setFit] = useState("Fit"),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [wipe, setWipe] = useState(50),
    [moving, setMoving] = useState(false),
    [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const el = stage.current!;
    const ob = new ResizeObserver(() =>
      setSize({ w: el.clientWidth, h: el.clientHeight }),
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  useEffect(() => {
    const f = () => setExpanded(document.fullscreenElement === whole.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const r = data?.review,
    focus = r?.regions[region],
    pair = !!r && (mode === "Split" || !!focus),
    vertical = !!focus && size.w < 470,
    iw = data?.width || 1000,
    ih = data?.height || 620,
    pw = (size.w - (pair && !vertical ? 12 : 0)) / (pair && !vertical ? 2 : 1),
    ph = vertical ? (size.h - 12) / 2 : size.h;
  const previousFocus = useRef<{
    index: number;
    hash: string;
    route: string;
  } | null>(null);
  const focusMotion =
    !!focus ||
    (previousFocus.current?.index !== undefined &&
      previousFocus.current.hash === hash &&
      previousFocus.current.route === route);
  useLayoutEffect(() => {
    previousFocus.current = focus ? { index: region, hash, route } : null;
  }, [focus, region, hash, route]);
  const scale =
    fit === "Actual size"
      ? 1
      : fit === "Fill"
        ? Math.max(pw / iw, ph / ih)
        : Math.min(pw / iw, ph / ih);
  function reset() {
    setFit("Fit");
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }
  useEffect(() => {
    reset();
  }, [route, hash, mode]);
  const fitScale = Math.min(pw / iw, ph / ih);
  const focusScale = focus
    ? Math.min(
        pw / (iw * (focus.w + 0.28)),
        ph / (ih * (focus.h + 0.32)),
        fitScale * 5,
      )
    : scale * zoom;
  const sw = iw * focusScale,
    sh = ih * focusScale;
  function offset(center: number, length: number, available: number) {
    const margin = Math.min(14, available * 0.05);
    return length <= available
      ? 0
      : Math.max(
          -(length - available) / 2 - margin,
          Math.min((length - available) / 2 + margin, (0.5 - center) * length),
        );
  }
  const tx = focus ? offset(focus.x + focus.w / 2, sw, pw) : pan.x * sw;
  const ty = focus ? offset(focus.y + focus.h / 2, sh, ph) : pan.y * sh;
  const kinds = pair
    ? ["before", "after"]
    : [
        !r
          ? "after"
          : mode === "Before"
            ? "before"
            : mode === "Diff"
              ? "diff"
              : "after",
      ];
  const img = (src: string, alt: string) => (
    <img
      key={src}
      className="evidence-img"
      draggable={false}
      src={src}
      alt={alt + " screenshot of " + route}
    />
  );
  return (
    <section
      ref={whole}
      className={"studio-canvas " + (expanded ? "is-full" : "")}
    >
      <div className="canvas-chrome">
        {focus ? (
          <button className="return-view" onClick={exitFocus}>
            ↩ Return to view
          </button>
        ) : (
          <span>
            <span className="live-dot" />{" "}
            {route === "/" ? "Home" : route.slice(1)} <code>{route}</code>
          </span>
        )}
        <div>
          <select
            aria-label="Canvas sizing"
            disabled={!!focus}
            value={fit}
            onChange={(e) => {
              setFit(e.target.value);
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            {["Fit", "Fill", "Actual size"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            disabled={!!focus}
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}
          >
            <Minus />
          </button>
          <code>{Math.round(focusScale * 100)}%</code>
          <button
            disabled={!!focus}
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(8, z * 1.25))}
          >
            <Plus />
          </button>
          <button
            aria-label="Reset view"
            onClick={() => {
              exitFocus();
              reset();
            }}
          >
            <RotateCcw />
          </button>
          <button
            aria-label="Fullscreen canvas"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen();
              else if (expanded) setExpanded(false);
              else if (!whole.current?.requestFullscreen) setExpanded(true);
              else
                whole.current
                  ?.requestFullscreen()
                  .catch(() => setExpanded((v) => !v));
            }}
          >
            <Maximize />
          </button>
        </div>
      </div>
      <div className="stage-wrap">
        {pending && (
          <div role="status" className="pending-capture">
            Loading {pending}
          </div>
        )}
        <div
          className={
            "evidence-stage " +
            (focusMotion ? "focus-motion " : "") +
            (vertical ? "vertical " : "") +
            (moving ? "moving" : "")
          }
          ref={stage}
          onPointerDown={(e) => {
            if (focus || (e.target as HTMLElement).closest("input,button"))
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            gesture.current = {
              x: e.clientX,
              y: e.clientY,
              px: pan.x,
              py: pan.y,
            };
            setMoving(true);
          }}
          onPointerMove={(e) => {
            const g = gesture.current;
            if (g)
              setPan({
                x: g.px + (e.clientX - g.x) / sw,
                y: g.py + (e.clientY - g.y) / sh,
              });
          }}
          onPointerUp={() => {
            gesture.current = null;
            setMoving(false);
          }}
          onPointerCancel={() => {
            gesture.current = null;
            setMoving(false);
          }}
        >
          {data?.image ? (
            kinds.map((kind) => (
              <div className="pane" key={kind}>
                <div
                  className="sheet"
                  style={{
                    width: sw,
                    height: sh,
                    transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                  }}
                >
                  {img(
                    r ? r[kind as "before" | "after" | "diff"] : data.image!,
                    kind,
                  )}
                  {r && !focus && mode === "Wipe" && (
                    <>
                      <div
                        className="wipe-left"
                        style={{ clipPath: `inset(0 ${100 - wipe}% 0 0)` }}
                      >
                        {img(r.before, "before")}
                      </div>
                      <div className="wipe-seam" style={{ left: wipe + "%" }}>
                        <span>‹ ›</span>
                      </div>
                      <input
                        type="range"
                        className="wipe-range"
                        aria-label="Before and after wipe"
                        min="0"
                        max="100"
                        value={wipe}
                        onChange={(e) => setWipe(+e.target.value)}
                      />
                    </>
                  )}
                  {!focus && mode === "Heatmap" && r?.heatmap && (
                    <svg
                      className="heat-field"
                      aria-label="Relative edge-change intensity"
                      viewBox={`0 0 ${r.heatmap.cols} ${r.heatmap.rows}`}
                      preserveAspectRatio="none"
                    >
                      {r.heatmap.values.map((v, j) =>
                        v > 4 ? (
                          <rect
                            key={j}
                            x={j % r.heatmap!.cols}
                            y={Math.floor(j / r.heatmap!.cols)}
                            width="1"
                            height="1"
                            fill={v > 55 ? "#ff732a" : "#ffd870"}
                            opacity={v / 170}
                          />
                        ) : null,
                      )}
                    </svg>
                  )}
                  {(focus || mode === "Heatmap") &&
                    r?.regions.map(
                      (v, j) =>
                        (!focus || region === j) && (
                          <div
                            key={j}
                            className={
                              "zone " + (region === j ? "focused" : "")
                            }
                            style={{
                              left: v.x * 100 + "%",
                              top: v.y * 100 + "%",
                              width: v.w * 100 + "%",
                              height: v.h * 100 + "%",
                            }}
                          >
                            <b>{String(j + 1).padStart(2, "0")}</b>
                          </div>
                        ),
                    )}
                </div>
              </div>
            ))
          ) : (
            <div className="studio-empty">
              <ImageIcon />
              <strong>
                {emptyHistory
                  ? "No commits to review"
                  : ready
                    ? "Capture unavailable"
                    : "Loading capture…"}
              </strong>
              {ready && !demo && !emptyHistory && (
                <button className="btn" onClick={capture}>
                  Capture revisions
                </button>
              )}
            </div>
          )}
        </div>
        <div className="image-tags">
          {data?.image && (
            <>
              <span>
                {baseline
                  ? "BASELINE"
                  : !r
                    ? "CAPTURE"
                    : r && (pair || mode === "Wipe" || mode === "Before")
                      ? "BEFORE"
                      : mode.toUpperCase()}{" "}
                <code>
                  {r && (pair || mode === "Wipe" || mode === "Before")
                    ? prior
                    : hash}
                </code>
              </span>
              {r && (pair || mode === "Wipe") && (
                <span>
                  AFTER <code>{hash}</code>
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <div className="canvas-floor">
        {mode === "Heatmap" && !focus && r && (
          <div className="heat-key">
            Edge change · low <i /> high <small>Relative to this pair</small>
          </div>
        )}
        <span className="capture-size">
          {mode === "Heatmap"
            ? "Edge intensity"
            : data?.image
              ? iw + " × " + ih
              : "—"}
        </span>
        <div className="mode-dock" role="group" aria-label="Comparison mode">
          {views.map((v, j) => {
            const I = glyphs[j];
            return (
              <button
                key={v}
                aria-pressed={(focus ? "Split" : r ? mode : "After") === v}
                onClick={() => setMode(v)}
                disabled={!r && v !== "After"}
              >
                <I size={14} />
                <span>{v}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
