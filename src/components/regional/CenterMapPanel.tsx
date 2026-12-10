"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { HudPanel } from "@/components/hud/HudPanel";
import { computeBaselineComparison } from "@/lib/baselineEngine";
import { DisasterInjectionType, useSwarmStore } from "@/store/swarmStore";
import { DemandRuntime, Depot, ScenarioData, VehicleRuntime } from "@/types/scenario";

const RegionalMap = dynamic(() => import("./RegionalMap").then((module) => module.RegionalMap), {
  ssr: false,
  loading: () => <div className="flex min-h-[320px] items-center justify-center font-mono text-xs text-[#00e5ff]">LOADING TACTICAL MAP…</div>,
});

const DISASTER_OPTIONS: Array<{ type: DisasterInjectionType; label: string; desc: string }> = [
  { type: "bridge_floods", label: "Bridge Floods", desc: "Submerge Musi bridges (>0.80 risk) & force dry-bypass reroutes" },
  { type: "truck_breakdown", label: "Truck Breakdown", desc: "Stall an active truck & trigger cargo handoff to nearest 4x4" },
  { type: "supplier_declines", label: "Supplier Declines", desc: "DEP-EAST unavailable; renegotiate stock with DEP-NORTH" },
  { type: "demand_surge", label: "Surge of New Requests", desc: "Spawn 2 critical flood requests & re-rank Demand Queue" },
];

type Metrics = ReturnType<typeof computeBaselineComparison>;
interface CenterMapPanelProps {
  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  edgeRisks: Record<string, number>;
  simTimeMin: number;
  metrics: Metrics;
}

export function CenterMapPanel({ scenario, depots, demandPoints, vehicles, edgeRisks, simTimeMin, metrics }: CenterMapPanelProps) {
  const [injectMenuOpen, setInjectMenuOpen] = useState(false);
  const flashingAlert = useSwarmStore((state) => state.flashingAlert);
  const clearAlert = useSwarmStore((state) => state.clearAlert);
  const lastActionNotice = useSwarmStore((state) => state.lastActionNotice);
  const setLastActionNotice = useSwarmStore((state) => state.setLastActionNotice);
  const setApprovalModalOpen = useSwarmStore((state) => state.setApprovalModalOpen);
  const injectDisaster = useSwarmStore((state) => state.injectDisaster);

  return (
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
                <div className="text-[9px] text-[#a7c4cd]">COVERAGE</div>
                <div className="font-display text-xs font-bold text-[#00ff9d]">
                  {metrics.swarmCoveragePct}% vs {metrics.baselineCoveragePct}%
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#a7c4cd]">AVG DELIVERY</div>
                <div className="font-display text-xs font-bold text-[#00e5ff]">
                  {metrics.swarmAvgDeliveryMin}m ({metrics.deliveryTimeDeltaPct}%)
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#a7c4cd]">UNMET DEMAND</div>
                <div className="font-display text-xs font-bold text-[#ffb300]">
                  {metrics.swarmUnmetDemand} vs {metrics.baselineUnmetDemand}
                </div>
              </div>
              <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/80 p-1.5">
                <div className="text-[9px] text-[#a7c4cd]">RISK EXPOSURE</div>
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
                      <div className="font-sans text-[10px] text-[#a7c4cd]">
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
                  className="text-[#a7c4cd] hover:text-[#c8f7ff] cursor-pointer"
                >
                  ✕
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </HudPanel>
  );
}
