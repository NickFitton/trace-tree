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

export type DirNode = { duration: number } & {
  children: Map<string, HeirarchyNode>;
};
export type TailNode = { duration: number } & Pick<
  ParsedTrace,
  "startTs" | "endTs"
>;
export type HeirarchyNode = DirNode | TailNode;
export const isTail = (node: HeirarchyNode): node is TailNode =>
  !!(node as TailNode).startTs && !!(node as TailNode).endTs;

export function buildHierarchy(
  events: ParsedTrace[]
): Map<string, HeirarchyNode> {
  const traceMap = new Map<string, HeirarchyNode>();
  events.forEach(({ pathSegments, duration, startTs, endTs }) => {
    dirtyWalkPath(traceMap, pathSegments, duration || 0, {
      startTs,
      endTs,
      duration: duration || 0,
    });
  });

  return traceMap;
}

const dirtyWalkPath = (
  map: Map<string, HeirarchyNode>,
  path: string[],
  duration: number,
  tail: TailNode
) => {
  const [step, ...rest] = path;
  if (!step) {
    return;
  }
  // If hit tail, set it
  if (rest.length === 0) {
    map.set(step, tail);
    return;
  }

  // Else we're walking
  if (!map.has(step)) {
    map.set(step, {
      duration: 0,
      children: new Map<string, HeirarchyNode>(),
    } satisfies HeirarchyNode);
  }

  // biome-ignore lint/style/noNonNullAssertion: <explanation>
  const nextStep = map.get(step)!;
  nextStep.duration += duration;
  if (isTail(nextStep)) {
    throw new Error("Hit tail whilst walking");
  }
  dirtyWalkPath(nextStep.children, rest, duration, tail);
};
