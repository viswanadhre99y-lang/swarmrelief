"use client";

import React, { useId } from "react";
import { motion } from "framer-motion";

export type HudAccent = "cyan" | "amber" | "red" | "green";

interface HudPanelProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  accent?: HudAccent;
  delay?: number;
  direction?: "left" | "right" | "top" | "bottom" | "none";
  headerRight?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const ACCENT_MAP: Record<
  HudAccent,
  {
    glass: string;
    bracket: string;
    title: string;
    badge: string;
    divider: string;
  }
> = {
  cyan: {
    glass: "hud-glass",
    bracket: "border-[#00e5ff]",
    title: "text-[#00e5ff]",
    badge: "border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]",
    divider: "from-[#00e5ff]/45 via-[#1ea7ff]/20 to-transparent",
  },
  amber: {
    glass: "hud-glass hud-glass-amber",
    bracket: "border-[#ffb300]",
    title: "text-[#ffb300]",
    badge: "border-[#ffb300]/40 bg-[#ffb300]/10 text-[#ffb300]",
    divider: "from-[#ffb300]/45 via-[#ffb300]/15 to-transparent",
  },
  red: {
    glass: "hud-glass hud-glass-red",
    bracket: "border-[#ff3d3d]",
    title: "text-[#ff3d3d]",
    badge: "border-[#ff3d3d]/40 bg-[#ff3d3d]/10 text-[#ff3d3d]",
    divider: "from-[#ff3d3d]/45 via-[#ff3d3d]/15 to-transparent",
  },
  green: {
    glass: "hud-glass hud-glass-green",
    bracket: "border-[#00ff9d]",
    title: "text-[#00ff9d]",
    badge: "border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d]",
    divider: "from-[#00ff9d]/45 via-[#00ff9d]/15 to-transparent",
  },
};

function getInitialOffset(direction: HudPanelProps["direction"]) {
  switch (direction) {
    case "left":
      return { x: -24, y: 0 };
    case "right":
      return { x: 24, y: 0 };
    case "top":
      return { x: 0, y: -18 };
    case "bottom":
      return { x: 0, y: 18 };
    default:
      return { x: 0, y: 8 };
  }
}

/**
 * Reusable JARVIS-style HUD panel with corner brackets, thin glowing borders,
 * 8-12% glass blur, and staggered Framer Motion entrance.
 */
export function HudPanel({
  title,
  subtitle,
  badge,
  accent = "cyan",
  delay = 0,
  direction = "none",
  headerRight,
  className = "",
  bodyClassName = "",
  children,
}: HudPanelProps) {
  const styles = ACCENT_MAP[accent];
  const offset = getInitialOffset(direction);
  const headingId = useId();

  return (
    <motion.section
      initial={{ opacity: 0, x: offset.x, y: offset.y }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`relative rounded-[4px] ${styles.glass} ${className}`}
      aria-labelledby={title ? headingId : undefined}
    >
      {/* Glowing HUD corner brackets */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 ${styles.bracket} shadow-[0_0_8px_rgba(0,229,255,0.65)]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-px -right-px h-3 w-3 border-t-2 border-r-2 ${styles.bracket} shadow-[0_0_8px_rgba(0,229,255,0.65)]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-px -left-px h-3 w-3 border-b-2 border-l-2 ${styles.bracket} shadow-[0_0_8px_rgba(0,229,255,0.65)]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 ${styles.bracket} shadow-[0_0_8px_rgba(0,229,255,0.65)]`}
      />

      {(title || headerRight || badge) && (
        <header className="px-3.5 pt-2.5 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              {title && (
                <h2
                  id={headingId}
                  className={`font-display text-xs font-bold tracking-[0.16em] uppercase truncate ${styles.title}`}
                >
                  {title}
                </h2>
              )}
              {badge && (
                <span
                  className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${styles.badge}`}
                >
                  {badge}
                </span>
              )}
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </div>
          {subtitle && (
            <p className="mt-0.5 font-sans text-xs tracking-wide text-[#a7c4cd] truncate">
              {subtitle}
            </p>
          )}
          <div className={`mt-2 h-px w-full bg-gradient-to-r ${styles.divider}`} />
        </header>
      )}

      <div className={bodyClassName}>{children}</div>
    </motion.section>
  );
}
