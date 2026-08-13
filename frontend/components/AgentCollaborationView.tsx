"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Activity, 
  Search, 
  Share2, 
  BrainCircuit, 
  ShieldAlert, 
  CheckCircle2, 
  Loader2,
  Cpu,
} from "lucide-react";

interface AgentEvent {
  id: number;
  agent_name: string;
  status: string; // WAITING, ANALYZING, COMPLETED, FAILED
  message: string;
  timestamp: string;
}

interface AgentCollaborationViewProps {
  events: AgentEvent[];
  activeAgent: string | null;
}

export default function AgentCollaborationView({ events, activeAgent }: AgentCollaborationViewProps) {
  
  const agents = [
    {
      id: "DetectionAgent",
      name: "Detection Agent",
      role: "Transaction Anomaly Scanner",
      icon: Activity,
      responsibilities: ["Transaction velocity scoring", "IsolationForest deviation", "Volume anomaly sweeps"],
      checking: "Checking: 10,248 transactions, velocity logs.",
      found: "Found: 3 critical deviation bursts."
    },
    {
      id: "IdentityAgent",
      name: "Identity Agent",
      role: "Infrastructure Matcher",
      icon: Search,
      responsibilities: ["Device fingerprint overlaps", "IP subnet checks", "Account linkage maps"],
      checking: "Checking: 2,420 accounts, 500 device fingerprints, 500 IPs.",
      found: "Found: 12 identity connections."
    },
    {
      id: "GraphAgent",
      name: "Graph Agent",
      role: "Topology Investigator",
      icon: Share2,
      responsibilities: ["NetworkX community search", "Circular money path cycles", "Density checks"],
      checking: "Checking: Heterogeneous relationship graph structures.",
      found: "Found: 1 high-density ring."
    },
    {
      id: "IntelligenceAgent",
      name: "Intelligence Agent",
      role: "Cognitive Explainer",
      icon: BrainCircuit,
      responsibilities: ["Gemini pattern mapping", "Forensic summary dossier", "NLP explanation summary"],
      checking: "Processing: Telemetry & evidence strings via LLM.",
      found: "Pattern: Coordinated device syndicate."
    },
    {
      id: "CountermeasureAgent",
      name: "Countermeasure Agent",
      role: "Mitigation Architect",
      icon: ShieldAlert,
      responsibilities: ["Exposure forecasting", "Granular block recommendation", "Checklist generator"],
      checking: "Analyzing: Account balances and device permissions.",
      found: "Drafted: 11 mitigation ledger items."
    }
  ];

  const getAgentStatus = (agentId: string) => {
    // If we have events, search for the latest status
    const agentEvents = events.filter(e => e.agent_name === agentId);
    if (agentEvents.length > 0) {
      const latest = agentEvents[agentEvents.length - 1];
      return latest.status; // ANALYZING, COMPLETED, FAILED
    }
    
    // Fallback to activeAgent prop
    if (activeAgent === agentId) return "ANALYZING";
    
    // Check if previous agents are complete to determine WAITING
    const idx = agents.findIndex(a => a.id === agentId);
    const activeIdx = activeAgent ? agents.findIndex(a => a.id === activeAgent) : -1;
    
    if (activeIdx !== -1 && idx < activeIdx) return "COMPLETED";
    return "WAITING";
  };

  return (
    <div className="glass-panel rounded-xl p-5 border border-zinc-800/80 shadow-xl flex flex-col h-full overflow-hidden">
      <div className="pb-4 border-b border-zinc-800/40 mb-5">
        <h3 className="font-semibold text-zinc-100 flex items-center gap-2">
          <Cpu className="text-cyan-400" size={18} /> AI Orchestration Node
        </h3>
        <p className="text-xs text-zinc-500">Live 5-agent LangGraph workflow execution stream</p>
      </div>

      {/* Agents Conduit Layout */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-6 scrollbar-thin">
        {agents.map((agent, index) => {
          const Icon = agent.icon;
          const status = getAgentStatus(agent.id);
          
          const isWaiting = status === "WAITING";
          const isRunning = status === "ANALYZING" || status === "RUNNING";
          const isDone = status === "COMPLETED" || status === "SUCCESS";
          
          return (
            <div key={agent.id} className="relative">
              {/* Vertical Conduit Line between nodes */}
              {index < agents.length - 1 && (
                <div className="absolute left-[26px] top-[52px] w-[2px] h-[32px] bg-zinc-800/60 overflow-hidden">
                  {/* Moving Particle in Conduit */}
                  {isDone && (
                    <motion.div 
                      className="w-full h-1/2 bg-gradient-to-b from-cyan-400 to-violet-500"
                      animate={{ y: [0, 32] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                    />
                  )}
                </div>
              )}

              {/* Agent Node Panel */}
              <div 
                className={`flex gap-4 p-3.5 rounded-lg border transition-all duration-300 relative ${
                  isRunning 
                    ? "bg-cyan-950/15 border-cyan-500/40 glow-active" 
                    : isDone 
                    ? "bg-zinc-950/40 border-zinc-800/80" 
                    : "bg-zinc-950/10 border-zinc-900/60 opacity-60"
                }`}
              >
                {/* Agent Icon Badge */}
                <div className={`w-11 h-11 rounded-lg flex items-center justify-center border transition-all duration-300 ${
                  isRunning 
                    ? "bg-cyan-950 border-cyan-500/80 text-cyan-400 animate-pulse" 
                    : isDone 
                    ? "bg-violet-950/30 border-violet-800/40 text-violet-400" 
                    : "bg-zinc-900 border-zinc-800 text-zinc-600"
                }`}>
                  <Icon size={22} />
                </div>

                {/* Agent Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-zinc-200">{agent.name}</span>
                    
                    {/* Status Pill */}
                    <span className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full ${
                      isRunning 
                        ? "bg-cyan-500/10 text-cyan-400 animate-pulse font-bold" 
                        : isDone 
                        ? "bg-violet-500/10 text-violet-400 font-bold" 
                        : "bg-zinc-900 text-zinc-600"
                    }`}>
                      {isRunning && <Loader2 size={10} className="animate-spin" />}
                      {isDone && <CheckCircle2 size={10} />}
                      {status}
                    </span>
                  </div>
                  
                  <p className="text-[11px] text-zinc-500 font-mono mt-0.5">{agent.role}</p>

                  {/* Telemetry output for running/done nodes */}
                  {(isRunning || isDone) && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-2 text-xs font-mono border-t border-zinc-800/40 pt-2 text-zinc-400 space-y-1 bg-black/15 p-2 rounded"
                    >
                      <p className="text-zinc-400 font-semibold">{isRunning ? agent.checking : agent.found}</p>
                      <ul className="text-[10px] text-zinc-500 list-disc list-inside space-y-0.5 pl-1">
                        {agent.responsibilities.slice(0, 2).map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
