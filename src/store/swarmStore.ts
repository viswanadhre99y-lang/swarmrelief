import { create } from "zustand";
import { DISASTER_ZONES } from "@/data/zones";
import { buildScenarioRuntime } from "./scenarioRuntime";
import { createSimulationActions } from "./simulationActions";
import { createDisasterActions } from "./disasterActions";
import { createReliefActions } from "./reliefActions";
import type { SwarmState } from "./swarmTypes";
export type { AppView, SimSpeed, RightPanelTab, DisasterInjectionType, SwarmState } from "./swarmTypes";

const initialRuntime = buildScenarioRuntime("hyderabad");

export const useSwarmStore = create<SwarmState>((set, get) => ({
  view: "boot",
  selectedZoneId: "hyderabad",
  hoveredZoneId: null,
  simSpeed: 1,
  simRunning: true,
  simTimeMin: 0,
  simTick: 0,
  muted: true,
  rightTab: "demand",
  approvalModalOpen: false,
  aboutOpen: false,
  guidedDemoActive: false,
  guidedDemoCaption: null,
  lastActionNotice: null,
  flashingAlert: null,
  sitrepText: "SITREP [T+00:00] Hyderabad Flood, India: 6/6 swarm agents active along Musi corridor.",
  sitrepMode: "fallback",

  scenario: initialRuntime.scenario,
  depots: initialRuntime.depots,
  demandPoints: initialRuntime.demandPoints,
  vehicles: initialRuntime.vehicles,
  edgeRisks: initialRuntime.edgeRisks,
  floodedBridgeIds: initialRuntime.floodedBridgeIds,
  reroutesCount: initialRuntime.reroutesCount,
  timeLostMin: initialRuntime.timeLostMin,
  logs: initialRuntime.logs,

  finishBoot: () => set({ view: "globe" }),
  setHoveredZone: (id) => set({ hoveredZoneId: id }),
  selectZoneAndDeploy: (id) => {
    const runtime = buildScenarioRuntime(id);
    set({
      selectedZoneId: id,
      hoveredZoneId: null,
      view: "deploying",
      simRunning: true,
      simTimeMin: 0,
      simTick: 0,
      ...runtime,
    });
  },
  selectZoneImmediate: (id) => {
    const runtime = buildScenarioRuntime(id);
    set({
      selectedZoneId: id,
      hoveredZoneId: null,
      lastActionNotice: null,
      simRunning: true,
      simTimeMin: 0,
      simTick: 0,
      ...runtime,
    });
  },
  enterRegionalView: () => set({ view: "regional", simRunning: true }),
  exitToGlobe: () =>
    set({
      view: "globe",
      simRunning: false,
      approvalModalOpen: false,
      guidedDemoActive: false,
      guidedDemoCaption: null,
      lastActionNotice: null,
    }),
  setSimSpeed: (simSpeed) => set({ simSpeed }),
  toggleSimRunning: () => set((s) => ({ simRunning: !s.simRunning })),
  resetScenario: () => {
    const { selectedZoneId } = get();
    const runtime = buildScenarioRuntime(selectedZoneId);
    set({
      simRunning: true,
      simSpeed: 1,
      simTimeMin: 0,
      simTick: 0,
      approvalModalOpen: false,
      guidedDemoActive: false,
      guidedDemoCaption: null,
      lastActionNotice: "Scenario reset to T+00:00.",
      ...runtime,
    });
  },

  ...createSimulationActions(set, get),

  toggleMute: () => set((state) => ({ muted: !state.muted })),
  setRightTab: (rightTab) => set({ rightTab }),
  setApprovalModalOpen: (approvalModalOpen) => set({ approvalModalOpen }),
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  startGuidedDemo: () =>
    set({
      guidedDemoActive: true,
      guidedDemoCaption: "GUIDED DEMO: Selecting Hyderabad Musi River Flood...",
    }),
  stopGuidedDemo: () =>
    set({
      guidedDemoActive: false,
      guidedDemoCaption: null,
    }),
  setGuidedDemoCaption: (guidedDemoCaption) => set({ guidedDemoCaption }),
  setLastActionNotice: (lastActionNotice) => set({ lastActionNotice }),
  clearAlert: () => set({ flashingAlert: null }),

  ...createDisasterActions(set, get),

  ...createReliefActions(set, get),

  setSitrep: (sitrepText, sitrepMode) => set({ sitrepText, sitrepMode }),

  getSelectedZone: () => {
    const { selectedZoneId } = get();
    return (
      DISASTER_ZONES.find((z) => z.id === selectedZoneId) ?? DISASTER_ZONES[0]
    );
  },
}));
