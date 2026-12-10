"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { DisasterZone, STATIC_AGENTS } from "@/data/zones";
import { ArcReactorRing } from "./ArcReactorRing";

interface DeployingOverlayProps {
  zone: DisasterZone;
  onComplete: () => void;
}

/**
 * 1-second "DEPLOYING SWARM..." transition overlay with the 6 agents lighting up one by one.
 */
export function DeployingOverlay({ zone, onComplete }: DeployingOverlayProps) {
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    const timers: number[] = [];
    STATIC_AGENTS.forEach((_, idx) => {
      timers.push(
        window.setTimeout(() => {
          setLitCount(idx + 1);
        }, 120 * (idx + 1))
      );
    });

    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, 1050)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#02060d]/92 px-6"
      role="status"
      aria-live="polite"
      aria-label={`Deploying swarm to ${zone.name}`}
    >
      <div className="hud-glass relative w-full max-w-md rounded-[4px] p-6 text-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-[#00e5ff]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-[#00e5ff]"
        />

        <div className="flex justify-center">
          <ArcReactorRing size={72} fast />
        </div>

        <h2 className="mt-4 font-display text-lg font-bold tracking-[0.2em] text-[#00e5ff] uppercase animate-hud-flicker">
          DEPLOYING SWARM...
        </h2>
        <p className="mt-1 font-mono text-xs text-[#c8f7ff]/80">
          TARGET: {zone.name.toUpperCase()} ({zone.lat.toFixed(3)}, {zone.lng.toFixed(3)})
        </p>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {STATIC_AGENTS.map((agent, idx) => {
            const isLit = idx < litCount;
            return (
              <div
                key={agent.id}
                className={`rounded-[3px] border px-2.5 py-2 font-mono text-[11px] transition-all duration-150 ${
                  isLit
                    ? "border-[#00ff9d]/70 bg-[#00ff9d]/12 text-[#00ff9d] shadow-[0_0_12px_rgba(0,255,157,0.25)]"
                    : "border-[#00e5ff]/20 bg-[#020814]/70 text-[#c8f7ff]/40"
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isLit
                        ? "bg-[#00ff9d] shadow-[0_0_8px_#00ff9d]"
                        : "bg-[#c8f7ff]/25"
                    }`}
                  />
                  <span className="font-bold tracking-wider">{agent.code}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
