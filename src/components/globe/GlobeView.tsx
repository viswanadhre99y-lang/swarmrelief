"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { useSwarmStore } from "@/store/swarmStore";
import { HudPanel } from "@/components/hud/HudPanel";
import { ArcReactorRing } from "@/components/hud/ArcReactorRing";

const GlobeCanvas = dynamic(
  () => import("./GlobeCanvas").then((mod) => mod.GlobeCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center gap-3">
        <ArcReactorRing size={84} fast />
        <p className="font-mono text-xs tracking-widest text-[#00e5ff] uppercase">
          INITIALIZING 3D GLOBE...
        </p>
      </div>
    ),
  }
);

function formatPopulation(pop: number): string {
  return pop.toLocaleString("en-US");
}

export function GlobeView() {
  const hoveredZoneId = useSwarmStore((s) => s.hoveredZoneId);
  const setHoveredZone = useSwarmStore((s) => s.setHoveredZone);
  const selectZoneAndDeploy = useSwarmStore((s) => s.selectZoneAndDeploy);
  const setAboutOpen = useSwarmStore((s) => s.setAboutOpen);
  const startGuidedDemo = useSwarmStore((s) => s.startGuidedDemo);
  const guidedDemoActive = useSwarmStore((s) => s.guidedDemoActive);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 920, height: 680 });
  const [flyingZoneId, setFlyingZoneId] = useState<string | null>(null);
  const [utcClock, setUtcClock] = useState<string>("--:--:-- UTC");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setUtcClock(now.toISOString().slice(11, 19) + " UTC");
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleZoneSelect = useCallback(
    (zone: DisasterZone) => {
      if (flyingZoneId) return;
      setFlyingZoneId(zone.id);
      // 1.5s fly-to animation before triggering "DEPLOYING SWARM..." overlay
      window.setTimeout(() => {
        selectZoneAndDeploy(zone.id);
      }, 1500);
    },
    [flyingZoneId, selectZoneAndDeploy]
  );

  const activeHoverZone =
    DISASTER_ZONES.find((z) => z.id === (flyingZoneId ?? hoveredZoneId)) ?? null;

  return (
    <div className="relative flex min-h-screen lg:h-screen w-full flex-col overflow-x-hidden lg:overflow-hidden">
      {/* Top World Command Header */}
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
            <p className="font-sans text-xs sm:text-sm text-[#c8f7ff]/80 truncate">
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
          <span className="hidden md:inline-block rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/70 px-2.5 py-1 text-[#c8f7ff]/85">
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

      {/* Main World Grid: Left Zone List + Center 3D Globe */}
      <div className="relative flex-1 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-3 p-3 min-h-0">
        {/* Left-Edge Zone List Mirroring Markers */}
        <HudPanel
          title="Active Disaster Zones"
          subtitle="Click a zone to fly in and deploy swarm"
          badge="GLOBAL FEED"
          direction="left"
          delay={0.1}
          className="z-20 flex flex-col min-h-0 order-2 lg:order-1"
          bodyClassName="flex-1 overflow-y-auto hud-scroll p-3 space-y-2.5"
        >
          {DISASTER_ZONES.map((zone) => {
            const isHovered = hoveredZoneId === zone.id;
            const isFlying = flyingZoneId === zone.id;
            const isCritical = zone.severityLevel === "CRITICAL";

            return (
              <button
                key={zone.id}
                type="button"
                aria-label={`Deploy swarm to ${zone.name}`}
                onMouseEnter={() => setHoveredZone(zone.id)}
                onMouseLeave={() => setHoveredZone(null)}
                onClick={() => handleZoneSelect(zone)}
                disabled={Boolean(flyingZoneId)}
                className={`w-full text-left rounded-[4px] border p-3 transition-all cursor-pointer ${
                  isFlying
                    ? "border-[#00e5ff] bg-[#00e5ff]/18 shadow-[0_0_18px_rgba(0,229,255,0.28)]"
                    : isHovered
                      ? "border-[#00e5ff]/80 bg-[#00e5ff]/10 shadow-[0_0_12px_rgba(0,229,255,0.18)]"
                      : "border-[#00e5ff]/22 bg-[#020814]/70 hover:border-[#00e5ff]/55"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          isCritical
                            ? "bg-[#ff3d3d] shadow-[0_0_8px_#ff3d3d]"
                            : "bg-[#ffb300] shadow-[0_0_8px_#ffb300]"
                        }`}
                      />
                      <span className="font-display text-xs font-bold tracking-wider text-[#c8f7ff] uppercase truncate">
                        {zone.name}
                      </span>
                    </div>
                    <p className="mt-1 font-sans text-xs text-[#c8f7ff]/75">
                      {zone.hazardType}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                      isCritical
                        ? "border-[#ff3d3d]/55 bg-[#ff3d3d]/15 text-[#ff3d3d]"
                        : "border-[#ffb300]/55 bg-[#ffb300]/15 text-[#ffb300]"
                    }`}
                  >
                    {zone.severityLevel}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-[#00e5ff]/15 pt-2 font-mono text-[11px] text-[#c8f7ff]/75">
                  <span>POP: {formatPopulation(zone.affectedPopulation)}</span>
                  <span className="text-[#00e5ff]">
                    SEV {zone.severityScore.toFixed(1)}/10
                  </span>
                </div>
              </button>
            );
          })}
        </HudPanel>

        {/* Center 3D Globe Stage */}
        <div
          ref={containerRef}
          className="relative min-h-[380px] lg:min-h-0 flex items-center justify-center rounded-[4px] border border-[#00e5ff]/20 bg-[#02060d]/55 overflow-hidden order-1 lg:order-2"
        >
          {/* Rotating concentric arc-reactor rings framing the globe */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="h-[340px] w-[340px] sm:h-[480px] sm:w-[480px] rounded-full border border-dashed border-[#00e5ff]/15 animate-arc-spin" />
            <div className="absolute h-[390px] w-[390px] sm:h-[550px] sm:w-[550px] rounded-full border border-[#1ea7ff]/12 animate-arc-spin-reverse" />
          </div>

          <GlobeCanvas
            width={size.width}
            height={size.height}
            hoveredZoneId={hoveredZoneId}
            flyingZoneId={flyingZoneId}
            onHoverZone={(zone) => setHoveredZone(zone ? zone.id : null)}
            onClickZone={handleZoneSelect}
          />

          {/* Holographic Tooltip Card with Leader Line on Hover / Fly */}
          <AnimatePresence>
            {activeHoverZone && (
              <motion.div
                key={activeHoverZone.id}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute right-4 top-4 z-30 flex items-start gap-2"
              >
                {/* Leader Line */}
                <svg
                  width="46"
                  height="34"
                  viewBox="0 0 46 34"
                  className="hidden sm:block shrink-0 mt-3"
                  aria-hidden="true"
                >
                  <polyline
                    points="0,28 18,8 46,8"
                    fill="none"
                    stroke="#00e5ff"
                    strokeWidth="1.5"
                    strokeOpacity="0.8"
                  />
                  <circle cx="3" cy="26" r="2.5" fill="#00e5ff" />
                </svg>

                <div className="hud-glass w-[250px] sm:w-[270px] rounded-[4px] p-3 border-[#00e5ff]/55">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold tracking-wider text-[#00e5ff] uppercase">
                      {activeHoverZone.name}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                        activeHoverZone.severityLevel === "CRITICAL"
                          ? "bg-[#ff3d3d]/20 text-[#ff3d3d]"
                          : "bg-[#ffb300]/20 text-[#ffb300]"
                      }`}
                    >
                      {activeHoverZone.severityScore.toFixed(1)}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-xs font-semibold text-[#c8f7ff]">
                    {activeHoverZone.hazardType}
                  </p>
                  <p className="mt-1 font-sans text-[11px] leading-snug text-[#c8f7ff]/75">
                    {activeHoverZone.summary}
                  </p>
                  <div className="mt-2 flex items-center justify-between border-t border-[#00e5ff]/20 pt-1.5 font-mono text-[10px] text-[#c8f7ff]/80">
                    <span>
                      AFFECTED: {formatPopulation(activeHoverZone.affectedPopulation)}
                    </span>
                    <span className="text-[#00ff9d]">
                      {flyingZoneId ? "FLYING IN..." : "CLICK TO DEPLOY"}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom-left coordinate telemetry strip */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-[2px] border border-[#00e5ff]/25 bg-[#02060d]/80 px-2.5 py-1 font-mono text-[11px] text-[#c8f7ff]/75">
            {flyingZoneId
              ? `TARGET LOCKED: ${activeHoverZone?.name.toUpperCase()} // FLYING CAMERA...`
              : "ORBIT TELEMETRY: DRAG TO ROTATE • CLICK ANY MARKER TO DIVE"}
          </div>
        </div>
      </div>
    </div>
  );
}
