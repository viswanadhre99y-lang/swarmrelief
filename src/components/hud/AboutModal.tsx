"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

const AGENTS_SPEC = [
  {
    name: "1. Sensing Agent",
    rule: "Reads flood polygons at t, t+60, t+120, t+180 min; computes risk 0..1 per road edge and flags flooded bridges (>0.80).",
  },
  {
    name: "2. Demand Agent",
    rule: "Scores each shelter/hospital: urgency = 0.35*population + 0.25*vulnerable_share + 0.25*item_criticality + 0.15*hours_since_last_delivery.",
  },
  {
    name: "3. Supply Agent",
    rule: "Matches demand items (water, food, ORS, medicine, blankets) to 3 depots with stock tracking and substitutions.",
  },
  {
    name: "4. Routing Agent",
    rule: "Risk-aware Dijkstra shortest path: edge_cost = time * (1 + 6*risk); blocks edges with risk > 0.80 for trucks/4x4s (boats pass).",
  },
  {
    name: "5. Dispatch Agent",
    rule: "Assigns vehicles greedy by urgency, then nearest feasible unit with capacity; triggers automatic reroutes when bridges flood.",
  },
  {
    name: "6. Commander Agent",
    rule: "Supervises human-in-the-loop approval gate (risk 0.50–0.80) and publishes real-time sitreps (deterministic template fallback).",
  },
];

export function AboutModal({ open, onClose }: AboutModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="About SwarmRelief and How It Works"
        >
          <div className="hud-glass relative max-h-[88vh] w-full max-w-3xl overflow-y-auto hud-scroll rounded-[4px] p-5 sm:p-6">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-[#00e5ff]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-[#00e5ff]"
            />

            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold tracking-[0.16em] text-[#00e5ff] uppercase">
                  ABOUT SWARMRELIEF // HOW IT WORKS
                </h2>
                <p className="mt-1 font-sans text-sm text-[#c8f7ff]/80">
                  Deterministic 6-agent disaster relief command center with offline-first simulation.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close About panel"
                className="rounded-[2px] border border-[#00e5ff]/45 bg-[#02060d]/85 px-3 py-1 font-mono text-xs font-bold text-[#00e5ff] hover:bg-[#00e5ff]/20 cursor-pointer"
              >
                CLOSE
              </button>
            </div>

            {/* Architecture Flow */}
            <div className="mt-4 rounded-[4px] border border-[#00e5ff]/25 bg-[#020814]/80 p-3.5">
              <h3 className="font-display text-xs font-bold tracking-widest text-[#00ff9d] uppercase">
                Architecture Pipeline
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#c8f7ff]">
                <span className="rounded-[2px] border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-2 py-1">
                  Flood Polygons (t0→t180)
                </span>
                <span className="text-[#00e5ff]">→</span>
                <span className="rounded-[2px] border border-[#ffb300]/40 bg-[#ffb300]/10 px-2 py-1">
                  Sensing &amp; Demand Scoring
                </span>
                <span className="text-[#00e5ff]">→</span>
                <span className="rounded-[2px] border border-[#1ea7ff]/40 bg-[#1ea7ff]/10 px-2 py-1">
                  Risk-Weighted Dijkstra
                </span>
                <span className="text-[#00e5ff]">→</span>
                <span className="rounded-[2px] border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-2 py-1">
                  Dispatch &amp; Self-Healing Reroutes
                </span>
              </div>
            </div>

            {/* 6 Agents */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AGENTS_SPEC.map((agent) => (
                <div
                  key={agent.name}
                  className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-3"
                >
                  <div className="font-display text-xs font-bold text-[#00e5ff]">
                    {agent.name}
                  </div>
                  <p className="mt-1 font-sans text-xs leading-snug text-[#c8f7ff]/80">
                    {agent.rule}
                  </p>
                </div>
              ))}
            </div>

            {/* Data Sources & Fallback */}
            <div className="mt-4 rounded-[3px] border border-[#00e5ff]/20 bg-[#020814]/70 p-3 font-mono text-[11px] text-[#c8f7ff]/80 space-y-1">
              <div>
                <span className="text-[#00e5ff] font-bold">ROAD GRAPH:</span> Pre-baked Hyderabad Musi River corridor JSON (60 nodes, 103 edges, 3 flood-prone bridges, 3 depots, 10 demand points, 7 vehicles).
              </div>
              <div>
                <span className="text-[#00e5ff] font-bold">OFFLINE RESILIENCE:</span> MapLibre falls back to Degraded Mode tactical grid if OSM tiles are blocked; sitreps use deterministic templates when no LLM key is configured.
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
