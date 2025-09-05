"use client";

import { useState } from "react";
import FileUpload from "@/components/FileUpload";
import { HeirarchyMap } from "@/components/TraceVisualization";
import {
  parseTraceFile,
  buildHierarchy,
  type HeirarchyNode,
} from "@/lib/trace-parser";

const formatDuration = (duration: number) => {
  if (duration > 1000000) {
    return `${(duration / 1000000).toFixed(2)}s`;
  }
  if (duration > 1000) {
    return `${(duration / 1000).toFixed(2)}ms`;
  }
  return `${duration}μs`;
};

export default function Home() {
  const [hierarchyData, setHierarchyData] = useState<
    Map<string, HeirarchyNode> | undefined
  >(undefined);
  const [stats, setStats] = useState<{
    totalDuration: number;
    fileCount: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (content: string) => {
    try {
      setError(null);
      const parsed = parseTraceFile(content);
      if (!parsed) {
        setError("Failed to parse trace file");
        return;
      }
      const hierarchy = buildHierarchy(parsed);
      setHierarchyData(hierarchy);

      setStats({
        totalDuration: parsed.reduce(
          (agg, next) => agg + (next.duration || 0),
          0,
        ),
        fileCount: parsed.length,
      });
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : "Failed to parse trace file",
      );
      setHierarchyData(undefined);
      setStats(null);
    }
  };

  return (
    <div>
      <div>
        <header>
          <h1>TypeScript Compiler Trace Analyzer</h1>
          <p>Analyze checkSourceFile actions from TypeScript compiler traces</p>
        </header>

        <div>
          <FileUpload onFileUpload={handleFileUpload} />

          {error && (
            <div>
              <div>Error</div>
              <div>{error}</div>
            </div>
          )}

          {stats && (
            <div>
              <h2>Analysis Summary</h2>
              <div>
                <div>
                  <span>Total Duration:</span>
                  <div>{formatDuration(stats.totalDuration)}</div>
                </div>
                <div>
                  <span>Files Checked:</span>
                  <div>{stats.fileCount}</div>
                </div>
              </div>
            </div>
          )}

          <div>
            <h2>File Hierarchy & Durations</h2>
            {hierarchyData ? (
              <HeirarchyMap
                heirarchyMap={hierarchyData}
                totalDuration={stats!.totalDuration}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
