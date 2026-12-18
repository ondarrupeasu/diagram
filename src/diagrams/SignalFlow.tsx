import type { CSSProperties } from "react";
import { useCheck } from "./state";
import "./flow.css";

/** Puntos que corren por un cable en el sentido de la señal. Se dibuja encima del cable, sin tocarlo. */
export default function SignalFlow({ id, path, color }: { id: string; path: string; color?: string }) {
  const flow = useCheck((s) => s.flow.get(id));
  if (!flow || !path) return null;
  const mark = { offsetPath: `path("${path}")` } as CSSProperties;
  return (
    <g className={`signal-flow signal-flow-${flow}`} data-print-hide style={{ color }}>
      {flow === "both" ? (
        <>
          <path className="signal-flow-dots" d={path} />
          <path className="signal-flow-dots signal-flow-return" d={path} />
        </>
      ) : flow === "broken" ? (
        <>
          <path className="signal-flow-stop" d={path} />
          <circle className="signal-flow-fault" r={10} style={mark} />
          <path className="signal-flow-cross" d="M-4,-4 L4,4 M-4,4 L4,-4" style={mark} />
        </>
      ) : (
        <>
          <path className="signal-flow-dots" d={path} />
          <path className="signal-flow-arrow" d={flow === "back" ? "M6,-6 L-6,0 L6,6 Z" : "M-6,-6 L6,0 L-6,6 Z"} style={mark} />
        </>
      )}
    </g>
  );
}
