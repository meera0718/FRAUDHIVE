"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from "recharts";
import { fetchDashboardMetrics, fetchTransactions } from "../../../lib/api";
import { GlassStatCard } from "../../../components/ui/glass";
import { AnimatedCounter } from "../../../components/AnimatedCounter";
import ThreatFeed from "../../../components/ThreatFeed";
import { formatCurrency } from "../../../lib/theme";

const CHART_COLORS = ["#10b981", "#f59e0b", "#f97316", "#ef4444"];

export default function CommandCenterPage() {
  const [metrics, setMetrics] = useState<any>(null);
  const [velocity, setVelocity] = useState<{ hour: string; count: number }[]>([]);
  const [geo, setGeo] = useState<{ location: string; count: number }[]>([]);

  useEffect(() => {
    fetchDashboardMetrics().then(setMetrics);
    fetchTransactions(200).then((txns) => {
      const hourMap: Record<string, number> = {};
      const locMap: Record<string, number> = {};
      txns.forEach((t: any) => {
        const h = new Date(t.timestamp).getHours();
        hourMap[h] = (hourMap[h] || 0) + 1;
        const loc = t.location?.split(",")[0] || "Unknown";
        locMap[loc] = (locMap[loc] || 0) + 1;
      });
      setVelocity(
        Object.entries(hourMap)
          .map(([h, c]) => ({ hour: `${h}:00`, count: c }))
          .sort((a, b) => parseInt(a.hour) - parseInt(b.hour))
      );
      setGeo(
        Object.entries(locMap)
          .map(([location, count]) => ({ location, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8)
      );
    });
    const interval = setInterval(() => fetchDashboardMetrics().then(setMetrics), 15000);
    return () => clearInterval(interval);
  }, []);

  if (!metrics) {
    return <div className="flex items-center justify-center h-64 text-[var(--text-secondary)]">Loading command center...</div>;
  }

  const riskData = Object.entries(metrics.risk_distribution || {}).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Command Center</h1>
        <p className="text-sm text-[var(--text-secondary)]">Financial security operations overview</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassStatCard label="Total Transactions" value={<AnimatedCounter value={metrics.total_transactions} />} />
        <GlassStatCard label="Suspicious" value={<AnimatedCounter value={metrics.suspicious_transactions} />} sub="Flagged for review" />
        <GlassStatCard label="Active Investigations" value={<AnimatedCounter value={metrics.active_investigations} />} />
        <GlassStatCard label="Fraud Rings" value={<AnimatedCounter value={metrics.fraud_rings_detected} />} pulse={metrics.critical_alerts > 0} />
        <GlassStatCard label="Potential Exposure" value={formatCurrency(metrics.potential_financial_exposure)} />
        <GlassStatCard label="Fraud Prevented" value={formatCurrency(metrics.fraud_prevented)} trend="up" />
        <GlassStatCard label="High-Risk Accounts" value={<AnimatedCounter value={metrics.high_risk_accounts} />} />
        <GlassStatCard label="Critical Alerts" value={<AnimatedCounter value={metrics.critical_alerts} />} pulse={metrics.critical_alerts > 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <ChartPanel title="Risk Distribution">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={riskData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80}>
                  {riskData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartPanel>
          <ChartPanel title="Transaction Velocity">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={velocity}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="hour" tick={{ fill: "var(--text-secondary)", fontSize: 10 }} />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                <Line type="monotone" dataKey="count" stroke="var(--accent-cyan)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>
          <ChartPanel title="Geographic Activity" className="md:col-span-2">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={geo}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="location" tick={{ fill: "var(--text-secondary)", fontSize: 10 }} />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                <Bar dataKey="count" fill="var(--accent-violet)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>
        </div>
        <ThreatFeed />
      </div>

      <ChartPanel title="Active AI Agents">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {Object.entries(metrics.agent_status || {}).map(([agent, status]) => (
            <div key={agent} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              <p className="text-xs text-[var(--text-secondary)]">{agent.replace("Agent", "")}</p>
              <p className={`text-sm font-mono font-semibold mt-1 ${status === "ANALYZING" ? "text-[var(--accent-cyan)]" : "text-[var(--text-primary)]"}`}>
                {String(status)}
              </p>
            </div>
          ))}
        </div>
      </ChartPanel>
    </div>
  );
}

function ChartPanel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`glass-panel rounded-xl p-4 border border-[var(--border)] ${className}`}>
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">{title}</h3>
      {children}
    </div>
  );
}
