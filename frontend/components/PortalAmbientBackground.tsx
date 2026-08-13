"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";

const Dither = dynamic(() => import("./Dither/Dither"), { ssr: false, loading: () => null });
const FaultyTerminal = dynamic(() => import("./FaultyTerminal/FaultyTerminal"), {
  ssr: false,
  loading: () => null,
});
const Hyperspeed = dynamic(() => import("./Hyperspeed/Hyperspeed"), {
  ssr: false,
  loading: () => null,
});

type PortalEffect = "dither" | "terminal" | "hyperspeed";

function effectForPath(pathname: string): PortalEffect {
  if (pathname.startsWith("/command-center")) return "hyperspeed";
  if (pathname.startsWith("/fraud-graph")) return "dither";
  if (pathname.startsWith("/ai-control-room")) return "terminal";
  if (pathname.startsWith("/intelligence")) return "dither";
  if (/^\/investigations\/[^/]+$/.test(pathname)) return "hyperspeed";
  if (pathname.startsWith("/investigations")) return "terminal";
  if (pathname.startsWith("/demo")) return "dither";
  return "dither";
}

const HYPERSPEED_BASE = {
  distortion: "turbulentDistortion" as const,
  length: 400,
  roadWidth: 10,
  islandWidth: 2,
  lanesPerRoad: 3,
  fov: 90,
  fovSpeedUp: 150,
  speedUp: 2,
  carLightsFade: 0.4,
  totalSideLightSticks: 16,
  lightPairsPerRoadWay: 30,
};

/**
 * Route-aware ambient backgrounds for portal pages only.
 * Landing page (/) uses GridScan separately — not rendered here.
 */
export default function PortalAmbientBackground() {
  const pathname = usePathname();
  const { resolved } = useTheme();
  const isDark = resolved === "dark";
  const effect = effectForPath(pathname ?? "");

  const hyperspeedOptions = useMemo(
    () => ({
      ...HYPERSPEED_BASE,
      onSpeedUp: () => {},
      onSlowDown: () => {},
      colors: {
        roadColor: 0x080808,
        islandColor: 0x0a0a0a,
        background: 0x000000,
        shoulderLines: 0xffffff,
        brokenLines: 0xffffff,
        leftCars: isDark ? [0x06b6d4, 0x6366f1, 0x8b5cf6] : [0x6366f1, 0x818cf8, 0xa5b4fc],
        rightCars: isDark ? [0x03b3c3, 0x0e5ea5, 0x324555] : [0x0891b2, 0x0e7490, 0x155e75],
        sticks: isDark ? 0x06b6d4 : 0x6366f1,
      },
    }),
    [isDark]
  );

  const ditherColor: [number, number, number] = isDark
    ? [0.02, 0.08, 0.14]
    : [0.55, 0.62, 0.78];

  const terminalTint = isDark ? "#06b6d4" : "#6366f1";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-[0.22] dark:opacity-[0.28]"
      aria-hidden
    >
      {effect === "hyperspeed" && <Hyperspeed effectOptions={hyperspeedOptions} />}
      {effect === "dither" && (
        <Dither
          waveColor={ditherColor}
          disableAnimation={false}
          enableMouseInteraction={false}
          mouseRadius={0.3}
          colorNum={4}
          waveAmplitude={0.3}
          waveFrequency={3}
          waveSpeed={0.05}
          className="h-full w-full"
        />
      )}
      {effect === "terminal" && (
        <FaultyTerminal
          scale={1.5}
          gridMul={[2, 1]}
          digitSize={1.2}
          timeScale={0.4}
          scanlineIntensity={0.35}
          glitchAmount={0.6}
          flickerAmount={0.5}
          noiseAmp={0.4}
          brightness={0.85}
          tint={terminalTint}
          mouseReact={false}
          pageLoadAnimation={false}
          curvature={0.1}
          className="h-full w-full"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--background)]/40 via-[var(--background)]/20 to-[var(--background)]/70" />
    </div>
  );
}
