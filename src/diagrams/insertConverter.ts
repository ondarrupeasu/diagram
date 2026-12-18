/* Arreglo de un toque: cambia un cable por el mismo recorrido con un conversor en medio.
 * Usa la inserción de adaptadores del propio editor, que es una sola acción de deshacer. */
import { useSchematicStore } from "../store";
import { fetchTemplates, getTemplateById } from "../templateApi";
import { DEVICE_TEMPLATES } from "../deviceLibrary";
import { effectiveSignalType, resolveSignalBridgePorts } from "../connectorTypes";
import { findPortByHandle } from "../portHandles";
import type { DeviceData } from "../types";
import type { Fix, Format } from "./rules";

const id = (n: string) => `c0a80101-${n}`;
/** Conversores concretos de la biblioteca: [para HD, para 4K]. Vienen incluidos en el programa. */
export const CONVERTER_IDS: Record<Fix["kind"], Record<Format, string>> = {
  "sdi>hdmi": { hd: id("0006-4000-8000-000000000006"), "4k": id("0052-4000-8000-000000000082") },
  "hdmi>sdi": { hd: id("0007-4000-8000-000000000007"), "4k": id("0053-4000-8000-000000000083") },
  "sdi>audio": { hd: id("0031-4000-8000-000000000049"), "4k": id("0031-4000-8000-000000000049") },
  "audio>sdi": { hd: id("0032-4000-8000-000000000050"), "4k": id("0032-4000-8000-000000000050") },
  down: { hd: id("0194-4000-8000-000000000404"), "4k": id("0194-4000-8000-000000000404") },
};

const find = (templateId: string) => getTemplateById(templateId) ?? DEVICE_TEMPLATES.find((t) => t.id === templateId);

export async function insertConverter(fix: Fix, format: Format): Promise<boolean> {
  const templateId = CONVERTER_IDS[fix.kind][format];
  let template = find(templateId);
  if (!template) {
    await fetchTemplates().catch(() => undefined);
    template = find(templateId);
  }
  const s = useSchematicStore.getState(), edge = s.edges.find((e) => e.id === fix.edgeId);
  if (!template || !edge?.sourceHandle || !edge.targetHandle) return false;
  const port = (nodeId: string, handle: string) => {
    const node = s.nodes.find((n) => n.id === nodeId);
    const p = node?.type === "device" ? findPortByHandle(node.data as DeviceData, handle) : undefined;
    return p && { ...p, signalType: effectiveSignalType(p, nodeId, s.edges) };
  };
  const sourcePort = port(edge.source, edge.sourceHandle), targetPort = port(edge.target, edge.targetHandle);
  if (!sourcePort || !targetPort || !resolveSignalBridgePorts(template, sourcePort.signalType, targetPort.signalType)) return false;
  useSchematicStore.setState({
    pendingIncompatibleConnection: {
      connection: { source: edge.source, target: edge.target, sourceHandle: edge.sourceHandle, targetHandle: edge.targetHandle },
      sourcePort, targetPort, reason: "signal-mismatch", replaceEdgeId: edge.id,
    },
  });
  return useSchematicStore.getState().insertAdapterBetween(template);
}
