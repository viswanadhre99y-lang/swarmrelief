"use client";

import React from "react";

interface ArcReactorRingProps {
  size?: number;
  className?: string;
  fast?: boolean;
}

/**
 * Rotating concentric arc-reactor rings for JARVIS logo, boot sequence, and globe frame.
 */
export function ArcReactorRing({
  size = 40,
  className = "",
  fast = false,
}: ArcReactorRingProps) {
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        className={`absolute inset-0 h-full w-full ${
          fast ? "animate-arc-spin-fast" : "animate-arc-spin"
        }`}
      >
        <circle
          cx="60"
          cy="60"
          r="56"
          fill="none"
          stroke="#00e5ff"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="16 8 4 8"
        />
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke="#1ea7ff"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray="34 18"
        />
      </svg>

      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 h-full w-full animate-arc-spin-reverse"
      >
        <circle
          cx="60"
          cy="60"
          r="37"
          fill="none"
          stroke="#00e5ff"
          strokeOpacity="0.72"
          strokeWidth="1.6"
          strokeDasharray="12 10 28 10"
        />
        <circle
          cx="60"
          cy="60"
          r="26"
          fill="none"
          stroke="#00e5ff"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
      </svg>

      <span
        className="rounded-full bg-[#00e5ff] shadow-[0_0_12px_#00e5ff,0_0_24px_rgba(30,167,255,0.75)]"
        style={{
          width: Math.max(5, Math.round(size * 0.14)),
          height: Math.max(5, Math.round(size * 0.14)),
        }}
      />
    </div>
  );
}
