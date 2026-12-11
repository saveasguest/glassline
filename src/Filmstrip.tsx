import { useRef, useEffect, useState, useLayoutEffect } from "react";
import {
  Film,
  Rewind,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RefreshCw,
  GitBranch,
} from "lucide-react";
import type { Project } from "./model";
type Props = {
  p: Project;
  i: number;
  images: (string | null)[];
  select: (i: number) => void;
  shown: number;
  ready: boolean;
  refresh: () => void;
  presentation: boolean;
};
export default function Filmstrip({
  p,
  i,
  images,
  select,
  shown,
  ready,
  refresh,
  presentation,
}: Props) {
  const [play, setPlay] = useState<0 | 1 | -1>(0),
    [speed, setSpeed] = useState(1);
  const knob = useRef<HTMLDivElement>(null),
    range = useRef<HTMLInputElement>(null),
    strip = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const centers = useRef<number[]>([]),
    physical = useRef(i),
    last = useRef(i),
    active = useRef(false),
    dragFrame = useRef(0),
    pointerX = useRef(0);
  const n = p.commits.length;
  function place(value: number, settle = false) {
    const points = centers.current,
      el = knob.current;
    if (!points.length || !el) return;
    value = Math.max(0, Math.min(points.length - 1, value));
    physical.current = value;
    const left = Math.floor(value),
      right = Math.ceil(value);
    const x = points[left] + (points[right] - points[left]) * (value - left);
    el.dataset.drag = settle ? "off" : "on";
    el.style.left = x + "px";
    if (range.current) range.current.value = String(value);
  }
  function measure() {
    if (!strip.current) return;
    const origin = strip.current.getBoundingClientRect().left;
    centers.current = Array.from(strip.current.children, (card) => {
      const rect = card.getBoundingClientRect();
      return rect.left + rect.width / 2 - origin;
    });
    place(physical.current);
  }
  function reveal(index: number) {
    const el = scroll.current,
      item = strip.current?.children[index] as HTMLElement | undefined;
    if (!el || !item) return;
    const x = item.offsetLeft;
    if (x < el.scrollLeft) el.scrollLeft = x;
    else if (x + item.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = x + item.offsetWidth - el.clientWidth;
  }
  useLayoutEffect(() => {
    measure();
    const ob = new ResizeObserver(() => {
      measure();
      if (!active.current) reveal(last.current);
    });
    if (strip.current) ob.observe(strip.current);
    if (scroll.current) ob.observe(scroll.current);
    return () => ob.disconnect();
  }, [n]);
  useLayoutEffect(() => {
    last.current = i;
    if (!active.current) {
      place(i, true);
      reveal(i);
    }
  }, [i, n]);
  useEffect(() => () => cancelAnimationFrame(dragFrame.current), []);
  useEffect(() => {
    setPlay(0);
  }, [images]);
  function selectAt(v: number) {
    const target = Math.round(v);
    if (target !== last.current && target >= 0 && target < n) {
      last.current = target;
      select(target);
    }
  }
  function followPointer() {
    const points = centers.current,
      rail = range.current,
      el = scroll.current;
    if (!active.current || !points.length || !rail || !el) return;
    const rect = el.getBoundingClientRect(),
      pointer = pointerX.current;
    const delta =
      pointer < rect.left + 14 ? -12 : pointer > rect.right - 14 ? 12 : 0;
    if (delta) el.scrollLeft += delta;
    const x = pointer - rail.getBoundingClientRect().left;
    let upper = points.findIndex((c) => c >= x);
    const value =
      upper < 0
        ? points.length - 1
        : upper === 0
          ? 0
          : upper -
            1 +
            (x - points[upper - 1]) / (points[upper] - points[upper - 1]);
    place(value);
    selectAt(value);
    if (delta && el.scrollWidth > el.clientWidth)
      dragFrame.current = requestAnimationFrame(followPointer);
  }
  function endDrag() {
    if (!active.current) return;
    cancelAnimationFrame(dragFrame.current);
    active.current = false;
    place(last.current, true);
    reveal(last.current);
  }
  useEffect(() => {
    if (!play || !ready || active.current) return;
    let next = i + play;
    while (next >= 0 && next < n && !images[next]) next += play;
    if (next < 0 || next >= n) {
      setPlay(0);
      place(i, true);
      return;
    }
    const from = physical.current,
      t0 = performance.now(),
      duration =
        (1100 / speed) *
        Math.min(1, Math.abs(next - from) / Math.abs(next - i));
    let id = 0;
    const tick = (now: number) => {
      if (active.current) return;
      const t = Math.min(1, (now - t0) / Math.max(1, duration));
      place(from + (next - from) * t);
      if (t < 1) id = requestAnimationFrame(tick);
      else selectAt(next);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [play, speed, i, n, images, ready, select]);
  function start(dir: 1 | -1) {
    if (play === dir) {
      setPlay(0);
      place(i, true);
      return;
    }
    if (!images.some(Boolean)) return;
    if (!images.some((s, k) => s && (k - i) * dir > 0))
      select(
        dir === 1
          ? images.findIndex(Boolean)
          : images.map(Boolean).lastIndexOf(true),
      );
    setPlay(dir);
  }
  return (
    <section className={"film " + (presentation ? "present-film" : "")}>
      <div className="film-head">
        <h2>
          <Film size={16} />
          Commit filmstrip{" "}
          <code>{String(p.commits.length).padStart(2, "0")}</code>
        </h2>
        <div className="transport">
          <button
            aria-label="Previous commit"
            disabled={i <= 0}
            onClick={() => {
              setPlay(0);
              select(i - 1);
            }}
          >
            <SkipBack />
          </button>
          <button
            disabled={n <= 1}
            aria-label="Reverse playback"
            aria-pressed={play === -1}
            onClick={() => start(-1)}
          >
            <Rewind />
          </button>
          <button
            className="play"
            disabled={n <= 1}
            aria-label={play ? "Pause playback" : "Play commits"}
            onClick={() => {
              if (play) {
                setPlay(0);
                place(i, true);
              } else start(1);
            }}
          >
            {play ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Next commit"
            disabled={i >= images.length - 1}
            onClick={() => {
              setPlay(0);
              select(i + 1);
            }}
          >
            <SkipForward />
          </button>
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[0.5, 1, 2, 4].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
        <div className="film-meta">
          <GitBranch size={13} />
          {p.branch}
          <button aria-label="Refresh history" onClick={refresh}>
            <RefreshCw size={13} />
          </button>
        </div>
      </div>
      <div className="film-scroll" ref={scroll}>
        <div
          className="film-bed"
          style={{
            minWidth: n
              ? `calc(${n} * var(--frame-min) + ${Math.max(0, n - 1) * 8}px)`
              : undefined,
          }}
        >
          <div className="scrub-line">
            {!!n && <div className="film-knob" aria-hidden="true" ref={knob} />}
            <input
              ref={range}
              aria-label="Review commit"
              aria-valuetext={p.commits[i]?.title || "No revisions"}
              type="range"
              min="0"
              max={Math.max(1, n - 1)}
              step=".001"
              disabled={n <= 1}
              defaultValue={Math.max(0, i)}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.focus();
                e.currentTarget.setPointerCapture(e.pointerId);
                setPlay(0);
                active.current = true;
                pointerX.current = e.clientX;
                followPointer();
              }}
              onPointerMove={(e) => {
                if (!active.current) return;
                pointerX.current = e.clientX;
                cancelAnimationFrame(dragFrame.current);
                followPointer();
              }}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={endDrag}
              onKeyDown={(e) => {
                const n = {
                  ArrowLeft: i - 1,
                  ArrowDown: i - 1,
                  ArrowRight: i + 1,
                  ArrowUp: i + 1,
                  Home: 0,
                  End: images.length - 1,
                }[e.key];
                if (n !== undefined) {
                  e.preventDefault();
                  setPlay(0);
                  select(Math.max(0, Math.min(images.length - 1, n)));
                }
              }}
              onInput={(e) => {
                if (!active.current) {
                  setPlay(0);
                  selectAt(+e.currentTarget.value);
                }
              }}
            />
          </div>
          <div className="frames" ref={strip}>
            {p.commits.map((c, j) => (
              <button
                key={c.hash}
                aria-pressed={j === shown}
                data-pending={(j === i && shown !== i) || undefined}
                onClick={() => {
                  setPlay(0);
                  select(j);
                }}
              >
                <span className="thumb">
                  {images[j] ? (
                    <img src={images[j]!} alt="" />
                  ) : (
                    <span>Uncaptured</span>
                  )}
                  <b>{String(j + 1).padStart(2, "0")}</b>
                </span>
                <span className="frame-text">
                  <strong>{c.title}</strong>
                  <small>
                    {c.hash.slice(0, 7)} ·{" "}
                    {new Date(c.date).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: p.id === "demo" ? "UTC" : undefined,
                    })}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
