import type { SchematicFile } from "../types";
import { useSchematicStore } from "../store";
import { TEXTS, type Lang } from "./texts";

/** Cada esquema se descarga sólo al abrirlo. */
const FILES = {
  tartanga: () => import("./examples/tartanga.json"),
  spot: () => import("./examples/spot.json"),
  faults: () => import("./examples/faults.json"),
};
export type ExampleId = keyof typeof FILES;
export const EXAMPLE_IDS = Object.keys(FILES) as ExampleId[];

/** Abre un ejemplo como esquema nuevo sin guardar. Si había algo dibujado, pregunta antes. */
export async function openExample(id: ExampleId, lang: Lang): Promise<void> {
  const s = useSchematicStore.getState(), t = TEXTS[lang].ui;
  if (!s.isDemo && s.nodes.some((n) => n.type === "device") && !window.confirm(t.replace)) return;
  const file = structuredClone((await FILES[id]()).default) as unknown as SchematicFile;
  s.newSchematic(file);
  s.setSchematicName(t[id]);
}
