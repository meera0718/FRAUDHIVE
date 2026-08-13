"use client";

import dynamic from "next/dynamic";
import { useTheme } from "./ThemeProvider";

const GridScan = dynamic(
  () => import("./GridScan/GridScan").then((mod) => ({ default: mod.GridScan })),
  { ssr: false, loading: () => null }
);

/**
 * Isolated landing-page ambient background using React Bits GridScan.
 * Webcam/face-api disabled by default — mouse-driven parallax only.
 */
export default function LandingGridScanBackground() {
  const { resolved } = useTheme();
  const isDark = resolved === "dark";

  return (
    <div
      className="absolute inset-0 z-0 overflow-hidden pointer-events-none"
      aria-hidden
    >
      <GridScan
        enableWebcam={false}
        showPreview={false}
        sensitivity={0.55}
        lineThickness={1}
        linesColor={isDark ? "#1e2640" : "#b8c5dc"}
        gridScale={0.1}
        scanColor={isDark ? "#06b6d4" : "#6366f1"}
        scanOpacity={0.38}
        enablePost
        bloomIntensity={0.5}
        chromaticAberration={0.002}
        noiseIntensity={0.012}
        scanDuration={2.5}
        scanDelay={1.5}
        lineJitter={0.08}
        className="h-full w-full"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--background)]/30 via-transparent to-[var(--background)]/80" />
    </div>
  );
}
