import type { StateCreator } from "zustand";
import { DisasterZone } from "@/data/zones";
import { DemandRuntime, Depot, ScenarioData, SimLogEntry, SupplyBundle, VehicleRuntime } from "@/types/scenario";

export type AppView = "boot" | "globe" | "deploying" | "regional";
export type SimSpeed = 1 | 5 | 20;
export type RightPanelTab = "demand" | "fleet" | "inventory";
export type DisasterInjectionType =
  | "bridge_floods"
  | "truck_breakdown"
  | "supplier_declines"
  | "demand_surge";

export interface SwarmState {
  view: AppView;
  selectedZoneId: string;
  hoveredZoneId: string | null;
  simSpeed: SimSpeed;
  simRunning: boolean;
  simTimeMin: number;
  simTick: number;
  muted: boolean;
  rightTab: RightPanelTab;
  approvalModalOpen: boolean;
  aboutOpen: boolean;
  guidedDemoActive: boolean;
  guidedDemoCaption: string | null;
  lastActionNotice: string | null;
  flashingAlert: string | null;
  sitrepText: string;
  sitrepMode: "llm" | "fallback";

  scenario: ScenarioData;
  depots: Depot[];
  demandPoints: DemandRuntime[];
  vehicles: VehicleRuntime[];
  edgeRisks: Record<string, number>;
  floodedBridgeIds: string[];
  reroutesCount: number;
  timeLostMin: number;
  logs: SimLogEntry[];

  finishBoot: () => void;
  setHoveredZone: (id: string | null) => void;
  selectZoneAndDeploy: (id: string) => void;
  selectZoneImmediate: (id: string) => void;
  enterRegionalView: () => void;
  exitToGlobe: () => void;
  setSimSpeed: (speed: SimSpeed) => void;
  toggleSimRunning: () => void;
  resetScenario: () => void;
  stepSimulation: (dtRealSec: number) => void;
  toggleMute: () => void;
  setRightTab: (tab: RightPanelTab) => void;
  setApprovalModalOpen: (open: boolean) => void;
  setAboutOpen: (open: boolean) => void;
  startGuidedDemo: () => void;
  stopGuidedDemo: () => void;
  setGuidedDemoCaption: (caption: string | null) => void;
  setLastActionNotice: (msg: string | null) => void;
  clearAlert: () => void;
  injectDisaster: (type: DisasterInjectionType) => void;
  applyParsedSupply: (depotId: string, bundle: SupplyBundle) => void;
  approveAmberRoute: () => void;
  rejectAmberRoute: () => void;
  setSitrep: (text: string, mode: "llm" | "fallback") => void;
  getSelectedZone: () => DisasterZone;
}


export type SwarmSet = Parameters<StateCreator<SwarmState>>[0];
export type SwarmGet = Parameters<StateCreator<SwarmState>>[1];
