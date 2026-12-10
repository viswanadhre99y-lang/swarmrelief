"use client";

import React from "react";
import { useRegionalMap } from "./useRegionalMap";
import type { RegionalMapProps } from "./useRegionalMap";
import "maplibre-gl/dist/maplibre-gl.css";

export function RegionalMap({
  scenario,
  depots,
  demandPoints,
  vehicles,
  edgeRisks,
  simTimeMin,
}: RegionalMapProps) {
  const { mapContainerRef, tileMode, webglReady } = useRegionalMap({ scenario, depots, demandPoints, vehicles, edgeRisks, simTimeMin });

  if (!webglReady) {
    return (
      <div className="relative flex h-full min-h-[320px] w-full flex-col items-center justify-center bg-[#020814] p-6 text-center">
        <p className="font-mono text-xs tracking-widest text-[#00e5ff] uppercase">
          REGIONAL TACTICAL MAP — {scenario.name.toUpperCase()}
        </p>
        <p className="mt-2 font-mono text-xs text-[#ffb300]">DEGRADED MODE (GRID)</p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-[4px]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        aria-label={`Regional tactical map for ${scenario.name}`}
      />

      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <span className="rounded-[2px] border border-[#00e5ff]/35 bg-[#02060d]/85 px-2.5 py-1 font-mono text-[11px] text-[#00e5ff]">
          {scenario.center[1].toFixed(4)}, {scenario.center[0].toFixed(4)}
        </span>
        <span
          className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] tracking-wider ${
            tileMode === "DEGRADED MODE (GRID)"
              ? "border-[#ffb300]/55 bg-[#02060d]/90 text-[#ffb300]"
              : "border-[#00ff9d]/40 bg-[#02060d]/85 text-[#00ff9d]"
          }`}
        >
          {tileMode === "CHECKING" ? "LINKING TILES..." : tileMode}
        </span>
        <span className="rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/85 px-2 py-1 font-mono text-[10px] text-[#a7c4cd]">
          {scenario.nodes.length} NODES • {scenario.edges.length} EDGES
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex flex-wrap items-center gap-3 rounded-[3px] border border-[#00e5ff]/25 bg-[#02060d]/85 px-2.5 py-1.5 font-mono text-[10px] text-[#a7c4cd]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rotate-45 bg-[#00ff9d]" /> Depot (3)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ff3d3d]" /> Risk &gt;0.80 / Bridge
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ffb300]" /> Risk 0.50–0.80
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-[#00e5ff]" /> Active Route
        </span>
      </div>
    </div>
  );
}
