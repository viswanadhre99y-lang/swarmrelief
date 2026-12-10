"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSwarmStore } from "@/store/swarmStore";

export function RouteApprovalModal() {
  const approvalModalOpen = useSwarmStore((state) => state.approvalModalOpen);
  const approveAmberRoute = useSwarmStore((state) => state.approveAmberRoute);
  const rejectAmberRoute = useSwarmStore((state) => state.rejectAmberRoute);
  return (
      <AnimatePresence>
        {approvalModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Commander Route Approval"
          >
            <div className="hud-glass hud-glass-amber relative w-full max-w-md rounded-[4px] p-5">
              <h2 className="font-display text-sm font-bold tracking-[0.16em] text-[#ffb300] uppercase">
                COMMANDER APPROVAL GATE
              </h2>
              <p className="mt-2 font-mono text-xs text-[#c8f7ff]">
                TRUCK-3 → Malakpet Relief Shelter via amber zone, risk 0.62, saves 28 min.
              </p>
              <p className="mt-1.5 font-sans text-xs text-[#a7c4cd]">
                Max edge risk falls inside human-in-the-loop gate (0.50–0.80).
              </p>
              <div className="mt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={rejectAmberRoute}
                  aria-label="Reject Route"
                  className="rounded-[3px] border border-[#ff3d3d]/60 bg-[#ff3d3d]/15 px-3.5 py-1.5 font-mono text-xs font-bold text-[#ff3d3d] hover:bg-[#ff3d3d]/25 cursor-pointer"
                >
                  REJECT
                </button>
                <button
                  type="button"
                  onClick={approveAmberRoute}
                  aria-label="Approve Route"
                  className="rounded-[3px] border border-[#00ff9d]/70 bg-[#00ff9d]/20 px-4 py-1.5 font-mono text-xs font-bold text-[#00ff9d] hover:bg-[#00ff9d]/30 cursor-pointer"
                >
                  APPROVE ROUTE
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
  );
}
