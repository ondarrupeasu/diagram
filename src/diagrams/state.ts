import { create } from "zustand";
import type { Flow, Format } from "./rules";
import { LANGS, type Lang } from "./texts";

const KEY = "diagrams-check";
interface Saved { lang: Lang; format: Format }

function load(): Saved {
  let saved: Partial<Saved> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { /* ajustes ilegibles: los de fábrica */ }
  const nav = (typeof navigator === "undefined" ? "es" : navigator.language ?? "es").slice(0, 2) as Lang;
  return {
    lang: LANGS.includes(saved.lang as Lang) ? saved.lang! : LANGS.includes(nav) ? nav : "en",
    format: saved.format === "4k" ? "4k" : "hd",
  };
}

interface CheckState extends Saved {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** «Ver señal»: animación encendida y sentido de cada conexión. */
  flowOn: boolean;
  setFlowOn: (on: boolean) => void;
  flow: Map<string, Flow>;
  setLang: (lang: Lang) => void;
  setFormat: (format: Format) => void;
}

export const useCheck = create<CheckState>((set, get) => {
  const save = (patch: Partial<Saved>) => {
    set(patch);
    try { localStorage.setItem(KEY, JSON.stringify({ lang: get().lang, format: get().format })); } catch { /* sin almacenamiento: vale para esta visita */ }
  };
  return { ...load(), open: false, setOpen: (open) => set({ open }),
    flowOn: false, setFlowOn: (flowOn) => set({ flowOn, flow: new Map() }), flow: new Map(),
    setLang: (lang) => save({ lang }), setFormat: (format) => save({ format }) };
});
