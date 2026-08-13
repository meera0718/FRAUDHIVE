"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import {
  fetchInvestigations,
  fetchFraudRings,
  fetchDashboardMetrics,
  getPdfReportUrl,
} from "../../../lib/api";
import { GlassBadge, GlassButton, GlassPanel } from "../../../components/ui/glass";
import { formatCurrency, formatPercent } from "../../../lib/theme";

export default function IntelligencePage() {
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [rings, setRings] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);

  useEffect(() => {
    fetchInvestigations().then(setInvestigations);
    fetchFraudRings().then(setRings);
    fetchDashboardMetrics().then(setMetrics);
  }, []);

  const completed = investigations.filter((i) => i.status === "COMPLETED");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Intelligence & Reports</h1>
        <p className="text-sm text-[var(--text-secondary)]">Investigation dossiers and fraud intelligence summaries</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label="Reports Available" value={String(completed.length)} />
        <MetricCard label="Fraud Rings" value={String(rings.length)} />
        <MetricCard label="Total Exposure" value={formatCurrency(metrics?.potential_financial_exposure || 0)} />
        <MetricCard label="Loss Prevented" value={formatCurrency(metrics?.fraud_prevented || 0)} />
      </div>

      <GlassPanel padding="md">
        <h3 className="font-semibold text-[var(--text-primary)] mb-4">Investigation Reports</h3>
        <div className="space-y-3">
          {investigations.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              <div>
                <p className="font-mono font-semibold text-[var(--text-primary)]">{inv.id}</p>
                <p className="text-xs text-[var(--text-secondary)]">{inv.fraud_ring_id} · {inv.status}</p>
              </div>
              <div className="flex items-center gap-2">
                <GlassBadge variant="violet">{formatPercent(inv.risk_score)}</GlassBadge>
                <Link href={`/investigations/${inv.id}`}>
                  <GlassButton variant="ghost" size="sm"><FileText size={14} /> Preview</GlassButton>
                </Link>
                {inv.status === "COMPLETED" && (
                  <a href={getPdfReportUrl(inv.id)} target="_blank" rel="noopener noreferrer">
                    <GlassButton variant="secondary" size="sm"><Download size={14} /> PDF</GlassButton>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </GlassPanel>

      <GlassPanel padding="md">
        <h3 className="font-semibold text-[var(--text-primary)] mb-4">Fraud Ring Summaries</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {rings.map((ring) => (
            <div key={ring.id} className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              <p className="font-mono text-sm text-[var(--text-primary)]">{ring.id}</p>
              <p className="font-semibold text-[var(--text-primary)] mt-1">{ring.name}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-2">{ring.evidence_summary}</p>
              <div className="flex gap-2 mt-3">
                <GlassBadge variant="critical">{formatPercent(ring.risk_score)}</GlassBadge>
                <GlassBadge variant="violet">{formatCurrency(ring.potential_exposure)}</GlassBadge>
              </div>
              <Link href={`/fraud-graph?ring=${ring.id}`} className="text-xs text-[var(--accent-primary)] mt-2 inline-block hover:underline">
                View graph →
              </Link>
            </div>
          ))}
        </div>
      </GlassPanel>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <GlassPanel padding="md">
      <p className="text-[10px] uppercase text-[var(--text-secondary)]">{label}</p>
      <p className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1">{value}</p>
    </GlassPanel>
  );
}
