"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DISASTER_ZONES } from "@/data/zones";
import { useSwarmStore } from "@/store/swarmStore";
import { BootSequence } from "@/components/hud/BootSequence";
import { DeployingOverlay } from "@/components/hud/DeployingOverlay";
import { AboutModal } from "@/components/hud/AboutModal";
import { GlobeView } from "@/components/globe/GlobeView";
import { RegionalCommandView } from "@/components/regional/RegionalCommandView";

export function SwarmReliefApp() {
  const view = useSwarmStore((s) => s.view);
  const selectedZoneId = useSwarmStore((s) => s.selectedZoneId);
  const aboutOpen = useSwarmStore((s) => s.aboutOpen);
  const guidedDemoActive = useSwarmStore((s) => s.guidedDemoActive);
  const guidedDemoCaption = useSwarmStore((s) => s.guidedDemoCaption);

  const finishBoot = useSwarmStore((s) => s.finishBoot);
  const enterRegionalView = useSwarmStore((s) => s.enterRegionalView);
  const setAboutOpen = useSwarmStore((s) => s.setAboutOpen);
  const setSimSpeed = useSwarmStore((s) => s.setSimSpeed);
  const setRightTab = useSwarmStore((s) => s.setRightTab);
  const setApprovalModalOpen = useSwarmStore((s) => s.setApprovalModalOpen);
  const setGuidedDemoCaption = useSwarmStore((s) => s.setGuidedDemoCaption);
  const stopGuidedDemo = useSwarmStore((s) => s.stopGuidedDemo);

  const selectedZone =
    DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0];

  // Guided Demo story controller once regional view opens
  useEffect(() => {
    if (!guidedDemoActive || view !== "regional") return;

    setSimSpeed(5);
    setGuidedDemoCaption(
      "STEP 1/4: Swarm deployed to Hyderabad Musi corridor. Vehicles dispatching via Dijkstra."
    );

    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        setRightTab("fleet");
        setGuidedDemoCaption(
          "STEP 2/4: Musi flood expanding (t0→t180). Sensing Agent monitoring bridge risk."
        );
      }, 3500)
    );
    timers.push(
      window.setTimeout(() => {
        setRightTab("demand");
        setApprovalModalOpen(true);
        setGuidedDemoCaption(
          "STEP 3/4: Bridge risk > 0.80 triggers risk-aware reroutes & Commander Approval Gate."
        );
      }, 7500)
    );
    timers.push(
      window.setTimeout(() => {
        setApprovalModalOpen(false);
        setGuidedDemoCaption(
          "STEP 4/4: Route approved. Swarm self-heals around flooded bridges to complete relief deliveries."
        );
      }, 11000)
    );
    timers.push(
      window.setTimeout(() => {
        stopGuidedDemo();
      }, 16000)
    );

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [
    guidedDemoActive,
    view,
    setSimSpeed,
    setRightTab,
    setApprovalModalOpen,
    setGuidedDemoCaption,
    stopGuidedDemo,
  ]);

  return (
    <main className="relative flex-1 w-full min-h-screen">
      {(view === "boot" || view === "globe" || view === "deploying") && (
        <GlobeView />
      )}

      {view === "regional" && <RegionalCommandView />}

      <AnimatePresence>
        {view === "boot" && <BootSequence key="boot" onComplete={finishBoot} />}
      </AnimatePresence>

      <AnimatePresence>
        {view === "deploying" && (
          <DeployingOverlay
            key="deploying"
            zone={selectedZone}
            onComplete={enterRegionalView}
          />
        )}
      </AnimatePresence>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Guided Demo Floating Caption Bar */}
      <AnimatePresence>
        {guidedDemoActive && guidedDemoCaption && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-2xl"
            role="status"
            aria-live="polite"
          >
            <div className="hud-glass hud-glass-green flex items-center justify-between gap-3 rounded-[4px] px-4 py-2.5">
              <span className="font-mono text-xs text-[#00ff9d]">
                {guidedDemoCaption}
              </span>
              <button
                type="button"
                onClick={stopGuidedDemo}
                aria-label="Stop Guided Demo"
                className="shrink-0 rounded-[2px] border border-[#00ff9d]/50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#00ff9d] hover:bg-[#00ff9d]/20 cursor-pointer"
              >
                STOP DEMO
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
