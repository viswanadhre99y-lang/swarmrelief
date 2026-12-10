"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DISASTER_ZONES, STATIC_AGENTS } from "@/data/zones";
import { computeBaselineComparison } from "@/lib/baselineEngine";
import { DisasterInjectionType, SimSpeed, useSwarmStore } from "@/store/swarmStore";
import { SupplyBundle } from "@/types/scenario";
import { HudPanel } from "@/components/hud/HudPanel";
import { ArcReactorRing } from "@/components/hud/ArcReactorRing";
import { RegionalMap } from "./RegionalMap";

const SPEED_OPTIONS: SimSpeed[] = [1, 5, 20];

const DISASTER_OPTIONS: Array<{
  type: DisasterInjectionType;
  label: string;
  desc: string;
}> = [
  {
    type: "bridge_floods",
    label: "Bridge Floods",
    desc: "Submerge Musi bridges (>0.80 risk) & force dry-bypass reroutes",
  },
  {
    type: "truck_breakdown",
    label: "Truck Breakdown",
    desc: "Stall an active truck & trigger cargo handoff to nearest 4x4",
  },
  {
    type: "supplier_declines",
    label: "Supplier Declines",
    desc: "DEP-EAST unavailable; renegotiate stock with DEP-NORTH",
  },
  {
    type: "demand_surge",
    label: "Surge of New Requests",
    desc: "Spawn 2 critical flood requests & re-rank Demand Queue",
  },
];

function formatSimClock(simTimeMin: number): string {
  const total = Math.max(0, Math.floor(simTimeMin));
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `T+${hh}:${mm}`;
}

function vehicleStatusBadge(status: "idle" | "en_route" | "delivering") {
  switch (status) {
    case "en_route":
      return {
        label: "EN ROUTE",
        cls: "border-[#00e5ff]/55 bg-[#00e5ff]/15 text-[#00e5ff]",
      };
    case "delivering":
      return {
        label: "DELIVERING",
        cls: "border-[#00ff9d]/55 bg-[#00ff9d]/15 text-[#00ff9d]",
      };
    default:
      return {
        label: "IDLE",
        cls: "border-[#c8f7ff]/30 bg-[#c8f7ff]/10 text-[#c8f7ff]/75",
      };
  }
}

export function RegionalCommandView() {
  const selectedZoneId = useSwarmStore((s) => s.selectedZoneId);
  const simSpeed = useSwarmStore((s) => s.simSpeed);
  const simRunning = useSwarmStore((s) => s.simRunning);
  const simTimeMin = useSwarmStore((s) => s.simTimeMin);
  const simTick = useSwarmStore((s) => s.simTick);
  const muted = useSwarmStore((s) => s.muted);
  const rightTab = useSwarmStore((s) => s.rightTab);
  const approvalModalOpen = useSwarmStore((s) => s.approvalModalOpen);
  const lastActionNotice = useSwarmStore((s) => s.lastActionNotice);
  const flashingAlert = useSwarmStore((s) => s.flashingAlert);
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
  const setRightTab = useSwarmStore((s) => s.setRightTab);
  const setApprovalModalOpen = useSwarmStore((s) => s.setApprovalModalOpen);
  const setAboutOpen = useSwarmStore((s) => s.setAboutOpen);
  const setLastActionNotice = useSwarmStore((s) => s.setLastActionNotice);
  const clearAlert = useSwarmStore((s) => s.clearAlert);
  const injectDisaster = useSwarmStore((s) => s.injectDisaster);
  const applyParsedSupply = useSwarmStore((s) => s.applyParsedSupply);
  const approveAmberRoute = useSwarmStore((s) => s.approveAmberRoute);
  const rejectAmberRoute = useSwarmStore((s) => s.rejectAmberRoute);
  const setSitrep = useSwarmStore((s) => s.setSitrep);

  const zone =
    DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0];

  const [utcClock, setUtcClock] = useState("--:--:-- UTC");
  const [injectMenuOpen, setInjectMenuOpen] = useState(false);
  const [expandedDemandId, setExpandedDemandId] = useState<string | null>(null);
  const [supplierMsg, setSupplierMsg] = useState("");
  const [parsingSupply, setParsingSupply] = useState(false);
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
      fetch("/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "sitrep",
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

  const servedCount = demandPoints.filter((d) => d.status === "served").length;
  const enRouteCount = vehicles.filter((v) => v.status === "en_route").length;
  const deliveringCount = vehicles.filter((v) => v.status === "delivering").length;

  const handleParseSupply = async () => {
    const trimmed = supplierMsg.trim();
    if (!trimmed || parsingSupply) return;
    setParsingSupply(true);
    try {
      const res = await fetch("/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "parse_supply", text: trimmed }),
      });
      const data = (await res.json()) as { parsed?: SupplyBundle };
      if (data.parsed) {
        applyParsedSupply(depots[0]?.id ?? "DEP-NORTH", data.parsed);
        setSupplierMsg("");
      }
    } catch {
      setLastActionNotice("Unable to parse supplier message.");
    } finally {
      setParsingSupply(false);
    }
  };

  return (
    <div className="flex min-h-screen lg:h-screen w-full flex-col gap-2.5 p-2.5 overflow-x-hidden lg:overflow-hidden">
      {/* TOP BAR */}
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="hud-glass relative z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-[4px] px-3.5 py-2"
      >
        <div className="flex items-center gap-3 min-w-0">
          <ArcReactorRing size={34} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm font-bold tracking-[0.16em] text-[#00e5ff] uppercase">
                SWARMRELIEF
              </span>
              <span className="text-[#00e5ff]/45">/</span>
              <h1 className="font-display text-xs sm:text-sm font-semibold tracking-wider text-[#c8f7ff] uppercase truncate">
                {scenario.name}
              </h1>
            </div>
            <p className="font-mono text-[10px] text-[#c8f7ff]/70 truncate">
              {scenario.corridor.toUpperCase()} • {scenario.depots.length} DEPOTS •{" "}
              {demandPoints.length} DEMAND • {vehicles.length} FLEET
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span
            aria-label="Simulation clock"
            className="rounded-[2px] border border-[#00ff9d]/45 bg-[#02060d]/85 px-2.5 py-1 font-bold text-[#00ff9d]"
          >
            SIM {formatSimClock(simTimeMin)} (TICK {simTick})
          </span>

          <button
            type="button"
            onClick={toggleSimRunning}
            aria-label={simRunning ? "Pause simulation" : "Play simulation"}
            aria-pressed={simRunning}
            className={`rounded-[2px] border px-2.5 py-1 font-bold tracking-wider transition-colors cursor-pointer ${
              simRunning
                ? "border-[#ffb300]/65 bg-[#ffb300]/15 text-[#ffb300] hover:bg-[#ffb300]/25"
                : "border-[#00ff9d]/65 bg-[#00ff9d]/15 text-[#00ff9d] hover:bg-[#00ff9d]/25"
            }`}
          >
            {simRunning ? "PAUSE" : "PLAY"}
          </button>

          <div
            className="flex items-center rounded-[2px] border border-[#00e5ff]/30 bg-[#02060d]/80 p-0.5"
            role="group"
            aria-label="Simulation speed control"
          >
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSimSpeed(spd)}
                aria-label={`Set simulation speed to ${spd}x`}
                aria-pressed={simSpeed === spd}
                className={`px-2 py-0.5 text-[11px] rounded-[2px] transition-colors cursor-pointer ${
                  simSpeed === spd
                    ? "bg-[#00e5ff]/25 text-[#00e5ff] font-bold"
                    : "text-[#c8f7ff]/65 hover:text-[#c8f7ff]"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetScenario}
            aria-label="Reset Scenario"
            className="rounded-[2px] border border-[#00e5ff]/35 bg-[#02060d]/80 px-2.5 py-1 text-[#c8f7ff] hover:border-[#00e5ff] hover:text-[#00e5ff] transition-colors cursor-pointer"
          >
            RESET SCENARIO
          </button>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            aria-label="About and How It Works"
            className="rounded-[2px] border border-[#00e5ff]/40 bg-[#02060d]/80 px-2.5 py-1 text-[#00e5ff] hover:bg-[#00e5ff]/15 transition-colors cursor-pointer"
          >
            ABOUT
          </button>

          <label className="flex items-center gap-1.5 rounded-[2px] border border-[#00e5ff]/30 bg-[#02060d]/85 px-2 py-1 text-[#c8f7ff]">
            <span className="text-[10px] text-[#00e5ff] tracking-wider">SCENARIO</span>
            <select
              aria-label="Select disaster scenario"
              value={zone.id}
              onChange={(e) => selectZoneImmediate(e.target.value)}
              className="bg-transparent text-[11px] text-[#c8f7ff] outline-none cursor-pointer"
            >
              {DISASTER_ZONES.map((z) => (
                <option key={z.id} value={z.id} className="bg-[#02060d] text-[#c8f7ff]">
                  {z.name}
                </option>
              ))}
            </select>
          </label>

          <span
            aria-label="UTC clock"
            className="hidden xl:inline-block rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/80 px-2 py-1 text-[#00e5ff]"
          >
            {utcClock}
          </span>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute HUD audio" : "Mute HUD audio"}
            aria-pressed={!muted}
            className={`rounded-[2px] border px-2 py-1 transition-colors cursor-pointer ${
              muted
                ? "border-[#00e5ff]/30 bg-[#02060d]/80 text-[#c8f7ff]/70 hover:text-[#00e5ff]"
                : "border-[#00ff9d]/50 bg-[#00ff9d]/15 text-[#00ff9d]"
            }`}
          >
            {muted ? "MUTE" : "AUDIO"}
          </button>

          <button
            type="button"
            onClick={exitToGlobe}
            aria-label="Exit to Globe"
            className="rounded-[2px] border border-[#00e5ff]/60 bg-[#00e5ff]/15 px-3 py-1 font-bold tracking-wider text-[#00e5ff] hover:bg-[#00e5ff]/25 transition-colors cursor-pointer"
          >
            EXIT TO GLOBE
          </button>
        </div>
      </motion.header>

      {/* MIDDLE 3-COLUMN GRID */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[255px_1fr_345px] gap-2.5 min-h-0">
        {/* LEFT PANEL: Agent Roster */}
        <HudPanel
          title="Agent Roster"
          badge="6/6 ONLINE"
          direction="left"
          delay={0.08}
          className="flex flex-col min-h-0"
          bodyClassName="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-2"
        >
          {STATIC_AGENTS.map((agent) => {
            const dynamicTask =
              agent.id === "sensing"
                ? `${floodedBridgeIds.length}/3 Musi bridges >0.80 risk`
                : agent.id === "routing"
                  ? `${enRouteCount} active • ${reroutesCount} risk reroutes`
                  : agent.id === "dispatch"
                    ? `${enRouteCount} en route • ${deliveringCount} delivering`
                    : agent.id === "demand"
                      ? `${servedCount}/${demandPoints.length} demand points served`
                      : agent.task;

            return (
              <div
                key={agent.id}
                className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          agent.status === "ALERT" ? "#ffb300" : "#00ff9d",
                        boxShadow:
                          agent.status === "ALERT"
                            ? "0 0 8px #ffb300"
                            : "0 0 8px #00ff9d",
                      }}
                    />
                    <span className="font-display text-[11px] font-bold tracking-wider text-[#c8f7ff] uppercase truncate">
                      {agent.name}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#00e5ff]">
                    {agent.confidence}%
                  </span>
                </div>
                <p className="mt-1 font-sans text-xs leading-snug text-[#c8f7ff]/75">
                  {dynamicTask}
                </p>
              </div>
            );
          })}
        </HudPanel>

        {/* CENTER: MapLibre + Metrics Widget + Inject Disaster */}
        <HudPanel
          direction="none"
          delay={0.14}
          className="relative flex flex-col min-h-[380px] lg:min-h-0 overflow-hidden"
          bodyClassName="relative flex-1 h-full"
        >
          <RegionalMap
            scenario={scenario}
            depots={depots}
            demandPoints={demandPoints}
            vehicles={vehicles}
            edgeRisks={edgeRisks}
            simTimeMin={simTimeMin}
          />

          {/* Flashing Disaster Alert Banner */}
          <AnimatePresence>
            {flashingAlert && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="hud-glass hud-glass-red absolute top-12 right-3 z-20 flex items-center gap-2 rounded-[3px] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ff3d3d] animate-pulse"
              >
                <span>{flashingAlert}</span>
                <button
                  type="button"
                  onClick={clearAlert}
                  aria-label="Clear disaster alert"
                  className="text-[#c8f7ff] hover:text-[#ff3d3d] cursor-pointer"
                >
                  ✕
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Step 11: Live SwarmRelief vs Naive Baseline Metrics Widget */}
          <div
            aria-label="SwarmRelief vs naive baseline metrics"
            className="hud-glass absolute top-12 left-3 z-10 w-[265px] rounded-[4px] p-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-[10px] font-bold tracking-widest text-[#00e5ff] uppercase">
                SWARM VS BASELINE
              </span>
              <span className="font-mono text-[9px] text-[#00ff9d]">
                +{Math.max(0, metrics.coverageDeltaPct)}% SERVED
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#c8f7ff]/60">COVERAGE</div>
                <div className="font-display text-xs font-bold text-[#00ff9d]">
                  {metrics.swarmCoveragePct}% vs {metrics.baselineCoveragePct}%
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#c8f7ff]/60">AVG DELIVERY</div>
                <div className="font-display text-xs font-bold text-[#00e5ff]">
                  {metrics.swarmAvgDeliveryMin}m ({metrics.deliveryTimeDeltaPct}%)
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#c8f7ff]/60">UNMET DEMAND</div>
                <div className="font-display text-xs font-bold text-[#ffb300]">
                  {metrics.swarmUnmetDemand} vs {metrics.baselineUnmetDemand}
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#c8f7ff]/60">RISK EXPOSURE</div>
                <div className="font-display text-xs font-bold text-[#c8f7ff]">
                  {metrics.swarmRiskExposure} vs {metrics.baselineRiskExposure}
                </div>
              </div>
            </div>
          </div>

          {/* Floating Action Buttons + Step 8 Inject Disaster Menu */}
          <div className="absolute bottom-3 right-3 z-20 flex flex-col items-end gap-2">
            <AnimatePresence>
              {injectMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="hud-glass hud-glass-red w-[280px] rounded-[4px] p-2.5 space-y-1.5"
                >
                  <div className="font-display text-[10px] font-bold tracking-widest text-[#ff3d3d] uppercase">
                    SELECT DISASTER EVENT
                  </div>
                  {DISASTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        injectDisaster(opt.type);
                        setInjectMenuOpen(false);
                      }}
                      aria-label={`Inject ${opt.label}`}
                      className="w-full text-left rounded-[3px] border border-[#ff3d3d]/35 bg-[#02060d]/85 px-2.5 py-1.5 hover:border-[#ff3d3d] hover:bg-[#ff3d3d]/15 transition-colors cursor-pointer"
                    >
                      <div className="font-mono text-[11px] font-bold text-[#ff3d3d]">
                        {opt.label}
                      </div>
                      <div className="font-sans text-[10px] text-[#c8f7ff]/75">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setApprovalModalOpen(true)}
                aria-label="Open Commander Approval Gate"
                className="rounded-[3px] border border-[#ffb300]/65 bg-[#02060d]/90 px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#ffb300] hover:bg-[#ffb300]/15 transition-colors cursor-pointer"
              >
                APPROVAL GATE
              </button>
              <button
                type="button"
                onClick={() => setInjectMenuOpen((v) => !v)}
                aria-label="Inject Disaster"
                aria-expanded={injectMenuOpen}
                className="rounded-[3px] border border-[#ff3d3d] bg-[#ff3d3d]/20 px-4 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-[#ff3d3d] shadow-[0_0_16px_rgba(255,61,61,0.35)] hover:bg-[#ff3d3d]/30 transition-colors cursor-pointer"
              >
                INJECT DISASTER
              </button>
            </div>
          </div>

          <AnimatePresence>
            {lastActionNotice && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="hud-glass hud-glass-amber absolute bottom-14 right-3 z-10 flex items-center gap-2 rounded-[3px] px-3 py-1.5 font-mono text-[11px] text-[#ffb300]"
              >
                <span>{lastActionNotice}</span>
                <button
                  type="button"
                  onClick={() => setLastActionNotice(null)}
                  aria-label="Dismiss notice"
                  className="text-[#c8f7ff]/70 hover:text-[#c8f7ff] cursor-pointer"
                >
                  ✕
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </HudPanel>

        {/* RIGHT PANEL: Demand Queue / Fleet / Supply & Inventory */}
        <HudPanel
          title="Operations"
          direction="right"
          delay={0.12}
          className="flex flex-col min-h-0"
          headerRight={
            <div className="flex gap-1 font-mono text-[10px]" role="tablist">
              {(
                [
                  {
                    id: "demand",
                    label: `DEMAND (${demandPoints.length})`,
                    aria: "Demand Queue tab",
                  },
                  {
                    id: "fleet",
                    label: `FLEET (${vehicles.length})`,
                    aria: "Fleet tab",
                  },
                  {
                    id: "inventory",
                    label: `STOCK (${depots.length})`,
                    aria: "Inventory Stock tab",
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-label={tab.aria}
                  aria-selected={rightTab === tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={`rounded-[2px] border px-2 py-0.5 transition-colors cursor-pointer ${
                    rightTab === tab.id
                      ? "border-[#00e5ff] bg-[#00e5ff]/20 text-[#00e5ff] font-bold"
                      : "border-[#00e5ff]/20 text-[#c8f7ff]/65 hover:text-[#c8f7ff]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          }
          bodyClassName="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-2"
        >
          {rightTab === "demand" &&
            demandPoints.map((item) => {
              const statusColor =
                item.status === "served"
                  ? "border-[#00ff9d]/50 bg-[#00ff9d]/15 text-[#00ff9d]"
                  : item.status === "assigned"
                    ? "border-[#00e5ff]/50 bg-[#00e5ff]/15 text-[#00e5ff]"
                    : "border-[#ffb300]/50 bg-[#ffb300]/15 text-[#ffb300]";
              const isExpanded = expandedDemandId === item.id;
              const popNorm = Math.min(1, item.population / 2200).toFixed(2);
              const waitNorm = Math.min(1, item.hoursSinceLastDelivery / 10).toFixed(2);

              return (
                <div
                  key={item.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-[11px] font-bold text-[#c8f7ff] truncate">
                        {item.name}
                      </div>
                      <div className="font-sans text-xs text-[#c8f7ff]/75">
                        {item.type.toUpperCase()} • {item.area} • Pop{" "}
                        {item.population.toLocaleString("en-US")} (
                        {Math.round(item.vulnerableShare * 100)}% vuln)
                      </div>
                    </div>
                    <span className="shrink-0 rounded-[2px] border border-[#ff3d3d]/45 bg-[#ff3d3d]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#ff3d3d]">
                      {item.urgencyScore.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#c8f7ff]/70">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDemandId(isExpanded ? null : item.id)
                      }
                      aria-label={`Explain urgency score for ${item.name}`}
                      className="rounded-[2px] border border-[#00e5ff]/30 px-1.5 py-0.5 text-[9px] text-[#00e5ff] hover:bg-[#00e5ff]/15 cursor-pointer"
                    >
                      {isExpanded ? "HIDE FORMULA" : "EXPLAIN"}
                    </button>
                    <span
                      className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-bold uppercase ${statusColor}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  {isExpanded && (
                    <div className="mt-2 rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/90 p-1.5 font-mono text-[9.5px] text-[#c8f7ff]/85">
                      0.35*{popNorm} (pop) + 0.25*{item.vulnerableShare.toFixed(2)}{" "}
                      (vuln) + 0.25*{item.itemCriticality.toFixed(2)} (crit) + 0.15*
                      {waitNorm} (wait) ={" "}
                      <span className="text-[#00ff9d] font-bold">
                        {item.urgencyScore.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

          {rightTab === "fleet" &&
            vehicles.map((unit) => {
              const badge = vehicleStatusBadge(unit.status);
              return (
                <div
                  key={unit.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#00e5ff]">
                      {unit.callsign}{" "}
                      <span className="font-mono text-[10px] text-[#c8f7ff]/65">
                        ({unit.type.toUpperCase()} • CAP {unit.capacity})
                      </span>
                    </span>
                    <span
                      className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#c8f7ff]/75">
                    <span className="truncate">
                      {unit.targetDemandName
                        ? `→ ${unit.targetDemandName}`
                        : `Staged at ${unit.nodeId}`}
                    </span>
                    <span className="shrink-0 text-[#00ff9d]">
                      {unit.status === "en_route"
                        ? `ETA ${unit.etaMin.toFixed(1)}m`
                        : unit.status === "delivering"
                          ? `UNLOAD ${unit.deliveringRemainingMin.toFixed(1)}m`
                          : `DONE ${unit.deliveriesCompleted}`}
                    </span>
                  </div>
                </div>
              );
            })}

          {rightTab === "inventory" && (
            <div className="space-y-2.5">
              {depots.map((depot, idx) => (
                <div
                  key={depot.id}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[11px] font-bold text-[#00ff9d] truncate">
                      {depot.name}
                    </span>
                    <span className="font-mono text-[10px] text-[#00e5ff]">
                      CONF {96 - idx * 2}%
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-1 font-mono text-[10px] text-center">
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#c8f7ff]/55">H2O</div>
                      <div className="font-bold text-[#00e5ff]">{depot.inventory.water}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#c8f7ff]/55">FOOD</div>
                      <div className="font-bold text-[#00e5ff]">{depot.inventory.food}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#c8f7ff]/55">ORS</div>
                      <div className="font-bold text-[#00ff9d]">{depot.inventory.ors}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#c8f7ff]/55">MED</div>
                      <div className="font-bold text-[#ffb300]">{depot.inventory.medicine}</div>
                    </div>
                    <div className="rounded-[2px] bg-[#02060d]/85 p-1 border border-[#00e5ff]/15">
                      <div className="text-[#c8f7ff]/55">BLNK</div>
                      <div className="font-bold text-[#c8f7ff]">{depot.inventory.blankets}</div>
                    </div>
                  </div>
                  {depot.inventory.ors < 2500 && (
                    <p className="mt-1.5 font-mono text-[9.5px] text-[#ffb300]">
                      SUBSTITUTION: Low ORS → suggest Water Purification Tablets
                    </p>
                  )}
                </div>
              ))}

              {/* Step 9: Paste messy supplier message box */}
              <div className="rounded-[3px] border border-[#00e5ff]/30 bg-[#020814]/85 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[10px] font-bold tracking-wider text-[#00e5ff] uppercase">
                    SUPPLY AGENT PARSER
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSupplierMsg(
                        "Sending 600 water, 400 food kits, 350 ORS, 80 medicine, 150 blankets to Secunderabad"
                      )
                    }
                    aria-label="Load sample supplier message"
                    className="font-mono text-[9.5px] text-[#00ff9d] hover:underline cursor-pointer"
                  >
                    LOAD SAMPLE
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={supplierMsg}
                  onChange={(e) => setSupplierMsg(e.target.value)}
                  placeholder="Paste messy supplier message (e.g. 500 water, 200 ORS)..."
                  aria-label="Paste messy supplier message"
                  className="mt-1.5 w-full rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d] p-1.5 font-mono text-[10px] text-[#c8f7ff] outline-none focus:border-[#00e5ff]"
                />
                <button
                  type="button"
                  onClick={handleParseSupply}
                  disabled={parsingSupply || !supplierMsg.trim()}
                  aria-label="Parse supplier message"
                  className="mt-1.5 w-full rounded-[2px] border border-[#00ff9d]/55 bg-[#00ff9d]/15 py-1 font-mono text-[10px] font-bold text-[#00ff9d] hover:bg-[#00ff9d]/25 disabled:opacity-45 cursor-pointer"
                >
                  {parsingSupply ? "PARSING..." : "PARSE & ADD TO DEPOT"}
                </button>
              </div>
            </div>
          )}
        </HudPanel>
      </div>

      {/* BOTTOM STRIP: Live Agent Activity Log + Sitrep */}
      <HudPanel
        title="Swarm Activity Log & Sitrep"
        badge="REAL-TIME TELEMETRY"
        direction="bottom"
        delay={0.18}
        className="shrink-0"
        headerRight={
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="rounded-[2px] border border-[#00e5ff]/30 bg-[#02060d]/80 px-1.5 py-0.5 text-[#c8f7ff]/75">
              {sitrepMode === "llm" ? "LLM: CLAUDE" : "LLM: TEMPLATE FALLBACK"}
            </span>
            <span className="text-[#00ff9d] truncate max-w-[52vw]">
              {sitrepText}
            </span>
          </div>
        }
        bodyClassName="px-3.5 py-2"
      >
        <div
          className="max-h-[104px] overflow-y-auto hud-scroll space-y-1 font-mono text-[11px]"
          aria-label="Agent decision activity log"
        >
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-[#00e5ff]/10 pb-1 last:border-b-0"
            >
              <span className="text-[#c8f7ff]/50">[{entry.ts}]</span>
              <span
                className="font-bold tracking-wider"
                style={{ color: entry.agentColor }}
              >
                {entry.agent}:
              </span>
              <span className="text-[#c8f7ff]">{entry.message}</span>
              <span className="text-[#c8f7ff]/60">({entry.reason})</span>
              <span className="ml-auto text-[#00e5ff]">score={entry.score}</span>
            </div>
          ))}
        </div>
      </HudPanel>

      {/* FLOATING COMMANDER APPROVAL MODAL */}
      <AnimatePresence>
        {approvalModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Commander Route Approval"
          >
            <div className="hud-glass hud-glass-amber relative w-full max-w-md rounded-[4px] p-5">
              <h2 className="font-display text-sm font-bold tracking-[0.16em] text-[#ffb300] uppercase">
                COMMANDER APPROVAL GATE
              </h2>
              <p className="mt-2 font-mono text-xs text-[#c8f7ff]">
                TRUCK-3 → Malakpet Relief Shelter via amber zone, risk 0.62, saves 28 min.
              </p>
              <p className="mt-1.5 font-sans text-xs text-[#c8f7ff]/75">
                Max edge risk falls inside human-in-the-loop gate (0.50–0.80).
              </p>
              <div className="mt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={rejectAmberRoute}
                  aria-label="Reject Route"
                  className="rounded-[3px] border border-[#ff3d3d]/60 bg-[#ff3d3d]/15 px-3.5 py-1.5 font-mono text-xs font-bold text-[#ff3d3d] hover:bg-[#ff3d3d]/25 cursor-pointer"
                >
                  REJECT
                </button>
                <button
                  type="button"
                  onClick={approveAmberRoute}
                  aria-label="Approve Route"
                  className="rounded-[3px] border border-[#00ff9d]/70 bg-[#00ff9d]/20 px-4 py-1.5 font-mono text-xs font-bold text-[#00ff9d] hover:bg-[#00ff9d]/30 cursor-pointer"
                >
                  APPROVE ROUTE
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
