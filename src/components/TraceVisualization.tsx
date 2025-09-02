"use client";

import { useCallback, useMemo } from "react";
import {
  ReactFlow,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Background,
  Controls,
  MiniMap,
  NodeTypes,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { HierarchicalNode } from "@/lib/trace-parser";

interface FileNodeData {
  label: string;
  duration: number;
  path: string;
  isDirectory: boolean;
}

function FileNode({ data }: { data: FileNodeData }) {
  const formatDuration = (duration: number) => {
    if (duration > 1000000) {
      return `${(duration / 1000000).toFixed(1)}s`;
    }
    if (duration > 1000) {
      return `${(duration / 1000).toFixed(1)}ms`;
    }
    return `${duration}μs`;
  };

  const getIntensityColor = (duration: number, maxDuration: number) => {
    const intensity = Math.min(duration / maxDuration, 1);
    const hue = 120 - intensity * 120; // Green to red
    return `hsl(${hue}, 70%, 50%)`;
  };

  return (
    <div
      className={`px-3 py-2 shadow-lg rounded-lg border-2 min-w-32 ${
        data.isDirectory
          ? "bg-slate-800 border-slate-600"
          : "bg-slate-900 border-slate-500"
      }`}
      style={{
        borderColor: data.isDirectory
          ? undefined
          : getIntensityColor(data.duration, 10000000),
      }}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400" />
      <div className="text-sm font-medium text-white truncate max-w-48">
        {data.label}
      </div>
      <div className="text-xs text-slate-300 mt-1">
        {formatDuration(data.duration)}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-slate-400"
      />
    </div>
  );
}

const nodeTypes: NodeTypes = {
  fileNode: FileNode,
};

interface TraceVisualizationProps {
  hierarchyData: HierarchicalNode[];
}

export default function TraceVisualization({
  hierarchyData,
}: TraceVisualizationProps) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    let nodeIndex = 0;

    function processNode(
      node: HierarchicalNode,
      level: number,
      parentId?: string,
    ): void {
      const nodeId = `node-${nodeIndex++}`;
      const x = level * 200;
      const y = nodes.filter((n) => n.position.x === x).length * 100;

      nodes.push({
        id: nodeId,
        type: "fileNode",
        position: { x, y },
        data: {
          label: node.label,
          duration: node.duration,
          path: node.path,
          isDirectory: node.children.length > 0,
        },
      });

      if (parentId) {
        edges.push({
          id: `edge-${parentId}-${nodeId}`,
          source: parentId,
          target: nodeId,
          type: "smoothstep",
          style: { stroke: "#64748b", strokeWidth: 2 },
        });
      }

      node.children.forEach((child) => {
        processNode(child, level + 1, nodeId);
      });
    }

    hierarchyData.forEach((rootNode) => {
      processNode(rootNode, 0);
    });

    return { nodes, edges };
  }, [hierarchyData]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  if (hierarchyData.length === 0) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-400">
        No trace data available. Upload a TypeScript compiler trace file to
        begin analysis.
      </div>
    );
  }

  return (
    <div className="h-96 bg-slate-950 rounded-lg border border-slate-700">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        className="bg-slate-950"
        fitView
      >
        <Background color="#374151" />
        <Controls className="!bg-slate-800 !border-slate-600" />
        <MiniMap
          className="!bg-slate-800 !border-slate-600"
          nodeColor="#64748b"
          maskColor="rgba(15, 23, 42, 0.8)"
        />
      </ReactFlow>
    </div>
  );
}
