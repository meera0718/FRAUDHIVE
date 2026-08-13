"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { fetchInvestigations } from "../../../lib/api";
import { GlassBadge, GlassPanel } from "../../../components/ui/glass";
import { formatCurrency, formatPercent, riskLevel } from "../../../lib/theme";

export default function InvestigationsPage() {
  const [investigations, setInvestigations] = useState<any[]>([]);

  useEffect(() => {
    fetchInvestigations().then(setInvestigations);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Investigations Lab</h1>
        <p className="text-sm text-[var(--text-secondary)]">Autonomous fraud ring investigations</p>
      </div>

      <div className="grid gap-4">
        {investigations.map((inv) => (
          <Link key={inv.id} href={`/investigations/${inv.id}`}>
            <GlassPanel hover className="cursor-pointer">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-[var(--text-primary)]">{inv.id}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">Ring: {inv.fraud_ring_id || "N/A"}</p>
                </div>
                <div className="flex items-center gap-3">
                  <GlassBadge variant={riskLevel(inv.risk_score)}>{formatPercent(inv.risk_score)} risk</GlassBadge>
                  <GlassBadge variant="violet">{inv.status}</GlassBadge>
                  <GlassBadge variant={inv.human_decision === "APPROVED" ? "low" : inv.human_decision === "REJECTED" ? "critical" : "medium"}>
                    {inv.human_decision}
                  </GlassBadge>
                </div>
                <p className="text-sm font-mono text-[var(--text-secondary)]">
                  Exposure: {formatCurrency(inv.potential_exposure)}
                </p>
              </div>
            </GlassPanel>
          </Link>
        ))}
      </div>
    </div>
  );
}
