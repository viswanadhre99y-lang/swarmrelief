"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArcReactorRing } from "./ArcReactorRing";

interface BootSequenceProps {
  onComplete: () => void;
}

const LINE_ONE = "JARVIS-LINK ONLINE";
const LINE_TWO = "SWARM AGENTS: 6/6 ONLINE";

/**
 * 2-second JARVIS boot sequence:
 * "JARVIS-LINK ONLINE", then "SWARM AGENTS: 6/6 ONLINE" typing in, then fades into globe.
 */
export function BootSequence({ onComplete }: BootSequenceProps) {
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [typedOne, setTypedOne] = useState("");
  const [typedTwo, setTypedTwo] = useState("");

  useEffect(() => {
    if (reducedMotion) {
      onComplete();
      return;
    }
    let cancelled = false;
    let last = performance.now();
    let elapsed = 0;

    const interval = window.setInterval(() => {
      if (cancelled) return;
      const now = performance.now();
      elapsed += Math.min(50, Math.max(0, now - last));
      last = now;

      // 0 - 700ms: type LINE_ONE
      const charsOne = Math.min(
        LINE_ONE.length,
        Math.floor((elapsed / 650) * LINE_ONE.length)
      );
      setTypedOne(LINE_ONE.slice(0, charsOne));

      // 700 - 1550ms: type LINE_TWO
      if (elapsed >= 700) {
        setStep(2);
        const charsTwo = Math.min(
          LINE_TWO.length,
          Math.floor(((elapsed - 700) / 800) * LINE_TWO.length)
        );
        setTypedTwo(LINE_TWO.slice(0, charsTwo));
      }

      // 1650ms: fade out, 2000ms: finish
      if (elapsed >= 1650) {
        setStep(3);
      }
      if (elapsed >= 2000) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 32);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [onComplete, reducedMotion]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: step === 3 ? 0 : 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#02060d]/95 px-6"
      role="status"
      aria-live="polite"
      aria-label="SwarmRelief system boot sequence"
    >
      <div className="relative flex flex-col items-center gap-6">
        <ArcReactorRing size={136} fast />

        <div className="hud-glass relative w-[320px] sm:w-[400px] rounded-[4px] px-5 py-4 text-left">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-[#00e5ff]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-[#00e5ff]"
          />

          <p className="font-mono text-[11px] tracking-[0.2em] text-[#1ea7ff] uppercase">
            SWARMRELIEF COMMAND OS // V1.0
          </p>

          <div className="mt-3 space-y-2 font-mono text-sm">
            <div className="flex items-center gap-2 text-[#00e5ff]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]" />
              <span className="font-semibold tracking-wider">
                {typedOne}
                {step === 1 && <span className="animate-pulse">_</span>}
              </span>
            </div>

            <div
              className={`flex items-center gap-2 transition-opacity duration-200 ${
                step >= 2 ? "opacity-100 text-[#00ff9d]" : "text-[#a7c4cd]"
              }`}
            >
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  step >= 2
                    ? "bg-[#00ff9d] shadow-[0_0_8px_#00ff9d]"
                    : "bg-[#c8f7ff]/30"
                }`}
              />
              <span className="font-semibold tracking-wider">
                {step >= 2 ? typedTwo : "AWAITING SWARM HANDSHAKE..."}
                {step === 2 && <span className="animate-pulse">_</span>}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] font-mono text-[#a7c4cd]">
            <span>DETERMINISTIC ENGINE READY</span>
            <button
              type="button"
              onClick={onComplete}
              aria-label="Skip boot sequence"
              className="rounded-[2px] border border-[#00e5ff]/35 px-2 py-0.5 text-[#00e5ff] hover:bg-[#00e5ff]/15 transition-colors cursor-pointer"
            >
              SKIP
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
