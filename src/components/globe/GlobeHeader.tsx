"use client";

import { motion } from "framer-motion";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { ArcReactorRing } from "@/components/hud/ArcReactorRing";

interface GlobeHeaderProps {
  flyingZoneId: string | null;
  guidedDemoActive: boolean;
  utcClock: string;
  onGuidedDemo: () => void;
  onAbout: () => void;
  onSelectZone: (zone: DisasterZone) => void;
}

export function GlobeHeader({ flyingZoneId, guidedDemoActive, utcClock, onGuidedDemo, onAbout, onSelectZone }: GlobeHeaderProps) {
  const startGuidedDemo = onGuidedDemo;
  const setAboutOpen = (open: boolean) => { if (open) onAbout(); };
  const handleZoneSelect = onSelectZone;
  return (
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="hud-glass relative z-20 mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[4px] px-4 py-2.5"
      >
        <div className="flex items-center gap-3 min-w-0">
          <ArcReactorRing size={38} />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-[0.18em] text-[#00e5ff] uppercase">
                SWARMRELIEF
              </h1>
              <span className="rounded-[2px] border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#00ff9d]">
                6/6 AGENTS ONLINE
              </span>
            </div>
            <p className="font-sans text-xs sm:text-sm text-[#a7c4cd] truncate">
              Autonomous 6-agent disaster relief command center — select a zone to deploy swarm
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={() => {
              startGuidedDemo();
              const hyd = DISASTER_ZONES.find((z) => z.id === "hyderabad") ?? DISASTER_ZONES[0];
              handleZoneSelect(hyd);
            }}
            disabled={Boolean(flyingZoneId) || guidedDemoActive}
            aria-label="Run Guided Demo"
            className="rounded-[2px] border border-[#00ff9d]/70 bg-[#00ff9d]/18 px-3 py-1 font-bold tracking-wider text-[#00ff9d] shadow-[0_0_14px_rgba(0,255,157,0.28)] hover:bg-[#00ff9d]/28 transition-colors cursor-pointer disabled:opacity-50"
          >
            GUIDED DEMO
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            aria-label="About and How It Works"
            className="rounded-[2px] border border-[#00e5ff]/45 bg-[#02060d]/85 px-3 py-1 font-bold tracking-wider text-[#00e5ff] hover:bg-[#00e5ff]/15 transition-colors cursor-pointer"
          >
            ABOUT / HOW IT WORKS
          </button>
          <span className="hidden md:inline-block rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/70 px-2.5 py-1 text-[#a7c4cd]">
            ACTIVE ZONES: {DISASTER_ZONES.length}
          </span>
          <span
            aria-label="UTC clock"
            className="rounded-[2px] border border-[#00e5ff]/35 bg-[#02060d]/80 px-2.5 py-1 text-[#00e5ff]"
          >
            {utcClock}
          </span>
        </div>
      </motion.header>
  );
}
