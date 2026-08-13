"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { loginUser } from "../../lib/api";
import { GlassButton, GlassCard } from "../../components/ui/glass";
import ThemeToggle from "../../components/ThemeToggle";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen text-[var(--text-secondary)]">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/command-center";
  const [email, setEmail] = useState("analyst@fraudhive.com");
  const [password, setPassword] = useState("password");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  React.useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/health`)
      .then((res) => setApiOnline(res.ok))
      .catch(() => setApiOnline(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await loginUser(email, password);
      router.push(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center min-h-screen p-4 tech-grid">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <GlassCard className="w-full max-w-md" padding="lg">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center">
            <ShieldAlert className="text-white" size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">FraudHive Access</h1>
            <p className="text-xs text-[var(--text-secondary)]">Financial Security Operations Center</p>
          </div>
        </div>

        {apiOnline === false && (
          <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Backend API is offline. Start it from <code className="font-mono">C:\cyber</code>:{" "}
            <code className="font-mono">python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000</code>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg glass-surface border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg glass-surface border border-[var(--border)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              required
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <GlassButton type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? "Authenticating..." : "Sign In"}
          </GlassButton>
        </form>

        <p className="text-xs text-[var(--text-secondary)] mt-4 text-center">
          Demo credentials (not Gmail): <strong>analyst@fraudhive.com</strong> / <strong>password</strong>
        </p>
        <p className="text-xs text-center mt-2">
          <Link href="/" className="text-[var(--accent-primary)] hover:underline">← Back to landing</Link>
        </p>
      </GlassCard>
    </div>
  );
}
