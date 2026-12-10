"use client";

import React from "react";
import { AnimatePresence } from "framer-motion";
import { DISASTER_ZONES } from "@/data/zones";
import { useSwarmStore } from "@/store/swarmStore";
import { BootSequence } from "@/components/hud/BootSequence";
import { DeployingOverlay } from "@/components/hud/DeployingOverlay";
import { GlobeView } from "@/components/globe/GlobeView";
import { RegionalCommandView } from "@/components/regional/RegionalCommandView";

export function SwarmReliefApp() {
  const view = useSwarmStore((s) => s.view);
  const selectedZoneId = useSwarmStore((s) => s.selectedZoneId);
  const finishBoot = useSwarmStore((s) => s.finishBoot);
  const enterRegionalView = useSwarmStore((s) => s.enterRegionalView);

  const selectedZone =
    DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0];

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
    </main>
  );
}
