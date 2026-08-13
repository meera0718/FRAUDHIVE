"use client";

import React, { useCallback, useEffect, useImperativeHandle, forwardRef, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
  Node,
  Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Maximize2, RotateCcw } from "lucide-react";
import { nodeColors } from "../lib/theme";
import { GlassButton } from "./ui/glass";

interface GraphNode {
  id: string;
  type: string;
  label: string;
  status?: string;
  is_core?: boolean;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type?: string;
  amount?: number;
}

export interface FraudGraphHandle {
  fitView: () => void;
  resetView: () => void;
}

interface FraudGraphViewProps {
  graphData: { nodes: GraphNode[]; edges: GraphEdge[] } | null;
  highlightIds?: string[];
  ringCoreIds?: string[];
  onNodeClick?: (id: string) => void;
}

function GraphLegend() {
  const types = [
    { type: "ACCOUNT", label: "Account" },
    { type: "DEVICE", label: "Device" },
    { type: "IP_ADDRESS", label: "IP Address" },
    { type: "MERCHANT", label: "Merchant" },
    { type: "BENEFICIARY", label: "Beneficiary" },
  ];
  return (
    <div className="flex flex-wrap gap-2 text-[10px]">
      {types.map(({ type, label }) => {
        const c = nodeColors[type];
        return (
          <span
            key={type}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded border font-mono"
            style={{ borderColor: c.border, color: c.text, background: c.bg }}
          >
            <span className="w-2 h-2 rounded-full" style={{ background: c.text }} />
            {label}
          </span>
        );
      })}
    </div>
  );
}

function FraudGraphInner({
  graphData,
  highlightIds = [],
  ringCoreIds = [],
  onNodeClick,
  graphRef,
}: FraudGraphViewProps & { graphRef?: React.Ref<FraudGraphHandle> }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const { fitView, setViewport } = useReactFlow();

  const layout = useCallback(
    (data: { nodes: GraphNode[]; edges: GraphEdge[] }) => {
      const cols = Math.max(1, Math.ceil(Math.sqrt(data.nodes.length)));
      const flowNodes: Node[] = data.nodes.map((n, i) => {
        const colors = nodeColors[n.type] || nodeColors.ACCOUNT;
        const isHighlighted = highlightIds.includes(n.id);
        const isCore = ringCoreIds.includes(n.id) || n.is_core;
        const isSelected = selected === n.id;
        return {
          id: n.id,
          position: { x: (i % cols) * 200, y: Math.floor(i / cols) * 130 },
          data: { label: `${n.label || n.id}\n[${n.type}]`, type: n.type },
          style: {
            background: colors.bg,
            border: `2px solid ${isCore ? "var(--accent-violet)" : isHighlighted || isSelected ? colors.text : colors.border}`,
            color: colors.text,
            borderRadius: 10,
            padding: "10px 12px",
            fontSize: 11,
            fontWeight: isCore ? 700 : 400,
            boxShadow: isCore
              ? "0 0 16px rgba(139,92,246,0.35)"
              : isHighlighted || isSelected
              ? `0 0 12px ${colors.text}40`
              : undefined,
            minWidth: 110,
            whiteSpace: "pre-line" as const,
          },
        };
      });

      const flowEdges: Edge[] = data.edges.map((e) => {
        const isSuspicious = highlightIds.includes(e.source) || highlightIds.includes(e.target);
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.type?.replace(/_/g, " ") + (e.amount ? ` ₹${Math.round(e.amount).toLocaleString("en-IN")}` : ""),
          labelStyle: { fill: "var(--text-secondary)", fontSize: 9 },
          animated: isSuspicious,
          className: isSuspicious ? "suspicious" : undefined,
          style: {
            stroke: isSuspicious ? "var(--color-critical)" : "var(--text-secondary)",
            opacity: isSuspicious ? 0.9 : 0.4,
            strokeWidth: isSuspicious ? 2 : 1.5,
          },
          markerEnd: { type: MarkerType.ArrowClosed, color: isSuspicious ? "var(--color-critical)" : "var(--text-secondary)" },
        };
      });

      setNodes(flowNodes);
      setEdges(flowEdges);
      setTimeout(() => fitView({ padding: 0.15, duration: 300 }), 50);
    },
    [highlightIds, ringCoreIds, selected, setNodes, setEdges, fitView]
  );

  useEffect(() => {
    if (graphData) layout(graphData);
  }, [graphData, layout]);

  useImperativeHandle(graphRef, () => ({
    fitView: () => fitView({ padding: 0.15, duration: 300 }),
    resetView: () => setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 300 }),
  }));

  const selectedNode = useMemo(() => graphData?.nodes.find((n) => n.id === selected), [graphData, selected]);

  if (!graphData) {
    return (
      <div className="h-[500px] flex items-center justify-center glass-panel rounded-xl border border-[var(--border)]">
        <p className="text-[var(--text-secondary)]">Select a fraud ring to visualize the network graph.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GraphLegend />
        <div className="flex gap-2">
          <GlassButton variant="ghost" size="sm" onClick={() => fitView({ padding: 0.15, duration: 300 })}>
            <Maximize2 size={14} /> Fit View
          </GlassButton>
          <GlassButton variant="ghost" size="sm" onClick={() => setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 300 })}>
            <RotateCcw size={14} /> Reset
          </GlassButton>
        </div>
      </div>
      <div className="flex flex-col lg:flex-row gap-4 h-[560px]">
        <div className="flex-1 rounded-xl border border-[var(--border)] overflow-hidden glass-panel">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => {
              setSelected(node.id);
              onNodeClick?.(node.id);
            }}
            proOptions={{ hideAttribution: true }}
            minZoom={0.2}
            maxZoom={2}
          >
            <Background color="var(--grid-color)" gap={20} />
            <Controls className="!bg-[var(--surface)] !border-[var(--border)] !shadow-lg" />
            <MiniMap
              nodeColor={(n) => nodeColors[(n.data as { type?: string })?.type || "ACCOUNT"]?.text || "#6366f1"}
              maskColor="var(--surface)"
              className="!bg-[var(--card)] !border-[var(--border)]"
            />
          </ReactFlow>
        </div>
        {selectedNode && (
          <div className="w-full lg:w-56 glass-panel rounded-xl p-4 border border-[var(--border)] shrink-0">
            <h4 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mb-2">Node Inspector</h4>
            <p className="font-mono text-sm text-[var(--text-primary)]">{selectedNode.id}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Type: {selectedNode.type}</p>
            <p className="text-xs text-[var(--text-secondary)]">Label: {selectedNode.label}</p>
            <p className="text-xs text-[var(--text-secondary)]">Status: {selectedNode.status || "ACTIVE"}</p>
            {(ringCoreIds.includes(selectedNode.id) || selectedNode.is_core) && (
              <p className="text-xs text-[var(--accent-violet)] mt-2 font-semibold">● Core ring member</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const FraudGraphView = forwardRef<FraudGraphHandle, FraudGraphViewProps>(function FraudGraphView(props, ref) {
  return (
    <ReactFlowProvider>
      <FraudGraphInner {...props} graphRef={ref} />
    </ReactFlowProvider>
  );
});

export default FraudGraphView;
