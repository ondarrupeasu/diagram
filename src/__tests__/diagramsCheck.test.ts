/** «Comprobar» (añadido propio, ver DIAGRAMS.md): reglas, textos y arreglo de un toque. */
import { beforeAll, describe, expect, it } from "vitest";
import { check, parseMetres, portFormat, signalFlow, type CheckInput, type Format } from "../diagrams/rules";
import { LANGS, TEXTS } from "../diagrams/texts";
import tartanga from "../diagrams/examples/tartanga.json";
import spot from "../diagrams/examples/spot.json";
import faults from "../diagrams/examples/faults.json";
import own from "../diagrams/tartangaDevices.json";
import fixture from "../testSchematic/schematic.json";
import type { ConnectionData, ConnectionEdge, DeviceData, Port, SchematicFile, SchematicNode } from "../types";

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key() { return null; }
  get length() { return this.m.size; }
}
let store: typeof import("../store")["useSchematicStore"];
let insert: typeof import("../diagrams/insertConverter");
let library: typeof import("../deviceLibrary")["DEVICE_TEMPLATES"];
beforeAll(async () => {
  (globalThis as { localStorage?: unknown }).localStorage = new MemStorage();
  ({ useSchematicStore: store } = await import("../store"));
  insert = await import("../diagrams/insertConverter");
  ({ DEVICE_TEMPLATES: library } = await import("../deviceLibrary"));
});

type P = [id: string, signal: string, dir: Port["direction"], conn?: string, extra?: Partial<Port>];
const dev = (id: string, label: string, deviceType: string, ports: P[], extra: Partial<DeviceData> = {}): SchematicNode => ({
  id, type: "device", position: { x: 0, y: 0 },
  data: { label, deviceType, ports: ports.map(([pid, signalType, direction, connectorType, x]) => ({ id: pid, label: pid, signalType, direction, connectorType, ...x })), ...extra },
} as SchematicNode);
let n = 0;
const wire = (from: string, to: string, data: Partial<ConnectionData> = {}): ConnectionEdge => {
  const [source, sourceHandle] = from.split("/"), [target, targetHandle] = to.split("/");
  return { id: `e${++n}`, source, sourceHandle, target, targetHandle, data: { signalType: "sdi", ...data } } as ConnectionEdge;
};
const run = (nodes: SchematicNode[], edges: ConnectionEdge[], format: Format = "hd", extra: Partial<CheckInput> = {}) => check({ nodes, edges, format, ...extra });
/** Sólo fallos y avisos; los recordatorios tienen su propia prueba. */
const codes = (...a: Parameters<typeof run>) => run(...a).filter((i) => i.severity !== "info").map((i) => i.code);
const notes = (...a: Parameters<typeof run>) => run(...a).filter((i) => i.severity === "info").map((i) => i.code);

const cam4k = () => dev("cam", "Camera", "camera", [["out", "sdi", "output", "bnc", { label: "12G-SDI OUT" }], ["hdmi", "hdmi", "output", "hdmi"]]);
const mixHd = () => dev("mix", "ATEM Television Studio HD", "switcher", [["in1", "sdi", "input", "bnc"], ["in2", "sdi", "input", "bnc"], ["h1", "hdmi", "input", "hdmi"], ["pgm", "sdi", "output", "bnc"]]);
const mix4k = () => dev("mix", "Switcher 12G", "switcher", [["in1", "sdi", "input", "bnc"]]);

describe("longitudes escritas a mano", () => {
  it.each([["400 m", 400], ["25", 25], ["1,5m", 1.5], ["10 metros", 10], ["100 ft", 30.48], ["~ 20 m", 20], ["", undefined], ["larga", undefined], ["3 rollos", undefined]])("%s", (text, m) => {
    if (m === undefined) expect(parseMetres(text as string)).toBeUndefined();
    else expect(parseMetres(text as string)).toBeCloseTo(m as number);
  });
  it("sin unidad usa la del proyecto", () => expect(parseMetres("100", "ft")).toBeCloseTo(30.48));
});

describe("¿HD o 4K?", () => {
  const f = (label: string, port = "IN 1", cap?: string) => {
    const d = dev("x", label, "switcher", [["p", "sdi", "input", "bnc", { label: port, ...(cap ? { capabilities: { maxResolution: cap } } : {}) }]]).data as DeviceData;
    return portFormat(d, d.ports[0]);
  };
  it.each([
    ["ATEM Television Studio HD8", "IN", undefined, "hd"], ["ATEM 2 M/E Constellation HD", "IN", undefined, "hd"], ["ATEM 2 M/E Constellation 4K", "IN", undefined, "4k"],
    ["ATEM Mini Pro", "HDMI In 1", undefined, "hd"], ["BMD HyperDeck Studio HD Pro", "SDI IN", undefined, "4k"], ["Monitor", "12G-SDI", undefined, "4k"],
    ["Monitor", "3G-SDI", undefined, "hd"], ["Monitor", "HD-SDI IN", undefined, null], ["Monitor", "IN", "1080p", "hd"], ["Algo HD", "IN", "3840x2160", "4k"], ["Monitor", "HDMI IN", undefined, null],
  ])("%s · %s · %s → %s", (label, port, cap, want) => expect(f(label, port, cap)).toBe(want));
});

describe("señales y conectores", () => {
  it("SDI a HDMI pide conversor, con arreglo de un toque", () => {
    const [i] = run([cam4k(), mixHd()], [wire("cam/out", "mix/h1", { cableLength: "5 m" })]);
    expect(i).toMatchObject({ code: "convert", severity: "error", fix: { kind: "sdi>hdmi" } });
  });
  it("una conexión correcta no da fallos", () => expect(codes([cam4k(), mixHd()], [wire("cam/out", "mix/in1", { cableLength: "20 m" })])).toEqual([]));
  it("mismo conector, distinta señal", () => {
    const a = dev("a", "A", "sync-generator", [["o", "genlock", "output", "bnc"]]);
    expect(codes([a, mixHd()], [wire("a/o", "mix/in1", { signalType: "genlock" })])).toEqual(["sameplug"]);
  });
  it("HDBaseT en un switch de red no vale, aunque el editor lo permita", () => {
    const a = dev("a", "TX", "hdbaset-extender", [["o", "hdbaset", "output", "rj45"]]), s = dev("s", "Switch", "network-switch", [["1", "ethernet", "bidirectional", "rj45"]]);
    expect(codes([a, s], [wire("a/o", "s/1-in", { signalType: "hdbaset" })])).toEqual(["sameplug"]);
  });
  it("Dante y red se entienden, en cualquier sentido", () => {
    const a = dev("a", "Stagebox", "stage-box", [["o", "dante", "bidirectional", "ethercon"]]), s = dev("s", "Switch", "network-switch", [["1", "ethernet", "bidirectional", "rj45"]]);
    expect(codes([a, s], [wire("a/o-out", "s/1-out", { signalType: "dante" })])).toEqual([]);
  });
  it("altavoz pasivo en salida de línea, y salida de altavoz en entrada de línea", () => {
    const m = dev("m", "Mesa", "audio-mixer", [["o", "analog-audio", "output", "xlr-3"], ["i", "analog-audio", "input", "xlr-3"]]);
    const s = dev("s", "Caja", "speaker", [["i", "speaker-level", "input", "speakon"]]), a = dev("a", "Etapa", "amplifier", [["o", "speaker-level", "output", "speakon"]]);
    expect(codes([m, s], [wire("m/o", "s/i")])).toEqual(["amp"]);
    expect(codes([a, m], [wire("a/o", "m/i")])).toEqual(["spkline"]);
  });
  it("salida con salida, entrada con entrada, y conector que no encaja", () => {
    const b = dev("b", "B", "recorder", [["o", "sdi", "output", "bnc"], ["i", "sdi", "input", "bnc"], ["d", "sdi", "input", "db25"]]);
    expect(codes([cam4k(), b], [wire("cam/out", "b/o")])).toEqual(["outout"]);
    expect(codes([mixHd(), b], [wire("mix/in1", "b/i")])).toEqual(["inin"]);
    expect(codes([mixHd(), b], [wire("mix/pgm", "b/d")])).toEqual(["nofit"]);
  });
  it("dos cables en una toma, salvo si admite varios", () => {
    const b = (multiConnect: boolean) => dev("b", "B", "recorder", [["i", "sdi", "input", "bnc", { multiConnect }]]);
    const edges = [wire("cam/out", "b/i"), wire("mix/pgm", "b/i")];
    expect(codes([cam4k(), mixHd(), b(false)], edges)).toContain("busy");
    expect(codes([cam4k(), mixHd(), b(true)], edges)).not.toContain("busy");
  });
});

describe("distancias", () => {
  const at = (m: string, format: Format = "hd", to = mix4k()) => codes([cam4k(), to], [wire("cam/out", "mix/in1", { cableLength: m })], format);
  it("SDI: 100 m en HD y 45 m en 4K", () => {
    expect(at("100 m")).toEqual([]);
    expect(at("400 m")).toEqual(["long"]);
    expect(at("45 m", "4k")).toEqual([]);
    expect(at("46 m", "4k")).toEqual(["long"]);
  });
  it("avisa de lo que no valdría en 4K", () => expect(notes([cam4k(), mix4k()], [wire("cam/out", "mix/in1", { cableLength: "60 m" })])).toContain("long4k"));
  it("HDMI a 15 m y SDI por fibra sin límite de coaxial", () => {
    const tv = dev("tv", "TV", "tv", [["h", "hdmi", "input", "hdmi"]]);
    expect(codes([cam4k(), tv], [wire("cam/hdmi", "tv/h", { signalType: "hdmi", cableLength: "16 m" })])).toEqual(["long"]);
    const a = dev("a", "A", "fiber-transmitter", [["o", "sdi", "output", "lc"]]), b = dev("b", "B", "converter", [["i", "sdi", "input", "lc"], ["o", "hdmi", "output", "hdmi"]]);
    expect(codes([a, b, tv], [wire("a/o", "b/i", { cableLength: "300 m" }), wire("b/o", "tv/h")])).toEqual([]);
    expect(codes([a, b, tv], [wire("a/o", "b/i", { cableLength: "600 m" }), wire("b/o", "tv/h")])).toEqual(["longfiber"]);
  });
  it("un panel no regenera: los tramos se suman", () => {
    const p = dev("p", "Panel", "patch-panel", [["1", "custom", "passthrough", "bnc", { inheritsSignal: true }]]);
    const edges = [wire("cam/out", "p/1-rear", { cableLength: "60 m" }), wire("p/1-front", "mix/in1", { cableLength: "60 m" })];
    const found = run([cam4k(), p, mix4k()], edges).filter((i) => i.severity !== "info");
    expect(found.map((i) => i.code)).toEqual(["longpatch"]);
    expect(found[0].args).toMatchObject({ m: 120, l: 100 });
    expect(found[0].edgeIds).toHaveLength(2);
    expect(codes([cam4k(), p, mix4k()], [edges[0]])).toEqual(["patchend"]);
  });
  it("una conexión stub es un solo cable", () => {
    const stub = (id: string): SchematicNode => ({ id, type: "stub-label", position: { x: 0, y: 0 }, data: {} } as unknown as SchematicNode);
    const legs = [wire("cam/out", "s1/x", { linkedConnectionId: "L", cableLength: "130 m" }), wire("s2/x", "mix/in1", { linkedConnectionId: "L", cableLength: "130 m" })];
    const found = run([cam4k(), mix4k(), stub("s1"), stub("s2")], legs).filter((i) => i.severity !== "info");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ code: "long", args: { m: 130 } });
  });
  it("usa la distancia entre salas si el cable no tiene metros", () => {
    const room = (id: string): SchematicNode => ({ id, type: "room", position: { x: 0, y: 0 }, data: { label: id } } as unknown as SchematicNode);
    const nodes = [room("r1"), room("r2"), { ...cam4k(), parentId: "r1" }, { ...mix4k(), parentId: "r2" }] as SchematicNode[];
    expect(codes(nodes, [wire("cam/out", "mix/in1")], "hd", { roomDistances: { "r1|r2": 120 }, distanceSettings: { unit: "m", slackPercent: 0, slackFixed: 0 } })).toEqual(["long"]);
  });
});

describe("HD y 4K", () => {
  const router = () => dev("r", "Videohub 12G", "router", [["i1", "sdi", "input", "bnc"], ["i2", "sdi", "input", "bnc"], ["o1", "sdi", "output", "bnc"]]);
  const camHd = () => dev("chd", "Camera HD", "camera", [["out", "sdi", "output", "bnc"]]);
  it("12G en un mezclador HD: fallo en 4K, recordatorio en HD", () => {
    const g: [SchematicNode[], ConnectionEdge[]] = [[cam4k(), mixHd()], [wire("cam/out", "mix/in1", { cableLength: "5 m" })]];
    expect(run(...g, "4k")[0]).toMatchObject({ code: "res4k", fix: { kind: "down" } });
    expect(notes(...g)).toEqual(["set-hd"]);
  });
  it("a través de una matriz: seguro si todo es 4K, posible si hay mezcla", () => {
    const out = wire("r/o1", "mix/in1");
    expect(codes([cam4k(), router(), mixHd()], [wire("cam/out", "r/i1"), out], "4k")).toEqual(["res4k"]);
    expect(codes([cam4k(), camHd(), router(), mixHd()], [wire("cam/out", "r/i1"), wire("chd/out", "r/i2"), out], "4k")).toEqual(["res4kmaybe"]);
    expect(codes([camHd(), router(), mixHd()], [wire("chd/out", "r/i1"), out], "4k")).toEqual([]);
  });
  it("en HD recuerda las cámaras 4K aunque pasen por una matriz", () => {
    const set = run([cam4k(), camHd(), router(), mixHd()], [wire("cam/out", "r/i1"), wire("chd/out", "r/i2"), wire("r/o1", "mix/in1")]).find((i) => i.code === "set-hd");
    expect(set?.nodeIds).toEqual(["cam"]);
  });
  it("en 4K avisa de los equipos que solo trabajan en HD aunque no se sepa qué les llega", () => {
    const s = spot as unknown as SchematicFile, hd = run(s.nodes, s.edges, "4k").filter((i) => i.code === "hdonly");
    expect(hd.map((i) => i.args.l)).toEqual(["ATEM Mini Pro"]);
    expect(codes(s.nodes, s.edges)).toEqual([]);
  });
  it("si la ficha no dice si admite 4K, lo dice en vez de callar", () => {
    const m = dev("m", "Monitor", "monitor", [["i", "sdi", "input", "bnc"]]);
    expect(codes([cam4k(), m], [wire("cam/out", "m/i")], "4k")).toEqual([]);
    expect(notes([cam4k(), m], [wire("cam/out", "m/i")], "4k")).toContain("unknown4k");
  });
  it("una realimentación no cuelga la comprobación", () => {
    const r2 = { ...router(), id: "r2" } as SchematicNode;
    expect(() => run([router(), r2], [wire("r/o1", "r2/i1"), wire("r2/o1", "r/i1")], "4k")).not.toThrow();
  });
});

describe("sentido de la señal", () => {
  const dir = (nodes: SchematicNode[], edges: ConnectionEdge[]) => { const f = signalFlow({ nodes, edges, format: "hd" }); return edges.map((e) => f.get(e.id)); };
  it("de salida a entrada, aunque el cable esté dibujado al revés", () => {
    expect(dir([cam4k(), mix4k()], [wire("cam/out", "mix/in1")])).toEqual(["forward"]);
    expect(dir([cam4k(), mix4k()], [wire("mix/in1", "cam/out")])).toEqual(["back"]);
  });
  it("una toma SDI configurable sigue a la otra punta", () => {
    const pc = dev("pc", "PC", "computer", [["1", "sdi", "bidirectional", "bnc"]]);
    expect(dir([cam4k(), pc], [wire("pc/1-out", "cam/out")])).toEqual(["back"]);
    expect(dir([pc, mix4k()], [wire("pc/1-out", "mix/in1")])).toEqual(["forward"]);
  });
  it("red: ida y vuelta, pero un envío NDI tiene sentido", () => {
    const s = (id: string) => dev(id, id, "network-switch", [["1", "ethernet", "bidirectional", "rj45"]]);
    expect(dir([s("a"), s("b")], [wire("a/1-out", "b/1-in", { signalType: "ethernet" })])).toEqual(["both"]);
    const cam = dev("n", "NDI", "camera", [["o", "ndi", "output", "rj45"]]);
    expect(dir([cam, s("b")], [wire("n/o", "b/1-in", { signalType: "ndi" })])).toEqual(["forward"]);
  });
  it("fibra de cámara entre dos tomas bidireccionales: ida y vuelta, también por un panel", () => {
    const f = (id: string) => dev(id, id, "camera", [["1", "fiber", "bidirectional", "opticalcon"]]);
    const p = dev("p", "Panel", "patch-panel", [["1", "custom", "passthrough", "opticalcon", { inheritsSignal: true }]]);
    const fiber = { signalType: "fiber" as const };
    expect(dir([f("a"), f("b")], [wire("a/1-out", "b/1-in", fiber)])).toEqual(["both"]);
    expect(dir([f("a"), p, f("b")], [wire("a/1-out", "p/1-rear", fiber), wire("p/1-front", "b/1-in", fiber)])).toEqual(["both", "both"]);
  });
  it("atraviesa paneles, esté dibujado como esté cada tramo", () => {
    const p = dev("p", "Panel", "patch-panel", [["1", "custom", "passthrough", "bnc", { inheritsSignal: true }]]);
    expect(dir([cam4k(), p, mix4k()], [wire("cam/out", "p/1-rear"), wire("p/1-front", "mix/in1")])).toEqual(["forward", "forward"]);
    expect(dir([cam4k(), p, mix4k()], [wire("p/1-rear", "cam/out"), wire("mix/in1", "p/1-front")])).toEqual(["back", "back"]);
  });
  it("por un cable con fallo no pasa", () => expect(dir([cam4k(), mixHd()], [wire("cam/out", "mix/h1")])).toEqual(["broken"]));
});

describe("equipos", () => {
  it("conversor a medias, equipo suelto, metros que faltan e IP repetida", () => {
    const c = dev("c", "Conv", "converter", [["i", "sdi", "input", "bnc"], ["o", "hdmi", "output", "hdmi"]]);
    expect(codes([cam4k(), c], [wire("cam/out", "c/i")])).toEqual(["halfconv"]);
    expect(notes([cam4k(), mix4k(), c], [wire("cam/out", "mix/in1")])).toEqual(expect.arrayContaining(["alone", "nolength"]));
    const ip = (id: string) => dev(id, id, "switcher", [["n", "ethernet", "bidirectional", "rj45", { networkConfig: { ip: "10.0.0.5" } }]]);
    expect(codes([ip("a"), ip("b")], [])).toEqual(["dupip"]);
  });
});

describe("arreglo de un toque, con la biblioteca del programa", () => {
  it("los conversores elegidos están en la biblioteca incluida", () => {
    for (const byFormat of Object.values(insert.CONVERTER_IDS)) for (const id of Object.values(byFormat)) expect(library.some((t) => t.id === id), id).toBe(true);
  });
  const cases: [string, SchematicNode[], string, string, Format][] = [
    ["sdi>hdmi", [cam4k(), mixHd()], "cam/out", "mix/h1", "hd"],
    ["sdi>hdmi", [cam4k(), dev("mix", "Switcher 4K", "switcher", [["h1", "hdmi", "input", "hdmi"]])], "cam/out", "mix/h1", "4k"],
    ["hdmi>sdi", [cam4k(), mixHd()], "cam/hdmi", "mix/in1", "hd"],
    ["hdmi>sdi", [cam4k(), mix4k()], "cam/hdmi", "mix/in1", "4k"],
    ["down", [cam4k(), mixHd()], "cam/out", "mix/in1", "4k"],
    ["sdi>audio", [cam4k(), dev("m", "Mesa", "audio-mixer", [["i", "analog-audio", "input", "xlr-3"]])], "cam/out", "m/i", "hd"],
    ["audio>sdi", [dev("m", "Mesa", "audio-mixer", [["o", "analog-audio", "output", "xlr-3"]]), mixHd()], "m/o", "mix/in1", "hd"],
  ];
  it.each(cases)("%s (%#) quita el fallo, y deshacer lo devuelve", async (kind, nodes, from, to, format) => {
    const state = () => store.getState();
    const edge = wire(from, to, { cableLength: "5 m", allowIncompatible: true, connectorMismatch: true });
    state().importFromJSON({ ...structuredClone(fixture), nodes: structuredClone(nodes), edges: [edge], pages: [] } as unknown as SchematicFile);
    const now = () => run(state().nodes, state().edges, format).filter((i) => i.severity !== "info");
    const before = now();
    expect(before[0].fix?.kind).toBe(kind);
    expect(await insert.insertConverter(before[0].fix!, format)).toBe(true);
    expect(now()).toEqual([]);
    expect(state().edges).toHaveLength(2);
    state().undo();
    expect(now().map((i) => i.code)).toEqual(before.map((i) => i.code));
  });
});

describe("ejemplos y equipos propios", () => {
  const load = (f: unknown) => { store.getState().newSchematic(structuredClone(f) as SchematicFile); return store.getState(); };
  it("el plató de Tartanga abre entero y sin fallos en HD", () => {
    const s = load(tartanga);
    expect([s.nodes.length, s.edges.length]).toEqual([tartanga.nodes.length, tartanga.edges.length]);
    expect(run(s.nodes, s.edges).filter((i) => i.severity !== "info").map((i) => [i.code, i.args])).toEqual([]);
    const flow = signalFlow({ nodes: s.nodes, edges: s.edges, format: "hd" });
    expect(s.edges.filter((e) => !flow.has(e.id))).toEqual([]);
  });
  it("Spot Astea 2026: sin fallos, y cada cable en el sentido del diagrama original", () => {
    const s = load(spot);
    expect(run(s.nodes, s.edges).filter((i) => i.severity !== "info").map((i) => [i.code, i.args])).toEqual([]);
    const flow = signalFlow({ nodes: s.nodes, edges: s.edges, format: "hd" });
    expect(s.edges.map((e) => flow.get(e.id))).toEqual(spot.edges.map(() => "forward"));
    expect(notes(s.nodes, s.edges)).not.toContain("alone");
  });
  it("dos tomas USB «de salida» unidas no son un fallo: el USB va en los dos sentidos", () => {
    const u = (id: string) => dev(id, id, "computer", [["u", "usb", "output", "usb-c"]]), e = wire("a/u", "b/u", { signalType: "usb" });
    expect(codes([u("a"), u("b")], [e])).toEqual([]);
    expect(signalFlow({ nodes: [u("a"), u("b")], edges: [e], format: "hd" }).get(e.id)).toBe("both");
  });
  it("el ejemplo con fallos los tiene", () => {
    const s = load(faults);
    expect(codes(s.nodes, s.edges, "4k").sort()).toMatchInlineSnapshot(`
      [
        "busy",
        "convert",
        "convert",
        "long",
        "long",
        "outout",
      ]
    `);
  });
  it("los equipos propios salen en la biblioteca, con id único", async () => {
    const { getBundledTemplates } = await import("../templateApi");
    const ids = getBundledTemplates().map((t) => t.id);
    for (const d of own) expect(ids.filter((i) => i === d.id)).toHaveLength(1);
  });
});

describe("textos", () => {
  const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  it("los tres idiomas tienen lo mismo y no inventan datos", () => {
    for (const lang of LANGS) {
      expect(Object.keys(TEXTS[lang].issues)).toEqual(Object.keys(TEXTS.es.issues));
      for (const [code, entry] of Object.entries(TEXTS[lang].issues)) {
        expect(entry.every((s) => s.trim())).toBe(true);
        const allowed = new Set(vars(Object.values(TEXTS.en.issues[code as keyof typeof TEXTS.en.issues]).join(" ")));
        expect(vars(entry.join(" ")).filter((v) => !allowed.has(v)), `${lang} ${code}`).toEqual([]);
      }
    }
  });
});
