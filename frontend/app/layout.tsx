import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "../components/ThemeProvider";
import { themeInitScript } from "../lib/theme-script";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FRAUDHIVE | Agentic Fraud Ring Detection Engine",
  description: "Autonomous agentic AI team that discovers the networks behind coordinated fraud.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full scroll-smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-full flex antialiased font-sans`}
      >
        <ThemeProvider>
          <div className="flex flex-1 w-full min-h-screen relative overflow-hidden">
            <div className="absolute inset-0 pointer-events-none z-0">
              <div className="absolute top-0 left-0 w-[500px] h-[500px] aurora-glow-1 rounded-full blur-[120px]" />
              <div className="absolute bottom-0 right-0 w-[600px] h-[600px] aurora-glow-2 rounded-full blur-[140px]" />
            </div>
            <div className="flex flex-1 w-full z-10 relative">{children}</div>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
