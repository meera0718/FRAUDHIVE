"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldAlert, Layers, Network, Cpu, LineChart, Terminal,
  ChevronLeft, ChevronRight, User, Database, CpuIcon, LogOut, X, Menu,
} from "lucide-react";
import { getLoggedInUser, logoutUser, API_BASE_URL } from "../lib/api";

interface SidebarProps {
  onCollapseChange?: (collapsed: boolean) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({ onCollapseChange, mobileOpen, onMobileClose }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [dbHealthy, setDbHealthy] = useState(true);
  const [aiProvider, setAiProvider] = useState("Local Heuristic");
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);

  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setUser(getLoggedInUser());
    fetch(`${API_BASE_URL}/api/health`)
      .then((res) => res.json())
      .then((data) => {
        setDbHealthy(true);
        setAiProvider(data.database === "sqlite" ? "Local Fallback" : "Gemini Active");
      })
      .catch(() => {
        setDbHealthy(false);
        setAiProvider("Offline");
      });
  }, [pathname]);

  const navItems = [
    { name: "Command Center", href: "/command-center", icon: ShieldAlert },
    { name: "Investigations", href: "/investigations", icon: Layers },
    { name: "Fraud Graph", href: "/fraud-graph", icon: Network },
    { name: "AI Control Room", href: "/ai-control-room", icon: Cpu },
    { name: "Intelligence", href: "/intelligence", icon: LineChart },
    { name: "Live Demo", href: "/demo", icon: Terminal },
  ];

  const toggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    onCollapseChange?.(next);
  };

  const handleNav = () => onMobileClose?.();

  const sidebarContent = (
    <>
      <div>
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <Link href="/command-center" className="flex items-center gap-3" onClick={handleNav}>
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center font-bold text-lg text-white">FH</div>
            {!isCollapsed && (
              <span className="font-semibold text-lg tracking-wider text-[var(--text-primary)] uppercase">FraudHive</span>
            )}
          </Link>
          <div className="flex items-center gap-1">
            {onMobileClose && (
              <button type="button" onClick={onMobileClose} className="md:hidden p-1.5 rounded-lg hover:bg-[var(--surface-hover)]" aria-label="Close menu">
                <X size={18} />
              </button>
            )}
            <button type="button" onClick={toggleCollapse} className="hidden md:block p-1 rounded bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--text-secondary)]" aria-label="Toggle sidebar">
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </div>

        <nav className="p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleNav}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 border ${
                  isActive
                    ? "bg-[var(--accent-primary)]/10 border-[var(--accent-primary)]/40 text-[var(--accent-primary)] font-medium"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <Icon size={18} />
                {!isCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[var(--border)] space-y-3">
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] flex items-center gap-1"><Database size={11} /> DB</span>
            <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${dbHealthy ? "text-emerald-500 bg-emerald-500/10" : "text-rose-500 bg-rose-500/10"}`}>
              {dbHealthy ? "OK" : "ERR"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] flex items-center gap-1"><CpuIcon size={11} /> AI</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded text-[var(--accent-violet)] bg-[var(--accent-violet)]/10">{aiProvider}</span>
          </div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center">
              <User size={14} className="text-[var(--text-secondary)]" />
            </div>
            {!isCollapsed && (
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">{user?.name || "Analyst"}</p>
                <p className="text-[10px] text-[var(--text-secondary)] truncate max-w-[120px]">{user?.email || ""}</p>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <button type="button" onClick={() => { logoutUser(); router.push("/"); }} className="text-[var(--text-secondary)] hover:text-rose-500 p-1.5" aria-label="Logout">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={onMobileClose} aria-hidden />
      )}
      <aside
        className={`glass-panel border-r border-[var(--border)] flex flex-col justify-between transition-all duration-300 z-50
          fixed md:sticky top-0 h-screen
          ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
          ${isCollapsed ? "w-20" : "w-64"}
        `}
      >
        {sidebarContent}
      </aside>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="md:hidden p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
      aria-label="Open navigation menu"
    >
      <Menu size={18} />
    </button>
  );
}
