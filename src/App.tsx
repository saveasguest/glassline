import { regionContext } from "./regions";
import { asset } from "./assets";
import { useEffect, useRef, useState } from "react";
import {
  Layers3,
  Sparkles,
  ChevronDown,
  ChevronRight,
  GitBranch,
  GitCommitHorizontal,
  FolderGit2,
  Plus,
  Monitor,
  House,
  LayoutGrid,
  Package,
  Info,
  SlidersHorizontal,
  ArrowUpRight,
  Command,
  PanelLeftClose,
  Braces,
  FileCode2,
  X,
  Copy,
  Download,
  Settings2,
  Camera,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { demo } from "./demo";
import { routeName, type Project, type Review } from "./model";
import { bundle } from "./export";
import Canvas, { views } from "./Canvas";
import Filmstrip from "./Filmstrip";
import { loadEvidence, clearEvidence, type Evidence } from "./evidence";
import { exportReview } from "./portable";
import "./style.css";
import "./glass.css";
import "./aqua.css";
const icons = [House, LayoutGrid, Package, Info];
const short = (s: string) => s.slice(0, 7);
async function api(path: string, body?: unknown) {
  if (window.glasslineDemoAssets) {
    if (path === "projects" && !body) return [];
    throw Error("Connecting a repository requires the locally served edition.");
  }
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-glassline-request": "local",
          },
          body: JSON.stringify(body),
        }
      : {},
  );
  const v = await r.json();
  if (!r.ok) throw Error(v.error);
  return v;
}
function Btn({
  icon: I,
  label,
  onClick,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="iconbtn"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <I size={15} />
    </button>
  );
}
export default function App() {
  const [projects, setProjects] = useState<Project[]>([demo]),
    [id, setId] = useState(localStorage.getItem("gl-project") || "demo"),
    [route, setRoute] = useState("/"),
    [index, setIndex] = useState(3),
    [mode, setMode] = useState("Wipe"),
    [dock, setDock] = useState(innerWidth > 1150),
    [inspect, setInspect] = useState(innerWidth > 900),
    [images, setImages] = useState<(string | null)[]>([]),
    [evidence, setEvidence] = useState<Evidence | null>(null),
    [review, setReview] = useState<Review | null>(null),
    [modal, finishModal] = useState(""),
    [closing, setClosing] = useState(false),
    [tab, setTab] = useState("Regions"),
    [region, setRegion] = useState(-1),
    [busy, setBusy] = useState(""),
    [msg, setMsg] = useState(""),
    [count, setCount] = useState(0),
    [full, setFull] = useState(false),
    [picker, setPicker] = useState(false),
    [format, setFormat] = useState("Markdown"),
    [err, setErr] = useState(""),
    [repo, setRepo] = useState(""),
    [base, setBase] = useState("http://localhost:5173"),
    [paths, setPaths] = useState("/"),
    [captureMode, setCaptureMode] = useState("revision");
  const p = projects.find((p) => p.id === id) || demo,
    i = Math.min(index, p.commits.length - 1),
    c = p.commits[i] ?? {
      hash: "",
      title: "No revisions",
      author: "",
      date: "",
      files: [],
    },
    prev = p.commits[i - 1],
    isDemo = p.id === "demo",
    [ornaments, setOrnaments] = useState(
      () => localStorage.getItem("gl-ornaments") !== "off",
    ),
    dialogRef = useRef<HTMLDivElement>(null),
    [readyKey, setReadyKey] = useState("");
  function setModal(name: string) {
    if (name || matchMedia("(prefers-reduced-motion:reduce)").matches) {
      finishModal(name);
      setClosing(false);
      return;
    }
    setClosing(true);
    setTimeout(() => {
      finishModal("");
      setClosing(false);
    }, 120);
  }
  const select = (pr: Project) => {
    setId(pr.id);
    localStorage.setItem("gl-project", pr.id);
    setIndex(pr.id === "demo" ? 3 : pr.commits.length - 1);
    setRoute(pr.routes[0]);
    setPicker(false);
    if (innerWidth < 750) setDock(false);
  };
  useEffect(() => {
    api("projects")
      .then((ps) => {
        setProjects([demo, ...ps]);
        const found = ps.find(
          (x: Project) => x.id === localStorage.getItem("gl-project"),
        );
        if (found) select(found);
      })
      .catch((e) => setMsg(e.message));
  }, []);
  const imageKey = p.id + "|" + route + "|" + count;
  const selectedKey = imageKey + "|" + c.hash;
  const loaded = readyKey === selectedKey;
  const [shown, setShown] = useState<{
    route: string;
    hash: string;
    prior?: string;
    project: string;
  } | null>(null);
  const displayed =
    shown?.project === p.id
      ? p.commits.findIndex((v) => v.hash === shown.hash)
      : -1;
  const [imageSource, setImageSource] = useState("");
  useEffect(() => {
    let live = true;
    setReadyKey("");
    setReview(null);
    const catalog = isDemo
      ? Promise.resolve(
          p.commits.map((c) =>
            asset("/demo/" + c.hash + "-" + p.routes.indexOf(route) + ".png"),
          ),
        )
      : api("captures/" + p.id + "?" + new URLSearchParams({ route }));
    catalog
      .then((items) => {
        if (live) {
          setImages(items);
          setImageSource(imageKey);
        }
      })
      .catch((e) => {
        if (live) {
          setMsg(e.message);
          setImages(p.commits.map(() => null));
          setImageSource(imageKey);
        }
      });
    return () => {
      live = false;
    };
  }, [imageKey, p]);
  useEffect(() => {
    if (imageSource !== imageKey) return;
    if (i < 0) {
      setEvidence(null);
      setShown(null);
      setReview(null);
      setReadyKey(selectedKey);
      return;
    }
    let live = true;
    setReadyKey("");
    setRegion(-1);
    const task = loadEvidence(p, route, i, images);
    task
      .then((e) => {
        if (live) {
          setShown({ route, hash: c.hash, prior: prev?.hash, project: p.id });
          setEvidence(e);
          setReview(e.review);
        }
      })
      .catch((e) => {
        if (live) {
          setReview(null);
          setEvidence(null);
          setShown(null);
          setMsg(e.message);
        }
      })
      .finally(() => {
        if (live) setReadyKey(selectedKey);
      });
    const timer = setTimeout(() => {
      for (const j of [i - 1, i + 1])
        if (images[j]) loadEvidence(p, route, j, images).catch(() => {});
    }, 100);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [imageSource, imageKey, i, images, p]);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => setMsg(""), 4200);
      return () => clearTimeout(t);
    }
  }, [msg]);
  function open(name: string) {
    setErr("");
    setPicker(false);
    setModal(name);
    if (name === "settings") {
      setRepo(p.repo);
      setBase(p.base);
      setPaths(p.routes.join("\n"));
    } else if (name === "add") {
      setRepo("");
      setBase("http://localhost:5173");
      setPaths("/");
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!busy && modal) setModal("");
        setFull(false);
        if (innerWidth < 750) setDock(false);
        setPicker(false);
        return;
      }
      if ((e.target as HTMLElement).matches("input,textarea,select") || modal)
        return;
      if (e.key === "ArrowLeft") setIndex(Math.max(0, i - 1));
      if (e.key === "ArrowRight")
        setIndex(Math.min(p.commits.length - 1, i + 1));
      if ("123456".includes(e.key) && e.key.length === 1)
        setMode(views[+e.key - 1]);
      if (e.key === "?") open("keys");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [i, p, modal, busy]);
  async function work(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
      setMsg((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function refresh() {
    await work("Refreshing", async () => {
      if (!isDemo) {
        const updated = await api("refresh/" + p.id, {});
        setProjects((ps) => ps.map((x) => (x.id === p.id ? updated : x)));
        setIndex(
          Math.max(
            0,
            updated.commits.findIndex((x: any) => x.hash === c.hash),
          ),
        );
      }
      clearEvidence();
      setCount((x) => x + 1);
      setMsg("Commit history is up to date");
    });
  }
  const selection = {
    width: evidence?.width || 0,
    height: evidence?.height || 0,
    index: region,
  };
  const b = bundle(p, i, route, review, selection),
    exportText =
      format === "JSON"
        ? JSON.stringify(b, null, 2)
        : "# " +
          p.name +
          " · UI review\n\n" +
          b.summary +
          "\n\nRoute: " +
          b.route +
          "\nCommit: " +
          c.hash +
          "\nPrevious: " +
          (prev?.hash || "—") +
          "\n\n## Changed files\n" +
          b.changedFiles.map((f) => "- " + f).join("\n") +
          "\n\n## Captures\n" +
          Object.entries(b.screenshots)
            .map(([k, v]) => "- " + k + ": " + (v || "unavailable"))
            .join("\n") +
          "\n\n## Changed regions\n" +
          b.regions
            .map((r) => "- " + r.label + " (" + r.percent + "% of viewport)")
            .join("\n");
  const time = (s: string) =>
    new Date(s).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: isDemo ? "UTC" : undefined,
    });
  useEffect(() => {
    if (!modal) return;
    const prev = document.activeElement as HTMLElement;
    const dialog = dialogRef.current;
    const inputs = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)",
        ) || [],
      );
    inputs()[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const els = inputs(),
        first = els[0],
        last = els.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      prev?.focus();
    };
  }, [modal]);
  return (
    <div
      className={
        "aqua-workspace " +
        (dock ? "dock-open " : "") +
        (inspect ? "inspect-open " : "") +
        (full ? "presentation" : "")
      }
      data-ornaments={ornaments ? "on" : "off"}
    >
      <header className="studio-top">
        <div className="studio-brand">
          <img alt="" src={asset("/assets/glass/generated/stack.webp")} />
          GLASSLINE
        </div>
        <span className="top-rule" />
        <button
          className="project-pick"
          aria-expanded={picker}
          onClick={() => setPicker(!picker)}
        >
          <FolderGit2 size={15} />
          {p.name}
          <ChevronDown size={13} />
        </button>
        {isDemo && <span className="demo-flag">Demo</span>}
        {picker && (
          <div className="studio-picker">
            {projects.map((pr) => (
              <button key={pr.id} onClick={() => select(pr)}>
                {pr.name}
              </button>
            ))}
            <button onClick={() => open("add")}>
              <Plus size={14} /> Connect repository
            </button>
          </div>
        )}
        <div className="top-end">
          <span className="session">
            <i />
            Local session
          </span>
          <button
            title="Toggle decorative glass"
            aria-label="Decorative glass overlays"
            aria-pressed={ornaments}
            onClick={() => {
              localStorage.setItem("gl-ornaments", ornaments ? "off" : "on");
              setOrnaments(!ornaments);
            }}
          >
            <Sparkles size={15} />
          </button>
          <button
            className="export-aqua"
            data-export-key={loaded && review ? selectedKey : undefined}
            disabled={!loaded || !review}
            onClick={() => open("export")}
          >
            <Braces size={14} />
            Export review <ArrowUpRight size={13} />
          </button>
        </div>
      </header>
      <aside className="studio-nav">
        <button
          className="dock-toggle"
          aria-label={dock ? "Collapse navigation" : "Expand navigation"}
          aria-expanded={dock}
          onClick={() => setDock(!dock)}
        >
          <PanelLeftClose size={17} />
          <span>Workspace</span>
        </button>
        <div className="nav-label">Routes</div>
        {p.routes.map((v, j) => {
          const I = icons[j % 4];
          return (
            <button
              className="nav-item"
              key={v}
              title={routeName(v)}
              aria-label={routeName(v) + " route"}
              aria-current={route === v ? "page" : undefined}
              onClick={() => {
                setRoute(v);
                if (innerWidth < 750) setDock(false);
              }}
            >
              <I />
              <span>{routeName(v)}</span>
            </button>
          );
        })}
        <div className="nav-bottom">
          <button
            title="Connect repository"
            aria-label="Connect repository"
            onClick={() => open("add")}
          >
            <Plus />
            <span>Connect repo</span>
          </button>
          <button
            title="Project settings"
            aria-label="Project settings"
            onClick={() => open("settings")}
          >
            <Settings2 />
            <span>Settings</span>
          </button>
          <button
            title="Keyboard shortcuts"
            aria-label="Keyboard shortcuts"
            onClick={() => open("keys")}
          >
            <Command />
            <span>Shortcuts</span>
          </button>
        </div>
      </aside>
      <main
        className="studio-main"
        data-target={selectedKey}
        data-display={shown ? shown.route + "|" + shown.hash : undefined}
      >
        <div className="studio-head">
          <div className="route-heading">
            <h1>{routeName(route)}</h1>
            <code>{route}</code>
            <span className="revision-pair">
              {prev
                ? short(prev.hash) + " → "
                : c.hash
                  ? "Baseline · "
                  : "No revisions"}
              {short(c.hash)}
            </span>
          </div>
          <div className="head-tools">
            <button
              aria-label="Presentation mode"
              aria-pressed={full}
              onClick={() => setFull(!full)}
            >
              <Monitor size={15} />
              <span>{full ? "Exit replay" : "Present"}</span>
            </button>
            <button
              aria-label="Toggle inspector"
              aria-expanded={inspect}
              onClick={() => setInspect(!inspect)}
            >
              <SlidersHorizontal size={15} />
              <span>Inspector</span>
            </button>
          </div>
        </div>
        <div className="viewer-layout">
          <Canvas
            data={evidence}
            mode={mode}
            setMode={(v) => {
              setRegion(-1);
              setMode(v);
            }}
            region={region}
            exitFocus={() => setRegion(-1)}
            pending={!loaded ? short(c.hash) : undefined}
            route={shown?.route ?? route}
            hash={short(shown?.hash ?? c.hash)}
            prior={shown?.prior && short(shown.prior)}
            ready={loaded}
            baseline={!shown?.prior}
            emptyHistory={!p.commits.length}
            capture={() => open("capture")}
            demo={isDemo}
          />
          {inspect && !full && (
            <aside className="studio-inspector">
              <h2>
                <SlidersHorizontal size={16} /> Inspector{" "}
                <button
                  aria-label="Close inspector"
                  onClick={() => setInspect(false)}
                >
                  <X size={14} />
                </button>
              </h2>
              <div className="inspect-section">
                <div className="label">Revision comparison</div>
                <span className="revision-hash">
                  {route} · {prev ? short(prev.hash) + " → " : ""}
                  {short(c.hash)}
                </span>
                <h3>{c.title}</h3>
                <p>
                  {isDemo ? "Demo history" : c.author}
                  {c.date ? " · " + time(c.date) : ""}
                </p>
              </div>
              <div className="side-tabs">
                {["Regions", "Files"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === tab}
                    onClick={() => setTab(t)}
                  >
                    {t}{" "}
                    <small>
                      {t === "Files"
                        ? c.files.length
                        : loaded
                          ? review?.regions.length || 0
                          : 0}
                    </small>
                  </button>
                ))}
              </div>
              <div className="inspector-list">
                {tab === "Regions" ? (
                  <>
                    <div className="label">Changed regions</div>
                    {loaded && review?.regions.length ? (
                      review.regions.map((r, j) => (
                        <button
                          key={j}
                          className="region-item"
                          aria-pressed={region === j}
                          onClick={() => {
                            setRegion(region === j ? -1 : j);
                            if (innerWidth < 750) setInspect(false);
                          }}
                        >
                          <code>{String(j + 1).padStart(2, "0")}</code>
                          <span>
                            {r.label}
                            <small>
                              {regionContext(
                                r,
                                selection.width,
                                selection.height,
                              )}
                            </small>
                          </span>
                          <ChevronRight size={13} />
                        </button>
                      ))
                    ) : (
                      <p>
                        {!loaded
                          ? "Loading…"
                          : !evidence?.image
                            ? "Capture this revision to inspect it."
                            : !prev
                              ? "The first capture establishes the baseline."
                              : !review
                                ? "Capture both revisions to compare."
                                : (review.changedPixels ?? review.percent)
                                  ? "Changes detected outside assigned regions."
                                  : "No pixel changes detected."}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="label">
                      {isDemo ? "Fixture file list" : "Commit file changes"}
                    </div>
                    {c.files.map((f) => (
                      <p className="file-item" key={f}>
                        <FileCode2 size={13} />
                        {f}
                      </p>
                    ))}
                  </>
                )}
              </div>
              <div className="inspect-section">
                <div className="label">Visual change</div>
                <div className="big-stat">
                  {loaded && review
                    ? review.changedPixels && review.percent === 0
                      ? "<0.01"
                      : review.percent.toFixed(2)
                    : "—"}
                  {review && loaded && <small>%</small>}
                </div>
                <p>
                  {!loaded
                    ? "Loading comparison"
                    : !evidence?.image
                      ? "Capture unavailable"
                      : !prev
                        ? "Baseline revision"
                        : review
                          ? "Changed pixels in viewport"
                          : "Comparison unavailable"}
                </p>
              </div>
              <button
                className="capture-action"
                disabled={!p.commits.length}
                onClick={() => open(isDemo ? "captures" : "capture")}
              >
                <Camera size={15} />
                {isDemo ? "Capture details" : "Capture revisions"}
                <ChevronRight size={13} />
              </button>
            </aside>
          )}
        </div>
        <Filmstrip
          p={p}
          shown={displayed}
          i={i}
          images={images}
          select={setIndex}
          ready={loaded && !modal}
          refresh={refresh}
          presentation={full}
        />
        <footer className="studio-status">
          <span>
            <i /> {isDemo ? "Seeded demo" : "Local repository"}
          </span>
          <span>
            <GitBranch size={12} />
            {p.branch}
          </span>
          <span>
            GLASSLINE <code>2.1</code>
          </span>
        </footer>
      </main>
      {msg && (
        <div role="status" className="toast">
          {msg}
          <button onClick={() => setMsg("")}>
            <X size={13} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className={"backdrop " + (closing ? "closing" : "")}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setModal("");
          }}
        >
          <div
            className="dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={modal}
          >
            <div className="row">
              <h2>
                {
                  {
                    add: "Connect repository",
                    settings: "Project settings",
                    keys: "Keyboard shortcuts",
                    export: "Export context",
                    capture: "Capture revisions",
                    captures: "Capture details",
                  }[modal]
                }
              </h2>
              <Btn
                icon={X}
                label="Close dialog"
                disabled={!!busy}
                onClick={() => setModal("")}
              />
            </div>
            {(modal === "add" || modal === "settings") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  work("Saving project", async () => {
                    const pr = await api("projects", {
                      repo,
                      base,
                      routes: paths
                        .split(/[\n,]/)
                        .map((x) => x.trim())
                        .filter(Boolean),
                    });
                    setProjects((ps) => [
                      ...ps.filter((x) => x.id !== pr.id),
                      pr,
                    ]);
                    select(pr);
                    setModal("");
                    setMsg("Repository connected");
                  });
                }}
              >
                <label>
                  Local repository path
                  <input
                    required
                    value={repo}
                    disabled={modal === "settings" && isDemo}
                    onChange={(e) => setRepo(e.target.value)}
                    placeholder="/Users/you/projects/storefront"
                  />
                </label>
                <label>
                  Dev server URL
                  <input
                    required
                    type="url"
                    disabled={modal === "settings" && isDemo}
                    value={base}
                    onChange={(e) => setBase(e.target.value)}
                  />
                </label>
                <label>
                  Routes <small>One per line</small>
                  <textarea
                    disabled={modal === "settings" && isDemo}
                    rows={4}
                    value={paths}
                    onChange={(e) => setPaths(e.target.value)}
                  />
                </label>
                {modal === "settings" && isDemo ? (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => open("add")}
                  >
                    Connect your repository <Plus size={15} />
                  </button>
                ) : (
                  <button className="primary" disabled={!!busy}>
                    {busy || "Save project"}
                  </button>
                )}
              </form>
            )}
            {modal === "keys" && (
              <div className="keylist">
                {[
                  ["Previous / next commit", "← →"],
                  ["Switch viewer mode", "1 – 6"],
                  ["Close dialog or expanded view", "Esc"],
                  ["Show shortcuts", "?"],
                ].map(([a, b]) => (
                  <p key={a}>
                    {a}
                    <kbd>{b}</kbd>
                  </p>
                ))}
              </div>
            )}
            {modal === "export" && (
              <>
                <p className="muted">
                  Package this route and commit for your coding agent.
                </p>
                <div className="tabs">
                  {["Markdown", "JSON"].map((f) => (
                    <button
                      className={format === f ? "on" : ""}
                      onClick={() => setFormat(f)}
                      key={f}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <pre>{exportText}</pre>
                <div className="dialogactions">
                  <button
                    className="btn"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(exportText)
                        .then(() => setMsg("Context copied"))
                        .catch(() => setMsg("Use Download to save context"))
                    }
                  >
                    <Copy size={14} />
                    Copy
                  </button>
                  <button
                    className="primary"
                    disabled={!!busy || !review || !loaded}
                    onClick={() =>
                      work("Packaging…", async () => {
                        if (!review) return;
                        await exportReview(p, i, route, review, selection);
                        setMsg("Review ZIP exported");
                        setModal("");
                      })
                    }
                  >
                    <Download size={14} />
                    {busy || "Download ZIP"}
                  </button>
                </div>
              </>
            )}
            {modal === "captures" && (
              <div className="details">
                <p>Seeded Playwright captures of Forma Supply.</p>
                {[
                  ["Route", route],
                  ["Viewport", "1200 × 620"],
                  ["Before", prev?.hash || "—"],
                  ["After", c.hash],
                  ["Region source", "Fixture / image-space annotations"],
                  [
                    "Changed pixels",
                    review ? review.percent + "%" : "No comparison",
                  ],
                ].map(([k, v]) => (
                  <p key={k}>
                    {k}
                    <code>{v}</code>
                  </p>
                ))}
              </div>
            )}
            {modal === "capture" && (
              <>
                <p className="muted">
                  Capture the configured routes for {p.name}.
                </p>
                <label>
                  Capture source
                  <select
                    value={captureMode}
                    onChange={(e) => setCaptureMode(e.target.value)}
                  >
                    <option value="revision">
                      Selected commit pair · Vite app
                    </option>
                    <option value="live">
                      Running dev server · current HEAD
                    </option>
                  </select>
                </label>
                <p className="muted">
                  {captureMode === "revision"
                    ? "Runs the selected revisions in temporary git worktrees using the repository’s installed dependencies."
                    : "Point the dev server at a clean checkout of the current HEAD before capturing."}
                </p>
                <button
                  className="primary"
                  disabled={!!busy}
                  onClick={() =>
                    work("Capturing routes…", async () => {
                      if (captureMode === "revision") {
                        for (const commit of [prev, c].filter(Boolean))
                          await api("capture/" + p.id, {
                            mode: "revision",
                            hash: commit.hash,
                          });
                      } else await api("capture/" + p.id, { mode: "live" });
                      clearEvidence();
                      setCount((x) => x + 1);
                      setModal("");
                      setMsg("Captures saved to disk");
                    })
                  }
                >
                  <Camera size={14} />
                  {busy || "Start capture"}
                </button>
              </>
            )}
            {err && (
              <p role="alert" className="error">
                {err}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
