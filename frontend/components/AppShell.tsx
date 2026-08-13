"use client";

import React, { useState } from "react";
import Sidebar, { MobileMenuButton } from "./Sidebar";
import TopStatusBar from "./TopStatusBar";
import PortalAmbientBackground from "./PortalAmbientBackground";
import { useAuth } from "../lib/hooks/useAuth";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { ready, isAuthenticated } = useAuth(true);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" aria-label="Loading" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="relative flex flex-1 w-full min-h-screen tech-grid">
      <PortalAmbientBackground />
      <div className="relative z-10 flex flex-1 w-full min-h-screen">
      <Sidebar
        onCollapseChange={setCollapsed}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className={`flex flex-col flex-1 min-w-0 transition-all duration-300 ${collapsed ? "md:ml-0" : "md:ml-0"}`}>
        <div className="flex items-center gap-2">
          <div className="md:hidden pl-2 pt-2">
            <MobileMenuButton onClick={() => setMobileOpen(true)} />
          </div>
          <div className="flex-1">
            <TopStatusBar />
          </div>
        </div>
        <main className="flex-1 p-3 md:p-6 overflow-auto">{children}</main>
      </div>
      </div>
    </div>
  );
}
