import { Node, Edge } from "@xyflow/react";

export interface TraceEvent {
  ts: number;
  dur?: number;
  ph: string;
  name: string;
  cat: string;
  args?: unknown;
  pid: number;
  tid: number;
}

export interface CheckSourceFileEvent extends TraceEvent {
  name: "checkSourceFile";
  args: {
    path: string;
  };
  ph: "E" | "B";
}

export interface ParsedTrace {
  startTs: number;
  endTs: number;
  duration: number | null;
  pathSegments: string[];
}

const isCompleteParsedTrace = (
  event: Partial<ParsedTrace>
): event is ParsedTrace =>
  !!event.startTs && !!event.endTs && !!event.duration && !!event.pathSegments;

const objHasKeys = <T extends readonly string[]>(
  obj: object,
  keys: T
): obj is Record<T[number], unknown> => {
  const keySet = new Set(Object.keys(obj));
  return keys.every((k) => keySet.has(k));
};

const isCheckSourceFileEvent = (obj: unknown): obj is CheckSourceFileEvent => {
  if (
    typeof obj !== "object" ||
    obj === null ||
    obj === undefined ||
    !objHasKeys(obj, ["ts", "name", "cat", "ph"])
  ) {
    return false;
  }
  const { ts, name, cat, ph } = obj;
  if (
    typeof ts !== "number" ||
    typeof name !== "string" ||
    name !== "checkSourceFile" ||
    typeof cat !== "string" ||
    typeof ph !== "string" ||
    !["B", "E"].includes(ph)
  ) {
    return false;
  }
  return true;
};

export function parseTraceFile(content: string): ParsedTrace[] | null {
  const trace = JSON.parse(content);
  if (!Array.isArray(trace)) {
    return null;
  }

  const checkSourceFileEvents = trace
    .filter(isCheckSourceFileEvent)
    .reduce((agg, nx) => {
      const existing = agg[nx.args.path] || {
        pathSegments: nx.args.path.split("/").filter((str) => str),
      };
      if (nx.ph === "B") {
        existing.startTs = nx.ts;
      } else {
        existing.endTs = nx.ts;
      }
      if (existing.startTs && existing.endTs) {
        existing.duration = existing.endTs - existing.startTs;
      }
      agg[nx.args.path] = {
        ...existing,
        ...existing,
      };

      return agg;
    }, {} as Record<string, Partial<ParsedTrace>>);

  console.log(checkSourceFileEvents);
  return Object.values(checkSourceFileEvents).filter(isCompleteParsedTrace);
}

export type PathNode = Node<{ label: string; duration: number }>;

export type Heirarchy = {
  nodes: PathNode[];
  edges: Edge[];
};

export function buildHierarchy(events: ParsedTrace[]): Heirarchy {
  const { nodes, edges } = events.reduce(
    (agg, next) => {
      for (let i = 0; i < next.pathSegments.length; i++) {
        const name = next.pathSegments[i];
        const parent = next.pathSegments.slice(0, i).join("") || undefined;
        const path = parent ? [parent, name].join("") : name;
        const node: PathNode = agg.nodes.get(path) ?? {
          id: path,
          position: { x: 0, y: 0 },
          data: { label: name, duration: 0 },
        };

        if (parent) {
          agg.edges.push({
            id: agg.edges.length.toString(),
            source: parent,
            target: path,
          });
        }

        agg.nodes.set(path, {
          ...node,
          data: {
            ...node.data,
            duration: node.data.duration + (next.duration ?? 0),
          },
        });
      }
      return agg;
    },
    { nodes: new Map(), edges: [] } as {
      nodes: Map<string, PathNode>;
      edges: Edge[];
    }
  );

  return { nodes: [...nodes.values()], edges };
}
