"use client";

import React, { useEffect, useState, Suspense } from "react";
import { fetchFraudRings, fetchExpandedRingGraph, fetchFraudRingExplain } from "../../../lib/api";
import FraudGraphView from "../../../components/FraudGraphView";
import FraudRingExplain from "../../../components/FraudRingExplain";
import { GlassButton, GlassPanel } from "../../../components/ui/glass";
import { ErrorState, useApiHealth } from "../../../components/ErrorState";
import { useSearchParams } from "next/navigation";

export default function FraudGraphPage() {
  return (
    <Suspense fallback={<div className="p-6 text-[var(--text-secondary)]">Loading graph...</div>}>
      <FraudGraphContent />
    </Suspense>
  );
}

function FraudGraphContent() {
  const searchParams = useSearchParams();
  const { online, check } = useApiHealth();
  const [rings, setRings] = useState<any[]>([]);
  const [selectedRing, setSelectedRing] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<any>(null);
  const [explain, setExplain] = useState<any>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [ringCoreIds, setRingCoreIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFraudRings()
      .then((r) => {
        setRings(r);
        const fromQuery = searchParams.get("ring");
        setSelectedRing(fromQuery && r.some((x: any) => x.id === fromQuery) ? fromQuery : r[0]?.id || null);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    if (!selectedRing) return;
    Promise.all([
      fetchExpandedRingGraph(selectedRing),
      fetchFraudRingExplain(selectedRing),
    ]).then(([graph, expl]) => {
      setGraphData(graph);
      setExplain(expl);
      setRingCoreIds(graph.nodes?.filter((n: any) => n.is_core).map((n: any) => n.id) || []);
    });
  }, [selectedRing]);

  if (online === false) return <ErrorState variant="offline" onRetry={check} />;
  if (loading) return <ErrorState variant="loading" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Fraud Graph</h1>
          <p className="text-sm text-[var(--text-secondary)]">NetworkX relationship topology visualization</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedRing || ""}
            onChange={(e) => setSelectedRing(e.target.value)}
            className="px-3 py-2 rounded-lg glass-surface border border-[var(--border)] text-sm text-[var(--text-primary)]"
            aria-label="Select fraud ring"
          >
            {rings.map((r) => (
              <option key={r.id} value={r.id}>{r.id} — {r.name}</option>
            ))}
          </select>
          <GlassButton variant="secondary" onClick={() => selectedRing && fetchExpandedRingGraph(selectedRing).then(setGraphData)}>
            Expand Ring
          </GlassButton>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <FraudGraphView
            graphData={graphData}
            highlightIds={highlightIds}
            ringCoreIds={ringCoreIds}
            onNodeClick={(id) => setHighlightIds([id])}
          />
        </div>
        <FraudRingExplain
          data={explain}
          onEvidenceClick={setHighlightIds}
          activeEntities={highlightIds}
        />
      </div>
    </div>
  );
}
