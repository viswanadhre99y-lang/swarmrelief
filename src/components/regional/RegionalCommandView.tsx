"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

import { CommandTopBar } from "./CommandTopBar";
import { AgentRoster } from "./AgentRoster";
import { CenterMapPanel } from "./CenterMapPanel";
import { ActivityPanel } from "./ActivityPanel";
import { RouteApprovalModal } from "./RouteApprovalModal";
import { OperationsPanel } from "./OperationsPanel";
import { DISASTER_ZONES } from "@/data/zones";
import { computeBaselineComparison } from "@/lib/baselineEngine";
import { useSwarmStore } from "@/store/swarmStore";

export function RegionalCommandView() {
  const selectedZoneId = useSwarmStore((s) => s.selectedZoneId);
  const simSpeed = useSwarmStore((s) => s.simSpeed);
  const simRunning = useSwarmStore((s) => s.simRunning);
  const simTimeMin = useSwarmStore((s) => s.simTimeMin);
  const simTick = useSwarmStore((s) => s.simTick);
  const muted = useSwarmStore((s) => s.muted);
  const approvalModalOpen = useSwarmStore((s) => s.approvalModalOpen);
  const sitrepText = useSwarmStore((s) => s.sitrepText);
  const sitrepMode = useSwarmStore((s) => s.sitrepMode);

  const scenario = useSwarmStore((s) => s.scenario);
  const depots = useSwarmStore((s) => s.depots);
  const demandPoints = useSwarmStore((s) => s.demandPoints);
  const vehicles = useSwarmStore((s) => s.vehicles);
  const edgeRisks = useSwarmStore((s) => s.edgeRisks);
  const floodedBridgeIds = useSwarmStore((s) => s.floodedBridgeIds);
  const reroutesCount = useSwarmStore((s) => s.reroutesCount);
  const logs = useSwarmStore((s) => s.logs);

  const selectZoneImmediate = useSwarmStore((s) => s.selectZoneImmediate);
  const exitToGlobe = useSwarmStore((s) => s.exitToGlobe);
  const setSimSpeed = useSwarmStore((s) => s.setSimSpeed);
  const toggleSimRunning = useSwarmStore((s) => s.toggleSimRunning);
  const resetScenario = useSwarmStore((s) => s.resetScenario);
  const stepSimulation = useSwarmStore((s) => s.stepSimulation);
  const toggleMute = useSwarmStore((s) => s.toggleMute);
  const setAboutOpen = useSwarmStore((s) => s.setAboutOpen);
  const setSitrep = useSwarmStore((s) => s.setSitrep);

  const zone =
    DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0];

  const [utcClock, setUtcClock] = useState("--:--:-- UTC");
  const lastSitrepTickRef = useRef<number>(-1);

  useEffect(() => {
    const update = () => {
      setUtcClock(new Date().toISOString().slice(11, 19) + " UTC");
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!simRunning) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dtSec = (now - last) / 1000;
      last = now;
      stepSimulation(dtSec);
    }, 50);

    return () => window.clearInterval(id);
  }, [simRunning, stepSimulation]);

  // Step 10: Commander generates sitrep every 2 minutes of sim time (non-blocking)
  useEffect(() => {
    if (simTick > 0 && simTick % 2 === 0 && lastSitrepTickRef.current !== simTick) {
      lastSitrepTickRef.current = simTick;
      const served = demandPoints.filter((d) => d.status === "served").length;
      fetch("/api/sitrep", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          context: {
            zoneName: scenario.name,
            simTimeMin: simTick,
            servedCount: served,
            totalDemand: demandPoints.length,
            reroutesCount,
            floodedBridges: floodedBridgeIds.length,
          },
        }),
      })
        .then((r) => r.json())
        .then((res: { text?: string; mode?: "llm" | "fallback" }) => {
          if (res.text) {
            setSitrep(res.text, res.mode === "llm" ? "llm" : "fallback");
          }
        })
        .catch(() => {
          // Non-blocking fallback
        });
    }
  }, [
    simTick,
    scenario.name,
    demandPoints,
    reroutesCount,
    floodedBridgeIds.length,
    setSitrep,
  ]);

  const metrics = useMemo(
    () =>
      computeBaselineComparison(
        demandPoints,
        vehicles,
        edgeRisks,
        floodedBridgeIds.length,
        simTimeMin
      ),
    [demandPoints, vehicles, edgeRisks, floodedBridgeIds.length, simTimeMin]
  );

  const { servedCount, enRouteCount, deliveringCount } = useMemo(() => ({
    servedCount: demandPoints.filter((d) => d.status === "served").length,
    enRouteCount: vehicles.filter((v) => v.status === "en_route").length,
    deliveringCount: vehicles.filter((v) => v.status === "delivering").length,
  }), [demandPoints, vehicles]);



  return (
    <div className="flex min-h-screen lg:h-screen w-full flex-col gap-2.5 p-2.5 overflow-x-hidden lg:overflow-hidden">
      <CommandTopBar
        zone={zone}
        scenario={scenario}
        demandPoints={demandPoints}
        vehicles={vehicles}
        simTimeMin={simTimeMin}
        simTick={simTick}
        simRunning={simRunning}
        simSpeed={simSpeed}
        muted={muted}
        utcClock={utcClock}
        toggleSimRunning={toggleSimRunning}
        setSimSpeed={setSimSpeed}
        resetScenario={resetScenario}
        setAboutOpen={setAboutOpen}
        selectZoneImmediate={selectZoneImmediate}
        toggleMute={toggleMute}
        exitToGlobe={exitToGlobe}
      />

      {/* MIDDLE 3-COLUMN GRID */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[255px_1fr_345px] gap-2.5 min-h-0">
        {/* LEFT PANEL: Agent Roster */}
        <AgentRoster
          floodedBridgeIds={floodedBridgeIds}
          enRouteCount={enRouteCount}
          reroutesCount={reroutesCount}
          deliveringCount={deliveringCount}
          servedCount={servedCount}
          demandPoints={demandPoints}
          depots={depots}
          edgeRisks={edgeRisks}
          approvalModalOpen={approvalModalOpen}
        />

        <CenterMapPanel
          scenario={scenario}
          depots={depots}
          demandPoints={demandPoints}
          vehicles={vehicles}
          edgeRisks={edgeRisks}
          simTimeMin={simTimeMin}
          metrics={metrics}
        />



        {/* RIGHT PANEL: Demand Queue / Fleet / Supply & Inventory */}
        <OperationsPanel
          scenario={scenario}
          depots={depots}
          demandPoints={demandPoints}
          vehicles={vehicles}
        />
      </div>

      {/* BOTTOM STRIP: Live Agent Activity Log + Sitrep */}
      <ActivityPanel logs={logs} sitrepMode={sitrepMode} sitrepText={sitrepText} />



      <RouteApprovalModal />
    </div>
  );
}
