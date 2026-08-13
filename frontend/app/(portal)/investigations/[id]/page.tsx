"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Play, Loader2 } from "lucide-react";
import {
  fetchInvestigation,
  startInvestigationAutopilot,
} from "../../../../lib/api";
import AgentCollaborationView from "../../../../components/AgentCollaborationView";
import EvidencePanel from "../../../../components/EvidencePanel";
import CountermeasurePanel from "../../../../components/CountermeasurePanel";
import WhatIfSimulator from "../../../../components/WhatIfSimulator";
import { GlassBadge, GlassButton, GlassPanel } from "../../../../components/ui/glass";
import { formatCurrency, formatPercent } from "../../../../lib/theme";
import { useWebSocket } from "../../../../lib/hooks/useWebSocket";

interface WsEvent {
  type: string;
  agent?: string;
  message?: string;
  status?: string;
  data?: { risk_score: number; status: string };
  error?: string;
}

export default function InvestigationDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [inv, setInv] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [wsEvents, setWsEvents] = useState<any[]>([]);

  const load = useCallback(async () => {
    const data = await fetchInvestigation(id);
    setInv(data);
    setRunning(data.status === "RUNNING");
    setWsEvents(data.agent_events || []);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useWebSocket<WsEvent>(inv ? `/ws/investigations/${id}` : null, (msg) => {
    if (msg.type === "agent_start" && msg.agent) {
      setActiveAgent(msg.agent);
      setRunning(true);
    }
    if (msg.type === "agent_complete" && msg.agent) {
      setWsEvents((prev) => [
        ...prev,
        {
          id: Date.now(),
          agent_name: msg.agent,
          status: msg.status || "COMPLETED",
          message: msg.message || "",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
    if (msg.type === "investigation_complete") {
      setRunning(false);
      setActiveAgent(null);
      load();
    }
    if (msg.type === "investigation_failed") {
      setRunning(false);
      setActiveAgent(null);
    }
  });

  const handleRun = async () => {
    setRunning(true);
    setWsEvents([]);
    await startInvestigationAutopilot(id);
  };

  if (!inv) {
    return <div className="flex items-center justify-center h-64 text-[var(--text-secondary)]">Loading investigation...</div>;
  }

  const projectedRisk = inv.human_decision === "APPROVED" || inv.human_decision === "MODIFIED" ? 0.214 : inv.risk_score;
  const projectedExposure = inv.human_decision === "APPROVED" || inv.human_decision === "MODIFIED"
    ? inv.potential_exposure * 0.13
    : inv.potential_exposure;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{inv.id}</h1>
          <p className="text-sm text-[var(--text-secondary)]">Fraud Ring: {inv.fraud_ring_id}</p>
        </div>
        <GlassButton variant="primary" onClick={handleRun} disabled={running}>
          {running ? <Loader2 className="animate-spin" size={16} /> : <Play size={16} />}
          Run Autonomous Investigation
        </GlassButton>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetaCard label="Risk Score" value={formatPercent(inv.risk_score)} />
        <MetaCard label="Exposure" value={formatCurrency(inv.potential_exposure)} />
        <MetaCard label="Status" value={inv.status} />
        <MetaCard label="Human Decision" value={inv.human_decision} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 min-h-[500px]">
        <GlassPanel padding="md" className="xl:col-span-1">
          <h3 className="font-semibold text-[var(--text-primary)] mb-3">Investigation Metadata</h3>
          <dl className="space-y-2 text-sm">
            <Row label="Created" value={new Date(inv.created_at).toLocaleString()} />
            <Row label="Ring ID" value={inv.fraud_ring_id || "N/A"} />
            <Row label="Evidence Items" value={String(inv.evidence?.length || 0)} />
            <Row label="Countermeasures" value={String(inv.countermeasures?.length || 0)} />
          </dl>
          {inv.fraud_ring && (
            <div className="mt-4 pt-4 border-t border-[var(--border)]">
              <p className="text-xs text-[var(--text-secondary)] uppercase mb-1">Ring Summary</p>
              <p className="text-sm text-[var(--text-primary)]">{inv.fraud_ring.name}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">{inv.fraud_ring.evidence_summary}</p>
            </div>
          )}
        </GlassPanel>

        <div className="xl:col-span-1 min-h-[400px]">
          <AgentCollaborationView events={wsEvents.length ? wsEvents : inv.agent_events} activeAgent={activeAgent} />
        </div>

        <div className="xl:col-span-1 min-h-[400px]">
          <EvidencePanel
            evidence={inv.evidence || []}
            riskScore={inv.risk_score}
          />
        </div>
      </div>

      <CountermeasurePanel
        investigationId={id}
        countermeasures={inv.countermeasures || []}
        onUpdate={load}
      />

      {(inv.countermeasures?.length > 0 || inv.status === "COMPLETED") && (
        <WhatIfSimulator
          currentRisk={inv.risk_score}
          currentExposure={inv.potential_exposure}
          projectedRisk={projectedRisk}
          projectedExposure={projectedExposure}
          accountsAtRisk={inv.countermeasures?.filter((c: any) => c.action === "FREEZE_ACCOUNT").length || 0}
        />
      )}
    </div>
  );
}

function MetaCard({ label, value }: { label: string; value: string }) {
  return (
    <GlassPanel padding="sm">
      <p className="text-[10px] uppercase text-[var(--text-secondary)]">{label}</p>
      <p className="font-mono font-semibold text-[var(--text-primary)]">{value}</p>
    </GlassPanel>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-[var(--text-secondary)]">{label}</dt>
      <dd className="font-mono text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}
