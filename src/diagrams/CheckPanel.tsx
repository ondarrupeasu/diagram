import { useDeferredValue, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useReactFlow } from "@xyflow/react";
import { useSchematicStore } from "../store";
import { connectorLabel, signalLabel } from "../typeRegistry";
import { NETWORK_SIGNAL_TYPES } from "../connectorTypes";
import { check, signalFlow, type Issue, type Severity } from "./rules";
import { fill, LANGS, LONG_FIX, TEXTS, type Lang } from "./texts";
import { insertConverter } from "./insertConverter";
import { useCheck } from "./state";

const COLORS: Record<Severity, string> = { error: "#e5484d", warn: "#f5a524", info: "#8b95a5" };

/** Por debajo de 1024 px el panel sale abajo, sobre el 45 % de la pantalla: el esquema se encaja en lo que queda libre. */
const isNarrow = () => window.innerWidth < 1024;
const SHEET = 0.45;
const freeArea = (margin: number) => (isNarrow()
  ? { top: "24px", x: "16px", bottom: `${Math.round(window.innerHeight * SHEET) + 24}px` } as const
  : margin);

/** La explicación recién abierta, a la vista aunque el aviso esté al final de la lista. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

/** Botones de la barra superior. */
export function CheckButton() {
  const { open, setOpen, flowOn, setFlowOn, lang } = useCheck();
  return (
    <>
    <button
      onClick={() => setFlowOn(!flowOn)}
      aria-pressed={flowOn}
      title={TEXTS[lang].ui.flowHint}
      className={`px-2 sm:px-3 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${flowOn ? "border-blue-600 bg-blue-600 text-white" : "border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]"}`}
    >
      ⇢ {TEXTS[lang].ui.flow}
    </button>
    <button
      onClick={() => setOpen(!open)}
      aria-pressed={open}
      className="px-2 sm:px-3 py-1 text-xs font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
    >
      ✓ {TEXTS[lang].ui.check}
    </button>
    </>
  );
}

export default function CheckPanel() {
  const open = useCheck((s) => s.open), flowOn = useCheck((s) => s.flowOn);
  return (
    <>
      {flowOn && <FlowDriver />}
      {open && <OpenPanel />}
    </>
  );
}

/** El dibujo actual, sin frenar el arrastre de equipos. */
function useDrawing() {
  const nodes = useDeferredValue(useSchematicStore((s) => s.nodes));
  const edges = useDeferredValue(useSchematicStore((s) => s.edges));
  const roomDistances = useSchematicStore((s) => s.roomDistances);
  const distanceSettings = useSchematicStore((s) => s.distanceSettings);
  const format = useCheck((s) => s.format);
  return useMemo(() => ({ nodes, edges, format, roomDistances, distanceSettings }), [nodes, edges, format, roomDistances, distanceSettings]);
}

function FlowDriver() {
  const drawing = useDrawing();
  const [capturing, setCapturing] = useState(false);
  // Al exportar (PNG, SVG, PDF) los puntos se quitan del dibujo: ocultarlos no basta, la copia sale con manchas negras.
  useEffect(() => {
    const root = document.documentElement, attr = "data-export-capturing";
    const watch = new MutationObserver(() => setCapturing(root.hasAttribute(attr)));
    watch.observe(root, { attributeFilter: [attr] });
    return () => watch.disconnect();
  }, []);
  useEffect(() => useCheck.setState({ flow: capturing ? new Map() : signalFlow(drawing) }), [drawing, capturing]);
  return null;
}

function issueTexts(issue: Issue, lang: Lang): [string, string, string] {
  const t = TEXTS[lang], a = issue.args, sig = String(a.sig ?? "");
  const signal = (v: unknown) => t.signals[String(v)] ?? signalLabel(String(v));
  const longKind = sig === "sdi" || sig === "hdmi" || sig === "usb" ? sig : NETWORK_SIGNAL_TYPES.has(sig) ? "network" : "other";
  const args = {
    ...a,
    ...(a.sa ? { sa: signal(a.sa), sb: signal(a.sb) } : {}),
    ...(a.ca ? { ca: connectorLabel(String(a.ca)), cb: connectorLabel(String(a.cb)) } : {}),
    longfix: LONG_FIX[lang][longKind],
  };
  return t.issues[issue.code].map((s) => fill(s, args)) as [string, string, string];
}

function OpenPanel() {
  const { lang, format, setLang, setFormat, setOpen } = useCheck();
  const drawing = useDrawing();
  const [openId, setOpenId] = useState<string | null>(null);
  const rf = useReactFlow();
  const t = TEXTS[lang].ui;

  const issues = useMemo(() => check(drawing), [drawing]);
  const faults = issues.filter((i) => i.severity !== "info").length;
  const empty = !drawing.nodes.some((n) => n.type === "device");

  useEffect(() => {
    if (!isNarrow() && !window.matchMedia("(pointer: coarse)").matches) return;
    // El lienzo cambia de tamaño al abrirse el panel: se encaja cuando ya lo sabe.
    const id = setTimeout(() => void rf.fitView({ duration: 300, padding: freeArea(0.1) }), 100);
    return () => clearTimeout(id);
  }, [rf]);

  const show = (issue: Issue) => {
    const s = useSchematicStore.getState(), ids = new Set(issue.edgeIds);
    const focus = new Set(issue.nodeIds);
    for (const e of s.edges) if (ids.has(e.id)) { focus.add(e.source); focus.add(e.target); }
    useSchematicStore.setState({
      nodes: s.nodes.map((n) => ({ ...n, selected: issue.nodeIds.includes(n.id) })),
      edges: s.edges.map((e) => ({ ...e, selected: ids.has(e.id) })),
    });
    void rf.fitView({ nodes: [...focus].map((id) => ({ id })), duration: 300, padding: freeArea(0.25), maxZoom: 1.2 });
  };
  const toggle = (issue: Issue) => {
    if (openId === issue.id) return setOpenId(null);
    setOpenId(issue.id);
    show(issue);
  };
  const fix = async (issue: Issue) => {
    if (!(await insertConverter(issue.fix!, format))) useSchematicStore.getState().addToast(t.fixFailed, "error");
    else setOpenId(null);
  };

  const group = (severity: Severity, title: string) => {
    const list = issues.filter((i) => i.severity === severity);
    if (!list.length) return null;
    return (
      <section key={severity} className="mb-3">
        <h3 className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{title} · {list.length}</h3>
        {list.map((issue) => {
          const [what, why, how] = issueTexts(issue, lang), isOpen = openId === issue.id;
          return (
            <div key={issue.id} className="mx-2 mb-1 rounded border border-[var(--color-border)]" style={{ borderLeft: `4px solid ${COLORS[severity]}` }}>
              <button onClick={() => toggle(issue)} aria-expanded={isOpen}
                className="w-full text-left px-2 py-2 text-xs leading-snug text-[var(--color-text-heading)] hover:bg-[var(--color-surface-hover)] cursor-pointer break-words">
                {what}
              </button>
              {isOpen && (
                <div ref={reveal} className="px-2 pb-2 text-xs leading-relaxed text-[var(--color-text)]">
                  <p className="mb-1.5"><strong>{t.why}:</strong> {why}</p>
                  <p className="mb-2"><strong>{t.how}:</strong> {how}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {issue.fix && (
                      <button onClick={() => void fix(issue)} className="px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 cursor-pointer">
                        {TEXTS[lang].fix[issue.fix.kind]}
                      </button>
                    )}
                    <button onClick={() => show(issue)} className="px-2 py-1 rounded border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] cursor-pointer">
                      {t.show}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    );
  };

  return (
    <aside data-print-hide aria-label={t.title} lang={lang}
      style={{ "--sheet": `${SHEET * 100}dvh` } as CSSProperties}
      className="fixed inset-x-0 bottom-0 z-40 h-[var(--sheet)] border-t shadow-2xl lg:static lg:z-auto lg:w-80 lg:shrink-0 lg:h-full lg:border-t-0 lg:border-l lg:shadow-none flex flex-col bg-[var(--color-surface)] border-[var(--color-border)]">
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--color-border)]">
        <h2 className="text-sm font-semibold text-[var(--color-text-heading)]">{t.title}</h2>
        <button onClick={() => setOpen(false)} aria-label={t.close} title={t.close} className="px-1.5 text-lg leading-none text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer">×</button>
      </header>
      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-[var(--color-text)] border-b border-[var(--color-border)]">
        <span className="flex items-center gap-1.5">
          {t.format}
          <Choice options={["hd", "4k"] as const} value={format} onChange={setFormat} label={(f) => (f === "hd" ? t.hd : t.uhd)} />
        </span>
        <Choice options={LANGS} value={lang} onChange={setLang} label={(l) => l.toUpperCase()} />
      </div>
      <div className="flex-1 overflow-y-auto py-3">
        {empty ? <p className="px-3 text-xs text-[var(--color-text-muted)]">{t.empty}</p> : (
          <>
            {faults === 0 && (
              <div className="mx-3 mb-3 text-xs text-[var(--color-text)]">
                <p className="text-sm font-semibold" style={{ color: "#30a46c" }}>✓ {t.ok}</p>
                <p className="mt-1 text-[var(--color-text-muted)]">{t.okNote}</p>
              </div>
            )}
            {group("error", t.errors)}
            {group("warn", t.warnings)}
            {group("info", t.notes)}
            <p className="px-3 text-[11px] text-[var(--color-text-muted)]">{t.limits}</p>
          </>
        )}
      </div>
    </aside>
  );
}

function Choice<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: (v: T) => string }) {
  return (
    <span className="inline-flex rounded border border-[var(--color-border)] overflow-hidden">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} aria-pressed={o === value}
          className={`px-2 py-0.5 cursor-pointer ${o === value ? "bg-blue-600 text-white" : "hover:bg-[var(--color-surface-hover)]"}`}>
          {label(o)}
        </button>
      ))}
    </span>
  );
}
