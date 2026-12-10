"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Globe, { GlobeMethods } from "react-globe.gl";
import { DISASTER_ZONES, DisasterZone } from "@/data/zones";
import { createDarkEarthTexture } from "./earthTexture";

interface GlobeCanvasProps {
  width: number;
  height: number;
  hoveredZoneId: string | null;
  flyingZoneId: string | null;
  onHoverZone: (zone: DisasterZone | null) => void;
  onClickZone: (zone: DisasterZone) => void;
}

interface RingDatum {
  lat: number;
  lng: number;
  maxR: number;
  propagationSpeed: number;
  repeatPeriod: number;
  color: string;
}

function isWebGLSupported(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export function GlobeCanvas({
  width,
  height,
  hoveredZoneId,
  flyingZoneId,
  onHoverZone,
  onClickZone,
}: GlobeCanvasProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const [webglReady] = useState<boolean>(() => isWebGLSupported());
  const textureUrl = useMemo(() => createDarkEarthTexture(), []);

  // Configure slow auto-rotation and initial India/Indian Ocean camera focus
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    const controls = globe.controls();
    if (controls) {
      controls.autoRotate = !flyingZoneId && !hoveredZoneId;
      controls.autoRotateSpeed = 0.45;
      controls.enableZoom = true;
      controls.minDistance = 140;
      controls.maxDistance = 420;
    }
  }, [flyingZoneId, hoveredZoneId]);

  // Set initial vantage point on mount
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointOfView({ lat: 15, lng: 74, altitude: 2.1 }, 0);
  }, []);

  // Fly camera to hovered list item subtly or clicked zone (~1.5s)
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    if (flyingZoneId) {
      const target = DISASTER_ZONES.find((z) => z.id === flyingZoneId);
      if (target) {
        globe.pointOfView(
          { lat: target.lat, lng: target.lng, altitude: 0.42 },
          1450
        );
      }
      return;
    }

    if (hoveredZoneId) {
      const hovered = DISASTER_ZONES.find((z) => z.id === hoveredZoneId);
      if (hovered) {
        globe.pointOfView(
          { lat: hovered.lat, lng: hovered.lng, altitude: 1.85 },
          650
        );
      }
    }
  }, [flyingZoneId, hoveredZoneId]);

  const ringsData: RingDatum[] = useMemo(() => {
    const baseRings = DISASTER_ZONES.map((z) => ({
      lat: z.lat,
      lng: z.lng,
      maxR: z.id === flyingZoneId ? 14 : z.severityLevel === "CRITICAL" ? 7.5 : 5.5,
      propagationSpeed: z.id === flyingZoneId ? 7 : 2.6,
      repeatPeriod: z.id === flyingZoneId ? 420 : 1200,
      color:
        z.id === flyingZoneId
          ? "rgba(0, 229, 255, 0.95)"
          : z.severityLevel === "CRITICAL"
            ? "rgba(255, 61, 61, 0.9)"
            : "rgba(255, 179, 0, 0.9)",
    }));
    return baseRings;
  }, [flyingZoneId]);

  if (!webglReady) {
    // Graceful fallback if WebGL is disabled in the browser
    return (
      <div
        className="relative flex items-center justify-center rounded-full border border-[#00e5ff]/35 bg-[#041122]/80 shadow-[0_0_50px_rgba(0,229,255,0.14)]"
        style={{ width: Math.min(width, height) * 0.72, height: Math.min(width, height) * 0.72 }}
        aria-label="Interactive 2D Fallback Globe"
      >
        <div className="text-center px-6">
          <p className="font-mono text-xs text-[#00e5ff] uppercase tracking-widest">
            TACTICAL PROJECTION MODE
          </p>
          <p className="mt-1 font-sans text-xs text-[#c8f7ff]/70">
            Select any active disaster zone on the left panel to deploy the swarm.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Globe
      ref={globeRef}
      width={width}
      height={height}
      backgroundColor="rgba(0,0,0,0)"
      globeImageUrl={textureUrl || undefined}
      showAtmosphere
      atmosphereColor="#1ea7ff"
      atmosphereAltitude={0.18}
      ringsData={ringsData}
      ringLat="lat"
      ringLng="lng"
      ringMaxRadius="maxR"
      ringPropagationSpeed="propagationSpeed"
      ringRepeatPeriod="repeatPeriod"
      ringColor={(d: object) => (d as RingDatum).color}
      htmlElementsData={DISASTER_ZONES}
      htmlLat={(d: object) => (d as DisasterZone).lat}
      htmlLng={(d: object) => (d as DisasterZone).lng}
      htmlAltitude={() => 0.025}
      htmlElement={(d: object) => {
        const zone = d as DisasterZone;
        const isHovered = zone.id === hoveredZoneId;
        const isFlying = zone.id === flyingZoneId;
        const isCritical = zone.severityLevel === "CRITICAL";
        const coreColor = isCritical ? "#ff3d3d" : "#ffb300";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute(
          "aria-label",
          `Select ${zone.name}, ${zone.severityLevel} severity`
        );
        btn.style.cssText = `
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: ${isHovered || isFlying ? "28px" : "20px"};
          height: ${isHovered || isFlying ? "28px" : "20px"};
          border-radius: 9999px;
          border: 1.5px solid ${coreColor};
          background: rgba(2, 6, 13, 0.78);
          box-shadow: 0 0 ${isHovered ? "18px" : "10px"} ${coreColor};
          cursor: pointer;
          pointer-events: auto;
          transform: translate(-50%, -50%) scale(${isHovered ? 1.25 : 1});
          transition: transform 180ms ease, box-shadow 180ms ease;
        `;

        const dot = document.createElement("span");
        dot.style.cssText = `
          width: 8px;
          height: 8px;
          border-radius: 9999px;
          background: ${coreColor};
          box-shadow: 0 0 8px ${coreColor};
        `;
        btn.appendChild(dot);

        const tag = document.createElement("span");
        tag.textContent = zone.shortName.toUpperCase();
        tag.style.cssText = `
          position: absolute;
          left: 100%;
          margin-left: 6px;
          white-space: nowrap;
          font-family: monospace;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #c8f7ff;
          background: rgba(2, 6, 13, 0.85);
          border: 1px solid rgba(0, 229, 255, 0.35);
          padding: 1px 5px;
          border-radius: 2px;
          pointer-events: none;
        `;
        btn.appendChild(tag);

        btn.onmouseenter = () => onHoverZone(zone);
        btn.onmouseleave = () => onHoverZone(null);
        btn.onclick = (e) => {
          e.stopPropagation();
          onClickZone(zone);
        };

        return btn;
      }}
    />
  );
}
