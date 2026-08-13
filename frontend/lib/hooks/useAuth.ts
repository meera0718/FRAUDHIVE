"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { getLoggedInUser } from "../api";

export function useAuth(requireAuth = true) {
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const loggedIn = getLoggedInUser();
    setUser(loggedIn);
    setReady(true);
    if (requireAuth && !loggedIn && pathname !== "/login") {
      router.replace("/login");
    }
  }, [requireAuth, router, pathname]);

  return { user, ready, isAuthenticated: !!user };
}
