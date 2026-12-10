"use client";

import { HudPanel } from "@/components/hud/HudPanel";
import { SimLogEntry } from "@/types/scenario";

interface ActivityPanelProps { logs: SimLogEntry[]; sitrepMode: "llm" | "fallback"; sitrepText: string }

export function ActivityPanel({ logs, sitrepMode, sitrepText }: ActivityPanelProps) {
  return (
      <HudPanel
        title="Swarm Activity Log & Sitrep"
        badge="REAL-TIME TELEMETRY"
        direction="bottom"
        delay={0.18}
        className="shrink-0"
        headerRight={
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="rounded-[2px] border border-[#00e5ff]/30 bg-[#02060d]/80 px-1.5 py-0.5 text-[#a7c4cd]">
              {sitrepMode === "llm" ? "GEMINI: LIVE" : "LLM: TEMPLATE FALLBACK"}
            </span>
            <span className="text-[#00ff9d] truncate max-w-[52vw]">
              {sitrepText}
            </span>
          </div>
        }
        bodyClassName="px-3.5 py-2"
      >
        <div
          className="max-h-[104px] overflow-y-auto hud-scroll space-y-1 font-mono text-[11px]"
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Agent decision activity log"
        >
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-[#00e5ff]/10 pb-1 last:border-b-0"
            >
              <span className="text-[#a7c4cd]">[{entry.ts}]</span>
              <span
                className="font-bold tracking-wider"
                style={{ color: entry.agentColor }}
              >
                {entry.agent}:
              </span>
              <span className="text-[#c8f7ff]">{entry.message}</span>
              <span className="text-[#a7c4cd]">({entry.reason})</span>
              <span className="ml-auto text-[#00e5ff]">score={entry.score}</span>
            </div>
          ))}
        </div>
      </HudPanel>
  );
}
