"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, ChevronRight, CheckCircle2, Loader2, Download, AlertCircle } from "lucide-react";
import {
  fetchInvestigations,
  fetchInvestigation,
  startInvestigationAutopilot,
  fetchExpandedRingGraph,
  fetchFraudRingExplain,
  fetchInvestigationTimeline,
  getPdfReportUrl,
} from "../../../lib/api";
import AgentCollaborationView from "../../../components/AgentCollaborationView";
import EvidencePanel from "../../../components/EvidencePanel";
import WhatIfSimulator from "../../../components/WhatIfSimulator";
import CountermeasurePanel from "../../../components/CountermeasurePanel";
import FraudGraphView, { FraudGraphHandle } from "../../../components/FraudGraphView";
import FraudRingExplain from "../../../components/FraudRingExplain";
import FraudTimeline, { TimelineEvent } from "../../../components/FraudTimeline";
import ThreatFeed from "../../../components/ThreatFeed";
import { ErrorState, useApiHealth } from "../../../components/ErrorState";
import { GlassButton, GlassPanel, GlassBadge } from "../../../components/ui/glass";
import { formatCurrency, formatPercent } from "../../../lib/theme";
import { useWebSocket } from "../../../lib/hooks/useWebSocket";

const DEMO_STEPS = [
  "Start live fraud scenario",
  "Suspicious transactions appear",
  "DetectionAgent activates",
  "IdentityAgent discovers shared entities",
  "GraphAgent constructs fraud network",
  "Fraud ring becomes visible",
  "Evidence explained",
  "IntelligenceAgent identifies pattern",
  "CountermeasureAgent recommends actions",
  "Human analyst reviews",
  "What-If simulator",
  "Approve actions & reduce risk",
  "Generate intelligence report",
];

export default function DemoPage() {
  const { online, check } = useApiHealth();
  const graphRef = useRef<FraudGraphHandle>(null);
  const [step, setStep] = useState(0);
  const [inv, setInv] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [wsEvents, setWsEvents] = useState<any[]>([]);
  const [demoComplete, setDemoComplete] = useState(false);
  const [graphData, setGraphData] = useState<any>(null);
  const [explain, setExplain] = useState<any>(null);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [timelineIndex, setTimelineIndex] = useState(0);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [ringCoreIds, setRingCoreIds] = useState<string[]>([]);
  const [activeEvidenceIdx, setActiveEvidenceIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDemoInv = useCallback(async () => {
    try {
      const invs = await fetchInvestigations();
      const demo = invs.find((i: any) => i.fraud_ring_id === "FR-027") || invs[0];
      if (!demo) return;
      const detail = await fetchInvestigation(demo.id);
      setInv(detail);
      setError(null);

      if (demo.fraud_ring_id) {
        const [graph, expl, timeline] = await Promise.all([
          fetchExpandedRingGraph(demo.fraud_ring_id),
          fetchFraudRingExplain(demo.fraud_ring_id),
          fetchInvestigationTimeline(demo.id),
        ]);
        setGraphData(graph);
        setExplain(expl);
        setTimelineEvents(timeline.events || []);
        setRingCoreIds(graph.nodes?.filter((n: any) => n.is_core).map((n: any) => n.id) || []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load demo");
    }
  }, []);

  useEffect(() => {
    loadDemoInv();
  }, [loadDemoInv]);

  useWebSocket<any>(inv ? `/ws/investigations/${inv.id}` : null, (msg) => {
    if (msg.type === "investigation_start") setStep(1);
    if (msg.type === "agent_start") {
      setActiveAgent(msg.agent);
      const map: Record<string, number> = {
        DetectionAgent: 2, IdentityAgent: 3, GraphAgent: 4,
        IntelligenceAgent: 7, CountermeasureAgent: 8,
      };
      if (msg.agent === "GraphAgent") setStep(4);
      if (msg.agent && map[msg.agent] !== undefined) setStep(map[msg.agent]);
    }
    if (msg.type === "agent_complete") {
      setWsEvents((prev) => [
        ...prev,
        { id: Date.now(), agent_name: msg.agent, status: msg.status || "COMPLETED", message: msg.message, timestamp: new Date().toISOString() },
      ]);
      if (msg.agent === "GraphAgent") {
        setStep(5);
        graphRef.current?.fitView();
      }
      if (msg.agent === "IntelligenceAgent") setStep(6);
    }
    if (msg.type === "investigation_complete") {
      setRunning(false);
      setActiveAgent(null);
      setStep(9);
      loadDemoInv();
    }
  });

  const startDemo = async () => {
    if (!inv) return;
    setRunning(true);
    setWsEvents([]);
    setDemoComplete(false);
    setStep(1);
    await startInvestigationAutopilot(inv.id);
  };

  const handleEntityFocus = useCallback((entities: string[]) => {
    setHighlightIds(entities);
    graphRef.current?.fitView();
  }, []);

  const handleEvidenceClick = useCallback((entities: string[]) => {
    setHighlightIds(entities);
    setStep(6);
    graphRef.current?.fitView();
  }, []);

  const handleApprovalComplete = useCallback(() => {
    setStep(11);
    loadDemoInv().then(() => {
      setStep(12);
      setDemoComplete(true);
    });
  }, [loadDemoInv]);

  if (online === false) {
    return (
      <div className="space-y-4">
        <ErrorState variant="offline" onRetry={check} />
      </div>
    );
  }

  if (error) {
    return <ErrorState variant="error" message={error} onRetry={loadDemoInv} />;
  }

  if (!inv) {
    return <ErrorState variant="loading" />;
  }

  const currentRisk = inv.risk_score;
  const currentExposure = inv.potential_exposure;
  const projectedRisk = inv.human_decision !== "PENDING" ? inv.risk_score : 0.214;
  const projectedExposure = inv.human_decision !== "PENDING" ? inv.potential_exposure * 0.13 : currentExposure * 0.13;
  const showGraph = step >= 4;
  const showExplain = step >= 5;
  const showCountermeasures = step >= 9 && inv.countermeasures?.length > 0;
  const showWhatIf = step >= 10 || inv.human_decision !== "PENDING";
  const showPdf = demoComplete || (inv.status === "COMPLETED" && inv.human_decision !== "PENDING");

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] glass-panel p-6 md:p-8">
        <div className="absolute inset-0 aurora-glow-1 pointer-events-none" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <GlassBadge variant="cyan">LIVE DEMO</GlassBadge>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)] mt-2">FRAUDHIVE Investigation Demo</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              FR-027 Shared Device Ring — ₹8,74,000 exposure · 7 accounts · Real LangGraph pipeline
            </p>
          </div>
          <GlassButton variant="primary" size="lg" onClick={startDemo} disabled={running}>
            {running ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
            Start Live Fraud Scenario
          </GlassButton>
        </div>
      </div>

      {/* Progress stepper */}
      <GlassPanel padding="md">
        <div className="flex flex-wrap gap-1.5">
          {DEMO_STEPS.map((label, i) => (
            <div
              key={label}
              className={`flex items-center gap-1 text-[10px] md:text-xs px-2 py-1 rounded-full border transition-all duration-300 ${
                i <= step
                  ? "border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--accent-primary)]/10"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              {i < step ? <CheckCircle2 size={10} /> : i === step && running ? <Loader2 size={10} className="animate-spin" /> : null}
              <span className="hidden sm:inline">{label}</span>
              {i < DEMO_STEPS.length - 1 && <ChevronRight size={8} className="opacity-30 hidden md:inline" />}
            </div>
          ))}
        </div>
      </GlassPanel>

      {/* Live metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="Risk Score" value={formatPercent(inv.risk_score)} pulse={running} />
        <MetricCard label="Exposure" value={formatCurrency(inv.potential_exposure)} />
        <MetricCard label="Status" value={inv.status} />
        <MetricCard label="Human Decision" value={inv.human_decision} />
      </div>

      {/* Threat feed + agents (steps 1-3) */}
      {step >= 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1">
            <ThreatFeed />
          </div>
          <div className="lg:col-span-2 min-h-[380px]">
            <AgentCollaborationView events={wsEvents.length ? wsEvents : inv.agent_events} activeAgent={activeAgent} />
          </div>
        </div>
      )}

      {/* Fraud graph (step 4+) */}
      {showGraph && (
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
            {step >= 5 && <CheckCircle2 size={16} className="text-[var(--color-low)]" />}
            Fraud Network Graph
          </h2>
          <FraudGraphView
            ref={graphRef}
            graphData={graphData}
            highlightIds={highlightIds}
            ringCoreIds={ringCoreIds}
            onNodeClick={(id) => setHighlightIds([id])}
          />
        </div>
      )}

      {/* Explainability + Evidence (step 5+) */}
      {showExplain && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <FraudRingExplain data={explain} onEvidenceClick={handleEvidenceClick} activeEntities={highlightIds} />
          <EvidencePanel
            evidence={inv.evidence || []}
            riskScore={inv.risk_score}
            onEntityClick={(id) => handleEntityFocus([id])}
            activeIndex={activeEvidenceIdx}
          />
        </div>
      )}

      {/* Timeline (step 4+) */}
      {step >= 4 && timelineEvents.length > 0 && (
        <FraudTimeline
          events={timelineEvents}
          activeIndex={timelineIndex}
          onIndexChange={setTimelineIndex}
          onEntityFocus={handleEntityFocus}
        />
      )}

      {/* Countermeasures (step 9+) */}
      {showCountermeasures && (
        <CountermeasurePanel
          investigationId={inv.id}
          countermeasures={inv.countermeasures}
          onUpdate={handleApprovalComplete}
        />
      )}

      {/* What-If (step 10+) */}
      {showWhatIf && (
        <WhatIfSimulator
          currentRisk={currentRisk}
          currentExposure={currentExposure}
          projectedRisk={projectedRisk}
          projectedExposure={projectedExposure}
          accountsAtRisk={7}
          projectedTransactions={14}
        />
      )}

      {/* PDF Report (step 12+) */}
      {showPdf && inv.status === "COMPLETED" && (
        <GlassPanel padding="md" className="text-center space-y-3">
          <GlassBadge variant="low">Investigation Complete</GlassBadge>
          <p className="font-semibold text-[var(--text-primary)]">Intelligence Report Ready</p>
          <p className="text-sm text-[var(--text-secondary)]">
            Risk reduced to {formatPercent(inv.risk_score)} after analyst approval
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href={getPdfReportUrl(inv.id)} target="_blank" rel="noopener noreferrer">
              <GlassButton variant="primary">
                <Download size={16} /> Download PDF Report
              </GlassButton>
            </a>
            <Link href={`/investigations/${inv.id}`}>
              <GlassButton variant="secondary">View Full Investigation</GlassButton>
            </Link>
          </div>
        </GlassPanel>
      )}

      {inv.status === "COMPLETED" && inv.countermeasures?.length === 0 && step >= 9 && (
        <GlassPanel padding="md" className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <AlertCircle size={16} />
          Re-run the investigation to generate countermeasure recommendations.
        </GlassPanel>
      )}
    </div>
  );
}

function MetricCard({ label, value, pulse }: { label: string; value: string; pulse?: boolean }) {
  return (
    <GlassPanel padding="sm" className={pulse ? "glow-active" : ""}>
      <p className="text-[10px] uppercase text-[var(--text-secondary)]">{label}</p>
      <p className="font-mono font-bold text-[var(--text-primary)]">{value}</p>
    </GlassPanel>
  );
}
