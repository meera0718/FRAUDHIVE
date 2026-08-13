"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Shield, Network, Brain, Activity, Users, GitCompare, ArrowRight, Play } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import LandingGridScanBackground from "../components/LandingGridScanBackground";
import { GlassButton, GlassCard } from "../components/ui/glass";

const features = [
  { icon: Brain, title: "Autonomous Investigation", desc: "5-agent LangGraph pipeline investigates fraud rings end-to-end" },
  { icon: Network, title: "Graph Intelligence", desc: "NetworkX maps accounts, devices, IPs, and cash-flow relationships" },
  { icon: Activity, title: "Real-Time Detection", desc: "Live transaction monitoring with IsolationForest anomaly scoring" },
  { icon: Shield, title: "Explainable AI", desc: "Forensic evidence dossiers with confidence and entity linking" },
  { icon: Users, title: "Human-in-the-Loop", desc: "Analyst approval required before any financial countermeasure" },
  { icon: GitCompare, title: "Countermeasure Simulation", desc: "What-If simulator compares no-action vs mitigated exposure" },
];

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="flex flex-col min-h-screen tech-grid">
      <header className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-[var(--border)] glass-surface sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center font-bold text-white shadow-lg shadow-[var(--accent-primary)]/20">FH</div>
          <span className="font-semibold tracking-wider uppercase text-[var(--text-primary)]">FraudHive</span>
        </div>
        <ThemeToggle />
      </header>

      <section className="flex-1 flex flex-col items-center justify-center px-4 md:px-6 py-12 md:py-20 text-center relative overflow-hidden">
        <LandingGridScanBackground />
        {mounted && (
          <svg className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none z-[1]" aria-hidden>
            {[...Array(12)].map((_, i) => (
              <motion.circle
                key={i}
                cx={`${8 + (i * 7) % 90}%`}
                cy={`${15 + (i * 11) % 70}%`}
                r="3"
                fill="var(--accent-primary)"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.2, 0.6, 0.2] }}
                transition={{ duration: 3, delay: i * 0.3, repeat: Infinity }}
              />
            ))}
            {[...Array(6)].map((_, i) => (
              <motion.line
                key={`l-${i}`}
                x1={`${10 + i * 15}%`}
                y1="25%"
                x2={`${25 + i * 12}%`}
                y2="75%"
                stroke="var(--accent-cyan)"
                strokeWidth="0.5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1, opacity: 0.3 }}
                transition={{ duration: 2.5, delay: i * 0.25 }}
              />
            ))}
          </svg>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="relative z-10">
          <p className="text-xs md:text-sm font-mono text-[var(--accent-cyan)] mb-3 tracking-[0.2em] uppercase">
            Autonomous Fraud Ring Intelligence
          </p>
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-[var(--text-primary)] mb-4">
            FRAUDHIVE
          </h1>
          <p className="text-base md:text-xl text-[var(--text-secondary)] max-w-xl mx-auto mb-1">
            Detect coordinated financial fraud.
          </p>
          <p className="text-base md:text-xl text-[var(--text-secondary)] max-w-xl mx-auto mb-10">
            Understand the network. Act with confidence.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/login?redirect=/demo">
              <GlassButton variant="primary" size="lg" className="w-full sm:w-auto">
                <Play size={18} /> Run Live Demo
              </GlassButton>
            </Link>
            <Link href="/login">
              <GlassButton variant="secondary" size="lg" className="w-full sm:w-auto">
                Enter Command Center <ArrowRight size={18} />
              </GlassButton>
            </Link>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-16 md:mt-24 w-full max-w-5xl px-2 relative z-10">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.07, duration: 0.4 }}
            >
              <GlassCard className="h-full text-left" hover>
                <f.icon size={22} className="text-[var(--accent-violet)] mb-3" />
                <h3 className="font-semibold text-sm text-[var(--text-primary)] mb-1">{f.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
