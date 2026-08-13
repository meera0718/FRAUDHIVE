"use client";

import React, { useEffect, useRef, useState } from "react";
import { fetchInvestigations } from "../../../lib/api";
import AgentCollaborationView from "../../../components/AgentCollaborationView";
import { GlassPanel, GlassBadge } from "../../../components/ui/glass";
import { useWebSocket } from "../../../lib/hooks/useWebSocket";
import { ErrorState, useApiHealth } from "../../../components/ErrorState";

const AGENTS = ["DetectionAgent", "IdentityAgent", "GraphAgent", "IntelligenceAgent", "CountermeasureAgent"];

export default function AIControlRoomPage() {
  const { online, check } = useApiHealth();
  const [activeInv, setActiveInv] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [agentStatuses, setAgentStatuses] = useState<Record<string, string>>({});
  const [wsLog, setWsLog] = useState<{ ts: string; text: string }[]>([]);
  const [agentStartTimes, setAgentStartTimes] = useState<Record<string, number>>({});
  const [durations, setDurations] = useState<Record<string, number>>({});
  const startTimesRef = useRef<Record<string, number>>({});

  useEffect(() => {
    fetchInvestigations().then((invs) => {
      const running = invs.find((i: any) => i.status === "RUNNING");
      const target = running || invs.find((i: any) => i.fraud_ring_id === "FR-027") || invs[0];
      setActiveInv(target);
      if (target) {
        setEvents(target.agent_events || []);
        const statuses: Record<string, string> = {};
        AGENTS.forEach((a) => { statuses[a] = "IDLE"; });
        (target.agent_events || []).forEach((e: any) => {
          statuses[e.agent_name] = e.status === "COMPLETED" ? "COMPLETED" : e.status === "FAILED" ? "FAILED" : "RUNNING";
        });
        setAgentStatuses(statuses);
      }
    });
  }, []);

  useWebSocket<any>(activeInv ? `/ws/investigations/${activeInv.id}` : null, (msg) => {
    const ts = new Date().toLocaleTimeString();
    setWsLog((prev) => [{ ts, text: `[${msg.type}] ${msg.agent || ""} ${msg.message || ""}`.trim() }, ...prev.slice(0, 49)]);

    if (msg.type === "agent_start" && msg.agent) {
      setActiveAgent(msg.agent);
      setAgentStatuses((s) => ({ ...s, [msg.agent]: "RUNNING" }));
      startTimesRef.current[msg.agent] = Date.now();
      setAgentStartTimes({ ...startTimesRef.current });
    }
    if (msg.type === "agent_complete" && msg.agent) {
      const elapsed = startTimesRef.current[msg.agent] ? Date.now() - startTimesRef.current[msg.agent] : 0;
      setDurations((d) => ({ ...d, [msg.agent]: elapsed }));
      setAgentStatuses((s) => ({ ...s, [msg.agent]: msg.status === "FAILED" ? "FAILED" : "COMPLETED" }));
      setEvents((prev) => [
        ...prev,
        { id: Date.now(), agent_name: msg.agent, status: msg.status || "COMPLETED", message: msg.message, timestamp: new Date().toISOString() },
      ]);
    }
    if (msg.type === "investigation_complete") {
      setActiveAgent(null);
      fetchInvestigations().then((invs) => {
        const updated = invs.find((i: any) => i.id === activeInv?.id);
        if (updated) setActiveInv(updated);
      });
    }
    if (msg.type === "investigation_failed" && msg.agent) {
      setAgentStatuses((s) => ({ ...s, [msg.agent]: "FAILED" }));
    }
  });

  if (online === false) return <ErrorState variant="offline" onRetry={check} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">AI Control Room</h1>
        <p className="text-sm text-[var(--text-secondary)]">Live LangGraph agent orchestration — real WebSocket events only</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 min-h-[500px]">
          <AgentCollaborationView events={events} activeAgent={activeAgent} />
        </div>

        <div className="space-y-4">
          <GlassPanel padding="md">
            <h3 className="font-semibold text-[var(--text-primary)] mb-3">Agent Status Board</h3>
            <div className="space-y-2">
              {AGENTS.map((agent) => {
                const status = activeAgent === agent ? "RUNNING" : agentStatuses[agent] || "IDLE";
                const isActive = status === "RUNNING";
                const variant = status === "FAILED" ? "critical" : status === "COMPLETED" ? "low" : isActive ? "cyan" : "default";
                return (
                  <div
                    key={agent}
                    className={`flex justify-between items-center p-2.5 rounded-lg border text-xs transition-all duration-200 ${
                      isActive ? "border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/5 glow-active" : "border-[var(--border)]"
                    }`}
                  >
                    <span className="font-mono text-[var(--text-primary)]">{agent}</span>
                    <div className="flex items-center gap-2">
                      {durations[agent] ? (
                        <span className="text-[10px] font-mono text-[var(--text-secondary)]">{(durations[agent] / 1000).toFixed(1)}s</span>
                      ) : null}
                      <GlassBadge variant={variant as any}>{status}</GlassBadge>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassPanel>

          <GlassPanel padding="md">
            <h3 className="font-semibold text-[var(--text-primary)] mb-2">Current Investigation</h3>
            {activeInv ? (
              <dl className="text-xs space-y-1">
                <div className="flex justify-between"><dt className="text-[var(--text-secondary)]">ID</dt><dd className="font-mono">{activeInv.id}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-secondary)]">Status</dt><dd>{activeInv.status}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-secondary)]">Ring</dt><dd>{activeInv.fraud_ring_id}</dd></div>
                <div className="flex justify-between"><dt className="text-[var(--text-secondary)]">Events</dt><dd>{events.length}</dd></div>
              </dl>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">No investigation loaded</p>
            )}
          </GlassPanel>

          <GlassPanel padding="md" className="max-h-56 overflow-y-auto">
            <h3 className="font-semibold text-[var(--text-primary)] mb-2">Event Timeline</h3>
            {wsLog.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Waiting for WebSocket events…</p>
            ) : (
              wsLog.map((entry, i) => (
                <p key={i} className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                  <span className="text-[var(--accent-cyan)]">{entry.ts}</span> {entry.text}
                </p>
              ))
            )}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
