/*
 * «Comprobar»: revisa el esquema y explica los fallos técnicos.
 *
 * Añadido propio sobre EasySchematic (ver DIAGRAMS.md). Módulo puro: recibe el dibujo y devuelve
 * una lista de avisos; los textos están en texts.ts y el panel en CheckPanel.tsx.
 *
 * Límites marcados P = los del Puzzle de Realización (si cambian allí, cambiarlos aquí).
 * Los marcados * no están en el Puzzle: pendientes de que los revise Alex.
 */
import type { ConnectionEdge, ConnectorType, DeviceData, DistanceSettings, Port, SchematicNode, SignalType } from "../types";
import { areConnectorsCompatible, areSignalPairsCompatible, areSignalsCompatibleViaConnector, BARE_WIRE_CONNECTORS, effectiveSignalType, NETWORK_SIGNAL_TYPES } from "../connectorTypes";
import { findPortByHandle } from "../portHandles";
import { findDuplicateIps } from "../networkValidation";
import { computeEdgeLengthEstimate } from "../cableLengthLabel";

export const LIMITS = {
  sdiHd: 100, // P
  sdi4k: 45, // P (12G)
  hdmi: 15, // P
  network: 100, // P
  fiber: 500, // P (aviso, depende del tipo de fibra)
  audio: 100, // * audio analógico balanceado
  aes50: 100, // * dato de Midas
  usb: 5, // * USB 2.0
} as const;

export type Format = "hd" | "4k";
export type Severity = "error" | "warn" | "info";
export type ConverterKind = "sdi>hdmi" | "hdmi>sdi" | "sdi>audio" | "audio>sdi" | "down";
export type IssueCode =
  | "convert" | "amp" | "spkline" | "sameplug" | "nofit" | "signal"
  | "long" | "longpatch" | "longfiber" | "long4k" | "res4k" | "res4kmaybe" | "set-hd" | "unknown4k" | "hdonly"
  | "outout" | "inin" | "busy" | "patchend" | "halfconv" | "dupip" | "alone" | "nolength";

export interface Fix { edgeId: string; kind: ConverterKind }
export interface Issue {
  /** Estable entre comprobaciones: sirve de clave en la lista. */
  id: string;
  code: IssueCode;
  severity: Severity;
  args: Record<string, string | number>;
  edgeIds: string[];
  nodeIds: string[];
  fix?: Fix;
}

export interface CheckInput {
  nodes: SchematicNode[];
  edges: ConnectionEdge[];
  format: Format;
  roomDistances?: Record<string, number>;
  distanceSettings?: DistanceSettings;
}

interface End { nodeId: string; handle: string }
/** Un cable físico. Una conexión «stub» son dos tramos dibujados y un solo cable. */
export interface Cable { ids: string[]; a: End; b: End; length?: number; direct: boolean }

// ─── Longitudes ──────────────────────────────────────────────────

const TO_METRES: Record<string, number> = { m: 1, cm: 0.01, mm: 0.001, km: 1000, ft: 0.3048, "'": 0.3048, in: 0.0254, '"': 0.0254 };

/** «25 m», «25», «1,5m», «80 ft», «80'» → metros. Sin unidad vale la del proyecto. */
export function parseMetres(text: string | undefined, unit: "m" | "ft" = "m"): number | undefined {
  const m = /^\s*~?\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z'"]*)\.?\s*$/.exec(text ?? "");
  if (!m) return undefined;
  const word = m[2].toLowerCase();
  const u = word === "" ? unit
    : /^(metres?|meters?|metros?|metro|mts?)$/.test(word) ? "m"
    : /^(feet|foot|pies?)$/.test(word) ? "ft"
    : word;
  const factor = TO_METRES[u];
  return factor === undefined ? undefined : Number(m[1].replace(",", ".")) * factor;
}

// ─── ¿HD o 4K? ───────────────────────────────────────────────────

/** Modelos cuyo nombre engaña o no dice nada. */
const KNOWN: [RegExp, Format][] = [
  [/hyperdeck studio hd (pro|plus)/i, "4k"],
  [/atem (mini|sdi)/i, "hd"],
  [/ultimatte 12 hd/i, "hd"],
];

function formatFromText(text: string): Format | null {
  if (/\b(12|6)\s?g\b|\b(4|6|8|12)k|\buhd\b|2160/i.test(text)) return "4k";
  if (/\b(3|1\.5)\s?g\b|\bhd\d{0,2}\b|1080/i.test(text)) return "hd";
  return null;
}

/** Lo máximo que admite una toma, o null si ni la ficha ni el nombre lo dicen. */
export function portFormat(data: DeviceData, port: Port): Format | null {
  const max = port.capabilities?.maxResolution;
  if (max) return formatFromText(max) ?? (/2k/i.test(max) ? "hd" : null);
  // «HD-SDI» es el nombre genérico de la toma, no un límite fiable: sólo cuenta 12G/6G/3G/4K.
  const own = formatFromText(port.label.replace(/\bhd[- ]?sdi\b/gi, ""));
  if (own) return own;
  const name = [data.model, data.modelNumber, data.baseLabel ?? data.label].filter(Boolean).join(" ");
  return KNOWN.find(([re]) => re.test(name))?.[1] ?? formatFromText(name);
}

/** Lo que entra es lo que sale. */
const PASS_THROUGH = new Set(["converter", "router", "da", "hdmi-splitter", "adapter", "audio-embedder", "fiber-transmitter",
  "hdmi-extender", "hdbaset-extender", "wireless-video", "patch-panel", "change-over", "wall-plate"]);
/** Pueden sacar una resolución distinta de la que reciben. */
const isScaler = (d: DeviceData) => d.deviceType === "scaler" || /decimator|cross|teranex|down-?scal|scaler/i.test([d.model, d.label].join(" "));
const VIDEO = new Set<SignalType>(["sdi", "hdmi", "displayport"]);

// ─── Señales ─────────────────────────────────────────────────────

const FIBRE = new Set<ConnectorType>(["lc", "sc", "st", "opticalcon", "mpo", "sfp", "qsfp", "qsfp28", "qsfp-dd"]);
const AIR = new Set<SignalType>(["rf", "ir", "bluetooth"]);
const isPower = (s: SignalType) => s.startsWith("power");
const isAir = (p: Port, s: SignalType) => p.connectorType === "wireless" || AIR.has(s);
const CONVERTERS: Record<string, ConverterKind> = {
  "sdi>hdmi": "sdi>hdmi", "hdmi>sdi": "hdmi>sdi", "sdi>analog-audio": "sdi>audio", "analog-audio>sdi": "audio>sdi",
};

/** Misma regla que el editor, salvo HDBaseT: usa el mismo RJ45 que la red, pero no es red. */
function signalsMatch(sa: SignalType, pa: Port, sb: SignalType, pb: Port): boolean {
  if (sa === sb || sa === "custom" || sb === "custom") return true;
  if (isPower(sa) && isPower(sb)) return true;
  if (NETWORK_SIGNAL_TYPES.has(sa) && NETWORK_SIGNAL_TYPES.has(sb)) return (sa === "hdbaset") === (sb === "hdbaset");
  if ([pa, pb].some((p) => p.connectorType && BARE_WIRE_CONNECTORS.has(p.connectorType))) return true;
  return areSignalPairsCompatible(sa, sb) || areSignalsCompatibleViaConnector(sa, pa.connectorType, sb, pb.connectorType);
}

/** Metros máximos del tendido (null = no lo comprobamos). */
function limitFor(signal: SignalType, a: Port, b: Port, is4k: boolean): { metres: number; name: string } | null {
  const fibre = [a, b].some((p) => p.connectorType && FIBRE.has(p.connectorType));
  if (signal === "fiber" || (fibre && (signal === "sdi" || NETWORK_SIGNAL_TYPES.has(signal)))) return { metres: LIMITS.fiber, name: "fiber" };
  if (signal === "sdi") return is4k ? { metres: LIMITS.sdi4k, name: "12G-SDI" } : { metres: LIMITS.sdiHd, name: "HD-SDI" };
  if (signal === "hdmi") return { metres: LIMITS.hdmi, name: "HDMI" };
  if (NETWORK_SIGNAL_TYPES.has(signal)) return { metres: LIMITS.network, name: "Ethernet" };
  if (signal === "aes50") return { metres: LIMITS.aes50, name: "AES50" };
  if (signal === "usb") return { metres: LIMITS.usb, name: "USB" };
  if (signal === "analog-audio" && [a, b].every((p) => /^(xlr-3|mini-xlr|combo-xlr-trs)$/.test(p.connectorType ?? ""))) return { metres: LIMITS.audio, name: "XLR" };
  return null;
}

// ─── El dibujo como red de cables ────────────────────────────────

/** Une las dos mitades de las conexiones «stub» y resuelve la longitud de cada cable. */
export function buildCables({ nodes, edges, roomDistances, distanceSettings }: Omit<CheckInput, "format">): Cable[] {
  const unit = distanceSettings?.unit ?? "m";
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const isStub = (id: string) => byId.get(id)?.type === "stub-label";
  const parts = new Map<string, ConnectionEdge[]>();
  for (const e of edges) {
    const key = e.data?.linkedConnectionId ? `link:${e.data.linkedConnectionId}` : `edge:${e.id}`;
    parts.set(key, [...(parts.get(key) ?? []), e]);
  }
  const out: Cable[] = [];
  for (const legs of parts.values()) {
    const src = legs.find((e) => !isStub(e.source)), tgt = legs.find((e) => !isStub(e.target));
    if (!src?.sourceHandle || !tgt?.targetHandle) continue;
    const a = { nodeId: src.source, handle: src.sourceHandle }, b = { nodeId: tgt.target, handle: tgt.targetHandle };
    const segments = legs.flatMap((e) => e.data?.patchSegments ?? []).map((s) => parseMetres(s?.cableLength, unit)).filter((m) => m !== undefined);
    const typed = legs.map((e) => parseMetres(e.data?.cableLength, unit)).find((m) => m !== undefined);
    const estimate = computeEdgeLengthEstimate(byId.get(a.nodeId)?.parentId, byId.get(b.nodeId)?.parentId, nodes, roomDistances, distanceSettings);
    out.push({
      ids: legs.map((e) => e.id), a, b,
      length: segments.length ? segments.reduce((s, m) => s + m, 0) : typed ?? parseMetres(estimate, unit),
      direct: legs.some((e) => e.data?.directAttach),
    });
  }
  return out;
}

const key = (e: End) => `${e.nodeId}|${e.handle}`;

class Graph {
  readonly data = new Map<string, DeviceData>();
  readonly at = new Map<string, Cable[]>();
  readonly cables: Cable[];
  private readonly edges: ConnectionEdge[];
  constructor(input: CheckInput) {
    this.edges = input.edges;
    for (const n of input.nodes) if (n.type === "device") this.data.set(n.id, n.data as DeviceData);
    this.cables = buildCables(input).filter((c) => this.port(c.a) && this.port(c.b));
    for (const c of this.cables) for (const e of [c.a, c.b]) this.at.set(key(e), [...(this.at.get(key(e)) ?? []), c]);
  }
  port(e: End): Port | undefined {
    const d = this.data.get(e.nodeId);
    return d && findPortByHandle(d, e.handle);
  }
  signal(e: End): SignalType {
    const p = this.port(e)!, side = /-(rear|front)$/.exec(e.handle)?.[1] as "rear" | "front" | undefined;
    return effectiveSignalType(p, e.nodeId, this.edges, side);
  }
  /** Conector de la cara que se usa (los paneles tienen dos). */
  faced(e: End): Port {
    const p = this.port(e)!;
    if (p.direction !== "passthrough") return p;
    const c = e.handle.endsWith("-rear") ? p.rearConnectorType : p.frontConnectorType;
    return c ? { ...p, connectorType: c } : p;
  }
  name(e: End): string {
    const d = this.data.get(e.nodeId), p = this.port(e);
    return `${d?.label || "?"} · ${p?.label || "?"}`;
  }
  cablesOf(nodeId: string): { cable: Cable; here: End; there: End }[] {
    return this.cables.flatMap((c) => [
      ...(c.a.nodeId === nodeId ? [{ cable: c, here: c.a, there: c.b }] : []),
      ...(c.b.nodeId === nodeId ? [{ cable: c, here: c.b, there: c.a }] : []),
    ]);
  }
  /** Al otro lado de un panel o de un adaptador pasivo: la señal sigue sin regenerarse. */
  private across(e: End): End | null {
    const p = this.port(e)!, d = this.data.get(e.nodeId)!;
    if (p.direction === "passthrough") {
      if (e.handle.endsWith("-rear")) return { nodeId: e.nodeId, handle: `${p.id}-front` };
      if (e.handle.endsWith("-front")) return { nodeId: e.nodeId, handle: `${p.id}-rear` };
      return null;
    }
    if (d.deviceType !== "adapter") return null;
    const others = this.cablesOf(e.nodeId).filter((x) => key(x.here) !== key(e) && this.signal(x.here) === this.signal(e));
    return others.length === 1 ? others[0].here : null;
  }
  /** Recorrido completo entre equipos activos, pasando por paneles. */
  run(start: Cable): { cables: Cable[]; a: End; b: End } {
    const seen = new Set([start]), cables = [start];
    const walk = (end: End): End => {
      for (let e = end; ;) {
        const next = this.across(e);
        const cable = next && (this.at.get(key(next)) ?? []).find((c) => !seen.has(c));
        if (!next || !cable) return e;
        seen.add(cable);
        cables.push(cable);
        e = key(cable.a) === key(next) ? cable.b : cable.a;
      }
    };
    return { cables, a: walk(start.a), b: walk(start.b) };
  }
  /** Los cables de un recorrido en orden desde `from`, y si se recorren como están dibujados (a → b). */
  trace(run: { cables: Cable[] }, from: End): { cable: Cable; drawn: boolean }[] {
    const left = new Set(run.cables), out: { cable: Cable; drawn: boolean }[] = [];
    for (let e: End | null = from; e;) {
      const here = key(e), cable = [...left].find((c) => key(c.a) === here || key(c.b) === here);
      if (!cable) break;
      left.delete(cable);
      const drawn = key(cable.a) === here;
      out.push({ cable, drawn });
      e = this.across(drawn ? cable.b : cable.a);
    }
    return out;
  }
  /** Qué puede salir por una toma: 4K, HD, mezcla de ambas según lo que se elija («maybe») o ni idea (null). */
  output(e: End, seen = new Set<string>()): Format | "maybe" | null {
    const d = this.data.get(e.nodeId), p = this.port(e);
    if (!d || !p || seen.has(e.nodeId) || isScaler(d)) return null;
    const own = portFormat(d, p);
    if (!PASS_THROUGH.has(d.deviceType) || own === "hd") return own;
    const next = new Set(seen).add(e.nodeId);
    const inputs = this.cablesOf(e.nodeId)
      .filter((x) => key(x.here) !== key(e) && VIDEO.has(this.signal(x.here)) && this.port(x.here)!.direction !== "output")
      .map((x) => this.output(this.run(x.cable)[key(this.run(x.cable).a) === key(x.here) ? "b" : "a"], next));
    if (!inputs.length) return null;
    if (inputs.every((f) => f === "4k")) return "4k";
    if (inputs.some((f) => f === "4k" || f === "maybe")) return "maybe";
    return inputs.every((f) => f === "hd") ? "hd" : null;
  }
  /** Equipos que pueden meter 4K en esta salida, a través de matrices, distribuidores y conversores. */
  sources4k(e: End, seen = new Set<string>()): string[] {
    const d = this.data.get(e.nodeId), p = this.port(e);
    if (!d || !p || seen.has(e.nodeId) || isScaler(d)) return [];
    const own = portFormat(d, p);
    if (!PASS_THROUGH.has(d.deviceType)) return own === "4k" ? [e.nodeId] : [];
    if (own === "hd") return [];
    const next = new Set(seen).add(e.nodeId);
    return this.cablesOf(e.nodeId)
      .filter((x) => key(x.here) !== key(e) && VIDEO.has(this.signal(x.here)) && this.port(x.here)!.direction !== "output")
      .flatMap((x) => { const r = this.run(x.cable); return this.sources4k(key(r.a) === key(x.here) ? r.b : r.a, next); });
  }
}

// ─── Comprobar ───────────────────────────────────────────────────

const round = (m: number) => Math.round(m * 10) / 10;

export function check(input: CheckInput): Issue[] {
  const g = new Graph(input), issues: Issue[] = [], is4k = input.format === "4k";
  const add = (severity: Severity, code: IssueCode, args: Issue["args"], cables: Cable[], nodeIds: string[] = [], fix?: Fix) => {
    const edgeIds = cables.flatMap((c) => c.ids);
    issues.push({ id: [code, ...edgeIds, ...nodeIds].join(" "), code, severity, args, edgeIds, nodeIds, fix });
  };
  const canFix = (c: Cable[], kind: ConverterKind): Fix | undefined => (c.length === 1 && c[0].ids.length === 1 ? { edgeId: c[0].ids[0], kind } : undefined);
  const label = (id: string) => g.data.get(id)?.label || "?";

  // Dos cables en una toma que sólo admite uno
  for (const cs of g.at.values()) {
    const end = [cs[0].a, cs[0].b].find((e) => g.at.get(key(e)) === cs)!, p = g.port(end)!;
    if (cs.length > 1 && !p.multiConnect && !isAir(p, g.signal(end))) add("error", "busy", { p: g.name(end), n: cs.length }, cs, [end.nodeId]);
  }

  const done = new Set<Cable>(), setHd = new Set<string>(), over4k: Cable[] = [], unknown = new Set<string>(), hdOnly = new Set<string>();
  for (const cable of g.cables) {
    if (done.has(cable)) continue;
    const run = g.run(cable);
    run.cables.forEach((c) => done.add(c));
    let { a, b } = run;
    if (g.port(a)!.direction === "input" || g.port(b)!.direction === "output") [a, b] = [b, a];
    const pa = g.port(a)!, pb = g.port(b)!, sa = g.signal(a), sb = g.signal(b);
    const loose = [a, b].filter((e) => g.port(e)!.direction === "passthrough");
    if (loose.length) { add("warn", "patchend", { a: g.name(loose[0]) }, run.cables); }
    const names = { a: g.name(a), b: g.name(b) };

    // 1. ¿Es la misma señal y entra el conector?
    let sound = loose.length === 0;
    if (sound && !signalsMatch(sa, pa, sb, pb)) {
      sound = false;
      const args = { ...names, sa, sb, conn: pa.connectorType ?? "other" };
      const conv = CONVERTERS[`${sa}>${sb}`];
      if (conv) add("error", "convert", args, run.cables, [], canFix(run.cables, conv));
      else if (sa === "analog-audio" && sb === "speaker-level") add("error", "amp", args, run.cables);
      else if (sa === "speaker-level" && sb === "analog-audio") add("error", "spkline", args, run.cables);
      else add("error", pa.connectorType && pa.connectorType === pb.connectorType ? "sameplug" : "signal", args, run.cables);
    } else if (sound && !TWO_WAY.has(sa) && pa.direction === pb.direction && pa.direction !== "bidirectional") {
      sound = false;
      add("error", pa.direction === "output" ? "outout" : "inin", names, run.cables);
    }
    if (sound) for (const c of run.cables) {
      const fa = g.faced(c.a), fb = g.faced(c.b);
      if (!areConnectorsCompatible(fa.connectorType, fb.connectorType)) add("error", "nofit", { a: g.name(c.a), b: g.name(c.b), ca: fa.connectorType!, cb: fb.connectorType! }, [c]);
    }

    // 2. HD y 4K
    const flow = VIDEO.has(sa) ? g.output(a) : null;
    if (sound && VIDEO.has(sa) && (flow === "4k" || flow === "maybe")) {
      const d = g.data.get(b.nodeId)!, dest = isScaler(d) ? "4k" : portFormat(d, pb);
      if (dest === "hd" && is4k) add(flow === "4k" ? "error" : "warn", flow === "4k" ? "res4k" : "res4kmaybe", names, run.cables, [], sa === "sdi" && sb === "sdi" ? canFix(run.cables, "down") : undefined);
      else if (dest === "hd") g.sources4k(a).forEach((id) => setHd.add(id));
      else if (dest === null && is4k) unknown.add(b.nodeId);
    } else if (sound && is4k && VIDEO.has(sa) && flow === null && portFormat(g.data.get(b.nodeId)!, pb) === "hd"
      && ![a, b].some((e) => isScaler(g.data.get(e.nodeId)!))) hdOnly.add(b.nodeId); // con un conversor delante ya está resuelto

    // 3. Distancia: a través de un panel se suman los tramos
    const total = run.cables.reduce((s, c) => s + (c.length ?? 0), 0);
    const limit = isAir(pa, sa) ? null : limitFor(sa, pa, pb, is4k && flow !== "hd" && flow !== null);
    if (limit && total > limit.metres + 1e-6) {
      const args = { ...names, m: round(total), l: limit.metres, c: limit.name, sig: sa };
      if (limit.name === "fiber") add("warn", "longfiber", args, run.cables);
      else add("error", run.cables.length > 1 ? "longpatch" : "long", args, run.cables);
    } else if (sa === "sdi" && limit?.name === "HD-SDI" && !is4k && flow === "4k" && total > LIMITS.sdi4k) over4k.push(...run.cables);
  }

  // 4. Equipos
  for (const [id, d] of g.data) {
    if (d.deviceType !== "converter") continue;
    const used = g.cablesOf(id).map((x) => x.here).filter((e) => !isPower(g.signal(e)));
    const has = (dir: Port["direction"]) => used.some((e) => [dir, "bidirectional"].includes(g.port(e)!.direction));
    if (used.length && has("input") !== has("output")) add("warn", "halfconv", { a: label(id) }, [], [id]);
  }
  for (const [ip, ports] of findDuplicateIps(input.nodes)) add("warn", "dupip", { ip, l: [...new Set(ports.map((p) => p.deviceLabel))].join(", ") }, [], [...new Set(ports.map((p) => p.nodeId))]);

  if (hdOnly.size) add("warn", "hdonly", { l: [...hdOnly].map(label).join(", ") }, [], [...hdOnly]);

  // 5. Recordatorios
  if (setHd.size) add("info", "set-hd", { l: [...setHd].map(label).join(", ") }, [], [...setHd]);
  if (unknown.size) add("info", "unknown4k", { l: [...unknown].map(label).join(", ") }, [], [...unknown]);
  if (over4k.length) add("info", "long4k", { n: over4k.length, l: LIMITS.sdi4k }, over4k);
  const alone = [...g.data].filter(([id, d]) => d.ports.length > 0 && !g.cablesOf(id).length && !d.offCanvas && !d.isSpare && !d.isCableAccessory).map(([id]) => id);
  if (alone.length) add("info", "alone", { l: alone.map(label).join(", "), n: alone.length }, [], alone);
  const real = g.cables.filter((c) => !c.direct && !isPower(g.signal(c.a)) && !isAir(g.port(c.a)!, g.signal(c.a)));
  const missing = real.filter((c) => c.length === undefined);
  if (missing.length) add("info", "nolength", { n: missing.length, t: real.length }, missing);

  const order: Record<Severity, number> = { error: 0, warn: 1, info: 2 };
  return issues.sort((x, y) => order[x.severity] - order[y.severity]);
}

// ─── Sentido de la señal ─────────────────────────────────────────

/** forward = como está dibujado el cable; back = al revés; both = los dos sentidos; broken = por ahí no pasa bien. */
export type Flow = "forward" | "back" | "both" | "broken";

const TWO_WAY = new Set<SignalType>([...NETWORK_SIGNAL_TYPES, "usb", "thunderbolt", "aes50", "gigaace", "dx5", "slink", "dsnake",
  "fibreace", "soundgrid", "digilink", "stageconnect", "ebus", "dxlink", "serial", "rs422", "rs485", "blu-link", "cresnet"]);

/** Hacia dónde va la señal en cada conexión dibujada. Los cables con un fallo salen como «broken». */
export function signalFlow(input: CheckInput): Map<string, Flow> {
  const g = new Graph(input), flow = new Map<string, Flow>(), done = new Set<Cable>();
  for (const cable of g.cables) {
    if (done.has(cable)) continue;
    const run = g.run(cable), pa = g.port(run.a)!, pb = g.port(run.b)!;
    run.cables.forEach((c) => done.add(c));
    const aSends = pa.direction === "output" || pb.direction === "input";
    const bSends = pb.direction === "output" || pa.direction === "input";
    // Dos tomas bidireccionales (la fibra SMPTE de una cámara, p. ej.) también van en los dos sentidos.
    const both = aSends === bSends && (TWO_WAY.has(g.signal(run.a)) || (pa.direction === "bidirectional" && pb.direction === "bidirectional"));
    for (const { cable: c, drawn } of g.trace(run, run.a)) {
      const f: Flow = both ? "both" : (bSends && !aSends) !== drawn ? "forward" : "back";
      for (const id of c.ids) flow.set(id, f);
    }
  }
  for (const i of check(input)) if (i.severity === "error") for (const id of i.edgeIds) flow.set(id, "broken");
  return flow;
}
