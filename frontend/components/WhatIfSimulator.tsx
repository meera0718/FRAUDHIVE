"use client";

import React from "react";
import { motion } from "framer-motion";
import { GlassPanel, GlassBadge } from "./ui/glass";
import { formatCurrency, formatPercent } from "../lib/theme";
import { AnimatedCounter } from "./AnimatedCounter";

export default function WhatIfSimulator({
  currentRisk,
  currentExposure,
  projectedRisk,
  projectedExposure,
  accountsAtRisk,
  projectedTransactions,
  label = "Countermeasure Impact Simulation",
}: {
  currentRisk: number;
  currentExposure: number;
  projectedRisk: number;
  projectedExposure: number;
  accountsAtRisk: number;
  projectedTransactions?: number;
  label?: string;
}) {
  const riskReduction = ((currentRisk - projectedRisk) / currentRisk) * 100;
  const exposureReduction = currentExposure - projectedExposure;

  return (
    <GlassPanel padding="md">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h3 className="font-semibold text-[var(--text-primary)]">{label}</h3>
        <GlassBadge variant="medium">SIMULATED PROJECTION</GlassBadge>
      </div>
      <p className="text-xs text-[var(--text-secondary)] mb-4">
        These values are simulated projections for analyst decision support — not guaranteed financial outcomes.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ScenarioCard title="NO ACTION" variant="danger">
          <Metric label="Risk Score" value={formatPercent(currentRisk)} />
          <Metric label="Potential Exposure" value={formatCurrency(currentExposure)} />
          <Metric label="Accounts at Risk" value={String(accountsAtRisk)} />
          {projectedTransactions !== undefined && (
            <Metric label="Projected Transactions" value={String(projectedTransactions)} />
          )}
        </ScenarioCard>

        <ScenarioCard title="APPLY COUNTERMEASURES" variant="success">
          <AnimatedMetric label="Risk Score" from={currentRisk} to={projectedRisk} isPercent />
          <AnimatedMetric label="Potential Exposure" from={currentExposure} to={projectedExposure} isCurrency />
          <Metric label="Exposure Reduction" value={formatCurrency(exposureReduction)} highlight />
          <Metric label="Risk Reduction" value={`${riskReduction.toFixed(1)}%`} highlight />
        </ScenarioCard>
      </div>

      <motion.div
        className="mt-4 p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-center"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] mb-2">Simulated Projection</p>
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <span>
            Risk{" "}
            <span className="font-mono font-bold text-[var(--color-critical)]">{formatPercent(currentRisk)}</span>
            {" → "}
            <span className="font-mono font-bold text-[var(--color-low)]">{formatPercent(projectedRisk)}</span>
          </span>
          <span className="text-[var(--border)]">|</span>
          <span>
            Exposure{" "}
            <span className="font-mono font-bold">{formatCurrency(currentExposure)}</span>
            {" → "}
            <span className="font-mono font-bold text-[var(--color-low)]">{formatCurrency(projectedExposure)}</span>
          </span>
        </div>
      </motion.div>
    </GlassPanel>
  );
}

function ScenarioCard({ title, variant, children }: { title: string; variant: "danger" | "success"; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={`p-4 rounded-xl border ${
        variant === "danger" ? "border-red-500/30 bg-red-500/5" : "border-emerald-500/30 bg-emerald-500/5"
      }`}
    >
      <h4 className="text-xs font-mono font-bold tracking-widest mb-3 text-[var(--text-secondary)]">{title}</h4>
      <div className="space-y-2">{children}</div>
    </motion.div>
  );
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className={`font-mono font-semibold ${highlight ? "text-[var(--color-low)]" : "text-[var(--text-primary)]"}`}>{value}</span>
    </div>
  );
}

function AnimatedMetric({
  label,
  from,
  to,
  isPercent,
  isCurrency,
}: {
  label: string;
  from: number;
  to: number;
  isPercent?: boolean;
  isCurrency?: boolean;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className="font-mono font-semibold text-[var(--color-low)]">
        {isCurrency ? (
          formatCurrency(to)
        ) : isPercent ? (
          <>
            <AnimatedCounter value={to * 100} decimals={1} />%
          </>
        ) : (
          to
        )}
      </span>
    </div>
  );
}
