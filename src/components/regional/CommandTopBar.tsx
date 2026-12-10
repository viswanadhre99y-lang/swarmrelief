"use client";

import { motion } from "framer-motion";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { SimSpeed } from "@/store/swarmStore";
import { ArcReactorRing } from "@/components/hud/ArcReactorRing";
import { DemandRuntime, ScenarioData, VehicleRuntime } from "@/types/scenario";

interface CommandTopBarProps {
  zone: DisasterZone;
  scenario: ScenarioData;
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  simTimeMin: number;
  simTick: number;
  simRunning: boolean;
  simSpeed: SimSpeed;
  muted: boolean;
  utcClock: string;
  toggleSimRunning: () => void;
  setSimSpeed: (speed: SimSpeed) => void;
  resetScenario: () => void;
  setAboutOpen: (open: boolean) => void;
  selectZoneImmediate: (zoneId: string) => void;
  toggleMute: () => void;
  exitToGlobe: () => void;
}

const SPEED_OPTIONS: SimSpeed[] = [1, 5, 20];

function formatSimClock(simTimeMin: number): string {
  const total = Math.max(0, Math.floor(simTimeMin));
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `T+${hh}:${mm}`;
}

export function CommandTopBar({ zone, scenario, demandPoints, vehicles, simTimeMin, simTick, simRunning, simSpeed, muted, utcClock, toggleSimRunning, setSimSpeed, resetScenario, setAboutOpen, selectZoneImmediate, toggleMute, exitToGlobe }: CommandTopBarProps) {
  return (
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
              <span className="text-[#00e5ff]">/</span>
              <h1 className="font-display text-xs sm:text-sm font-semibold tracking-wider text-[#c8f7ff] uppercase truncate">
                {scenario.name}
              </h1>
            </div>
            <p className="font-mono text-[10px] text-[#a7c4cd] truncate">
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
                    : "text-[#a7c4cd] hover:text-[#c8f7ff]"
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
                ? "border-[#00e5ff]/30 bg-[#02060d]/80 text-[#a7c4cd] hover:text-[#00e5ff]"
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
  );
}
