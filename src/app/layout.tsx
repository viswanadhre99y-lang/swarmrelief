import type { Metadata } from "next";
import { Orbitron, Rajdhani, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-orbitron",
  display: "swap",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-rajdhani",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SwarmRelief — Autonomous Disaster Relief Command Center",
  description:
    "JARVIS-style 3D disaster relief command center where a 6-agent AI swarm senses floods, triages demand, matches supplies, routes vehicles, and self-heals in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${orbitron.variable} ${rajdhani.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#02060d] text-[#c8f7ff] font-sans selection:bg-[#00e5ff]/25 selection:text-[#c8f7ff] overflow-x-hidden">
        <div className="hud-hex-grid pointer-events-none fixed inset-0 z-0" aria-hidden="true" />
        <div className="hud-scanlines pointer-events-none fixed inset-0 z-50" aria-hidden="true" />
        <div className="relative z-10 min-h-screen flex flex-col">{children}</div>
      </body>
    </html>
  );
}
