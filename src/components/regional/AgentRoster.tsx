"use client";

import { STATIC_AGENTS } from "@/data/zones";
import { DemandRuntime, Depot } from "@/types/scenario";
import { HudPanel } from "@/components/hud/HudPanel";

interface AgentRosterProps {
  floodedBridgeIds: string[];
  enRouteCount: number;
  reroutesCount: number;
  deliveringCount: number;
  servedCount: number;
  demandPoints: DemandRuntime[];
  depots: Depot[];
  edgeRisks: Record<string, number>;
  approvalModalOpen: boolean;
}

export function AgentRoster({ floodedBridgeIds, enRouteCount, reroutesCount, deliveringCount, servedCount, demandPoints, depots, edgeRisks, approvalModalOpen }: AgentRosterProps) {
  return (
        <aside aria-label="Live status for the six agents" className="min-h-0">
        <HudPanel
          title="Agent Roster"
          badge="6/6 ONLINE"
          direction="left"
          delay={0.08}
          className="flex flex-col min-h-0"
          bodyClassName="flex-1 overflow-y-auto hud-scroll p-2.5 space-y-2"
        >
          {STATIC_AGENTS.map((agent) => {
            const dynamicTask =
              agent.id === "sensing"
                ? `${floodedBridgeIds.length}/3 Musi bridges >0.80 risk`
                : agent.id === "routing"
                  ? `${enRouteCount} active • ${reroutesCount} risk reroutes`
                  : agent.id === "dispatch"
                    ? `${enRouteCount} en route • ${deliveringCount} delivering`
                    : agent.id === "demand"
                      ? `${servedCount}/${demandPoints.length} demand points served`
                      : agent.task;

            const liveStatus = agent.id === "sensing"
              ? floodedBridgeIds.length > 0 ? "ALERT" : "ACTIVE"
              : agent.id === "demand"
                ? demandPoints.some((point) => point.status === "pending") ? "ACTIVE" : "STANDBY"
                : agent.id === "supply"
                  ? depots.length > 0 ? "ACTIVE" : "STANDBY"
                  : agent.id === "routing"
                    ? Object.values(edgeRisks).some((risk) => risk >= 0.6) ? "ALERT" : "ACTIVE"
                    : agent.id === "dispatch"
                      ? enRouteCount + deliveringCount > 0 ? "ACTIVE" : "STANDBY"
                      : approvalModalOpen ? "ALERT" : "ACTIVE";

            return (
              <div
                key={agent.id}
                className="rounded-[3px] border border-[#00e5ff]/22 bg-[#020814]/75 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: liveStatus === "ALERT" ? "#ffb300" : liveStatus === "ACTIVE" ? "#00ff9d" : "#a7c4cd",
                        boxShadow:
                          liveStatus === "ALERT" ? "0 0 8px #ffb300" : liveStatus === "ACTIVE" ? "0 0 8px #00ff9d" : "none",
                      }}
                    />
                    <span className="font-display text-[11px] font-bold tracking-wider text-[#c8f7ff] uppercase truncate">
                      {agent.name}
                    </span>
                  </div>
                  <span className={`font-mono text-[10px] font-bold ${liveStatus === "ALERT" ? "text-[#ffb300]" : liveStatus === "ACTIVE" ? "text-[#00ff9d]" : "text-[#a7c4cd]"}`}>
                    {liveStatus}
                  </span>
                </div>
                <p className="mt-1 font-sans text-xs leading-snug text-[#a7c4cd]">
                  {dynamicTask}
                </p>
              </div>
            );
          })}
        </HudPanel>
        </aside>
  );
}
