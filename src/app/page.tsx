"use client";

import { useState } from "react";
import FileUpload from "@/components/FileUpload";
import TraceVisualization from "@/components/TraceVisualization";
import {
  parseTraceFile,
  buildHierarchy,
  type HierarchicalNode,
} from "@/lib/trace-parser";

export default function Home() {
  const [hierarchyData, setHierarchyData] = useState<HierarchicalNode[]>([]);
  const [stats, setStats] = useState<{
    totalDuration: number;
    fileCount: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (content: string) => {
    try {
      setError(null);
      const parsed = parseTraceFile(content);
      const hierarchy = buildHierarchy(parsed.events);
      setHierarchyData(hierarchy);
      setStats({
        totalDuration: parsed.totalDuration,
        fileCount: parsed.fileCount,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to parse trace file",
      );
      setHierarchyData([]);
      setStats(null);
    }
  };

  const formatDuration = (duration: number) => {
    if (duration > 1000000) {
      return `${(duration / 1000000).toFixed(2)}s`;
    }
    if (duration > 1000) {
      return `${(duration / 1000).toFixed(2)}ms`;
    }
    return `${duration}μs`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="container mx-auto p-6">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            TypeScript Compiler Trace Analyzer
          </h1>
          <p className="text-slate-400">
            Analyze checkSourceFile actions from TypeScript compiler traces
          </p>
        </header>

        <div className="space-y-6">
          <FileUpload onFileUpload={handleFileUpload} />

          {error && (
            <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
              <div className="text-red-300 font-medium">Error</div>
              <div className="text-red-200 text-sm mt-1">{error}</div>
            </div>
          )}

          {stats && (
            <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-3">
                Analysis Summary
              </h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-slate-400">Total Duration:</span>
                  <div className="text-white font-medium">
                    {formatDuration(stats.totalDuration)}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400">Files Checked:</span>
                  <div className="text-white font-medium">
                    {stats.fileCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
            <h2 className="text-lg font-semibold text-white mb-4">
              File Hierarchy & Durations
            </h2>
            <TraceVisualization hierarchyData={hierarchyData} />
          </div>
        </div>
      </div>
    </div>
  );
}
