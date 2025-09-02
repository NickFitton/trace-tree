export interface TraceEvent {
  ts: number;
  dur?: number;
  ph: string;
  name: string;
  cat: string;
  args?: any;
  pid: number;
  tid: number;
}

export interface CheckSourceFileEvent extends TraceEvent {
  name: "checkSourceFile";
  args: {
    path: string;
  };
}

export interface ParsedTrace {
  events: CheckSourceFileEvent[];
  totalDuration: number;
  fileCount: number;
}

export interface HierarchicalNode {
  id: string;
  label: string;
  duration: number;
  path: string;
  children: HierarchicalNode[];
  startTime: number;
  endTime: number;
}

export function parseTraceFile(content: string): ParsedTrace {
  try {
    const trace = JSON.parse(content);
    const events = Array.isArray(trace) ? trace : trace.traceEvents || [];

    const checkSourceFileEvents = events.filter(
      (event: TraceEvent): event is CheckSourceFileEvent =>
        event.name === "checkSourceFile" &&
        event.ph === "X" &&
        event.dur !== undefined,
    );

    const totalDuration = checkSourceFileEvents.reduce(
      (sum, event) => sum + (event.dur || 0),
      0,
    );

    return {
      events: checkSourceFileEvents,
      totalDuration,
      fileCount: checkSourceFileEvents.length,
    };
  } catch (error) {
    throw new Error(`Failed to parse trace file: ${error}`);
  }
}

export function buildHierarchy(
  events: CheckSourceFileEvent[],
): HierarchicalNode[] {
  const pathMap = new Map<string, HierarchicalNode>();

  events.forEach((event) => {
    const path = event.args.path;
    const pathParts = path.split("/").filter((part) => part.length > 0);

    let currentPath = "";
    let currentParent: HierarchicalNode[] = [];

    pathParts.forEach((part, index) => {
      currentPath += (currentPath ? "/" : "") + part;

      if (!pathMap.has(currentPath)) {
        const isFile = index === pathParts.length - 1;
        const node: HierarchicalNode = {
          id: currentPath,
          label: part,
          duration: 0,
          path: currentPath,
          children: [],
          startTime: event.ts,
          endTime: event.ts + (event.dur || 0),
        };

        pathMap.set(currentPath, node);

        if (index === 0) {
          currentParent.push(node);
        } else {
          const parentPath = pathParts.slice(0, index).join("/");
          const parent = pathMap.get(parentPath);
          if (parent) {
            parent.children.push(node);
          }
        }

        if (isFile) {
          node.duration = event.dur || 0;
        }
      } else {
        const existing = pathMap.get(currentPath)!;
        if (index === pathParts.length - 1) {
          existing.duration += event.dur || 0;
          existing.endTime = Math.max(
            existing.endTime,
            event.ts + (event.dur || 0),
          );
          existing.startTime = Math.min(existing.startTime, event.ts);
        }
      }
    });
  });

  function aggregateDurations(nodes: HierarchicalNode[]): void {
    nodes.forEach((node) => {
      if (node.children.length > 0) {
        aggregateDurations(node.children);
        node.duration = node.children.reduce(
          (sum, child) => sum + child.duration,
          0,
        );
        node.startTime = Math.min(...node.children.map((c) => c.startTime));
        node.endTime = Math.max(...node.children.map((c) => c.endTime));
      }
    });
  }

  const rootNodes: HierarchicalNode[] = [];
  pathMap.forEach((node) => {
    const pathParts = node.path.split("/").filter((part) => part.length > 0);
    if (pathParts.length === 1) {
      rootNodes.push(node);
    }
  });

  aggregateDurations(rootNodes);

  return rootNodes.sort((a, b) => b.duration - a.duration);
}
