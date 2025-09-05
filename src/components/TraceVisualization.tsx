"use client";

import { type HeirarchyNode, isTail } from "@/lib/trace-parser";

interface TraceVisualizationProps {
  name: string;
  data: HeirarchyNode;
  totalDuration: number;
}

export const HeirarchyMap = ({
  heirarchyMap,
  totalDuration,
}: {
  heirarchyMap: Map<string, HeirarchyNode>;
  totalDuration: number;
}) => {
  console.log(heirarchyMap);
  const entries = [...heirarchyMap.entries()];
  const totalDuration2 = entries.reduce(
    (agg, next) => agg + next[1].duration,
    0,
  );
  return (
    <div>
      {entries
        .toSorted(([nameA], [nameB]) => nameA.localeCompare(nameB))
        .map(([name, data]) => (
          <HeirarchyNodeComp
            key={name}
            name={name}
            data={data}
            totalDuration={totalDuration2}
          />
        ))}
    </div>
  );
};

function color(min: number, max: number, value: number): string {
  // Clamp value to [min, max]
  value = Math.max(min, Math.min(max, value));

  const mid = (min + max) / 4;

  let r: number, g: number, b: number;

  if (value <= mid) {
    // Interpolate between red (255,0,0) and white (255,255,255)
    const t = (value - min) / (mid - min);
    r = Math.round(255 * t);
    g = 255;
    b = Math.round(255 * t);
  } else {
    // Interpolate between white (255,255,255) and green (0,255,0)
    const t = (value - mid) / (max - mid);
    r = 255;
    g = Math.round(255 * (1 - t));
    b = Math.round(255 * (1 - t));
  }

  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

export default function HeirarchyNodeComp({
  name,
  data,
  totalDuration,
}: TraceVisualizationProps) {
  console.log(name, data.duration);
  return (
    <div style={{ paddingLeft: "1rem" }}>
      {isTail(data) ? (
        <div style={{ paddingLeft: "14px" }}>
          <span>{name}</span>{" "}
          <span
            style={{
              fontFamily: "monospace",
              color: color(0, totalDuration, data.duration),
            }}
          >
            {Math.floor(data.duration)}
          </span>
        </div>
      ) : (
        <details open={data.children.size === 1}>
          <summary>
            <span>{name}</span>{" "}
            <span
              style={{
                fontFamily: "monospace",
                color: color(0, totalDuration, data.duration),
              }}
            >
              {Math.floor(data.duration)}
            </span>
          </summary>

          <HeirarchyMap
            heirarchyMap={data.children}
            totalDuration={totalDuration}
          />
        </details>
      )}
    </div>
  );
}
