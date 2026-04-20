"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import Link from "next/link";
import Image from "next/image";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/live", label: "Live Feed" },
  { href: "/violations", label: "Violations" },
  { href: "/analytics", label: "Analytics" },
];

const FEATURES = [
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
    title: "Dual Live Video Feeds",
    description: "Two simultaneous MJPEG streams — aerial density analysis and street-level violation detection running in real-time.",
  },
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
      </svg>
    ),
    title: "YOLOv8 AI Detection",
    description: "State-of-the-art object detection classifies cars, bikes, buses, and trucks with high accuracy at every intersection.",
  },
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
      </svg>
    ),
    title: "Auto Violation & Challan",
    description: "Red-light running, wrong-lane, and overspeeding violations trigger automatic challan generation with number plate evidence.",
  },
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
    title: "Dynamic Signal Timing",
    description: "Green light durations adapt automatically based on real-time traffic density — reducing congestion in seconds.",
  },
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    title: "Real-Time Analytics",
    description: "Live charts and trend analysis with vehicle distribution, density patterns, and violation statistics across junctions.",
  },
  {
    icon: (
      <svg className="w-7 h-7 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    title: "WebSocket Live Updates",
    description: "Instant push notifications via Socket.IO — violations, challans, and traffic data stream to your dashboard in real time.",
  },
];

const STATS = [
  { value: "4", label: "Vehicle Types Detected" },
  { value: "24/7", label: "Continuous Monitoring" },
  { value: "<2s", label: "Detection Latency" },
  { value: "Real-time", label: "Signal Optimization" },
];

export default function Home() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated()) {
      router.push("/dashboard");
    }
  }, [router]);

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Floating Glowing Streaks matching crypto theme */}
      <div className="bg-glow bg-glow-1" />
      <div className="bg-glow bg-glow-2" />
      <div className="bg-streak bg-streak-1" />
      <div className="bg-streak bg-streak-2" />

      {/* ── NAVBAR ──────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-navy-950/70 border-b border-steel-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-steel-500 to-steel-600 flex items-center justify-center shadow-[0_0_15px_rgba(14,165,233,0.4)]">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <span className="text-lg font-bold text-white tracking-tight">SmartTraffic</span>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-4 py-2 text-sm text-steel-400 hover:text-white rounded-lg transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* CTA */}
            <div className="hidden md:flex items-center gap-3">
              <Link href="/login" className="btn-ghost text-sm">Sign In</Link>
              <Link href="/login" className="btn-primary text-sm !py-2.5 !px-5">Get Started</Link>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              className="md:hidden text-steel-400 hover:text-white p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-steel-500/20 bg-navy-950/95 backdrop-blur-xl animate-fadeInUp">
            <div className="px-4 py-4 space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-4 py-3 text-sm text-steel-400 hover:text-white hover:bg-steel-500/20 rounded-xl transition-colors"
                >
                  {link.label}
                </Link>
              ))}
              <div className="pt-3 border-t border-steel-500/20 flex flex-col gap-2">
                <Link href="/login" className="btn-ghost text-center text-sm">Sign In</Link>
                <Link href="/login" className="btn-primary text-center text-sm">Get Started</Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* ── HERO SECTION ───────────────────────── */}
      <section className="relative pt-32 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto animate-fadeInUp">
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold bg-steel-700/80 text-white border border-white/10 mb-8 shadow-lg">
            <span className="pulse-dot bg-steel-500" />
            AI-Powered Traffic Intelligence
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold leading-tight tracking-tight mb-6">
            <span className="text-gradient-hero">Smart Traffic</span>
            <br />
            <span className="text-white">Enforcement & Management</span>
          </h1>

          <p className="text-lg sm:text-xl text-steel-400 max-w-2xl mx-auto mb-10 leading-relaxed text-balance">
            AI-powered platform using YOLOv8 and computer vision to detect vehicles,
            classify traffic density, enforce violations, and optimize signal timings in real time.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="btn-primary text-base !py-3.5 !px-8 w-full sm:w-auto text-center"
            >
              Launch Dashboard →
            </Link>
            <a
              href="#features"
              className="btn-ghost text-base !py-3.5 !px-8 w-full sm:w-auto text-center"
            >
              Watch Overview
            </a>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
          {STATS.map((stat) => (
            <div
              key={stat.label}
              className="glass-card-light text-center py-5 px-4 rounded-xl"
            >
              <p className="text-2xl sm:text-3xl font-bold text-gradient">{stat.value}</p>
              <p className="text-xs text-steel-400 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── AI PREVIEW SECTION ─────────────────── */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          
          <div className="animate-fadeInUp" style={{ animationDelay: "0.1s" }}>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Meet Your AI Traffic Officer
            </h2>
            <p className="text-steel-300 text-lg leading-relaxed mb-8">
              Our AI-powered system works 24/7, monitoring intersections with computer
              vision to detect vehicles, identify violations, and optimize signal
              timings automatically. No manual intervention needed.
            </p>

            <div className="bg-navy-900/60 border border-steel-500/20 rounded-xl p-4 flex items-center gap-4 mb-6 relative overflow-hidden backdrop-blur-md">
               <div className="w-12 h-12 rounded-lg bg-[#14234b] flex items-center justify-center border border-steel-500/30 shadow-[0_0_15px_rgba(14,165,233,0.3)]">
                 <svg className="w-6 h-6 text-steel-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                 </svg>
               </div>
               <div>
                 <p className="text-white font-semibold flex items-center gap-2">
                   Live Detection <span className="flex h-2 w-2 relative"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-steel-500 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-steel-500"></span></span>
                 </p>
                 <p className="text-steel-400 text-sm mt-0.5">Cars · Bikes · Buses · Trucks</p>
               </div>
            </div>
          </div>

          <div className="glass-card p-6 animate-fadeInUp flex justify-center relative overflow-hidden h-[450px]" style={{ animationDelay: "0.2s" }}>
            <div className="absolute top-8 right-8 badge-feature z-20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              AI Online
            </div>

            {/* A subtle inset container combining the white from earlier inside the crypto glass card */}
            <div className="w-full relative h-full rounded-2xl bg-[#eff6ff] overflow-hidden flex items-center justify-center shadow-[inset_0_0_20px_rgba(0,0,0,0.1)] z-10 border border-t-white/50 border-white/20">
              <Image
                src="/robot.png"
                alt="Cute Traffic Officer Robot"
                fill
                className="object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.4)] animate-float"
              />
            </div>
          </div>
          
        </div>
      </section>

      {/* ── FEATURES SECTION ───────────────────── */}
      <section id="features" className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-steel-500 font-bold text-sm tracking-widest uppercase mb-3 drop-shadow-[0_0_5px_rgba(14,165,233,0.5)]">
            Platform Capabilities
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white">
            Everything You Need
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="glass-card p-8 flex flex-col items-start"
            >
              <div className="w-14 h-14 rounded-[14px] bg-[#14234b] border border-steel-500/30 flex items-center justify-center text-steel-500 mb-6 shadow-[0_0_20px_rgba(14,165,233,0.2)] z-10">
                {feature.icon}
              </div>
              <div className="badge-feature mb-4 z-10 px-3 py-1">Feature</div>
              <h3 className="text-white font-bold text-xl mb-3 mt-1 z-10">{feature.title}</h3>
              <p className="text-steel-300 text-sm leading-relaxed z-10">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA SECTION ────────────────────────── */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="glass-card text-center py-16 px-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-steel-500/20 rounded-full filter blur-[100px] opacity-70" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#7c3aed]/20 rounded-full filter blur-[100px] opacity-70" />
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4 relative z-10">
            Ready to optimize your traffic?
          </h2>
          <p className="text-steel-300 max-w-xl mx-auto mb-8 text-balance relative z-10">
            Deploy AI-powered traffic management across your city&apos;s intersections.
            Get started in minutes with our platform.
          </p>
          <Link href="/login" className="btn-primary text-base !py-3.5 !px-8 inline-block relative z-10">
            Get Started Now →
          </Link>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────── */}
      <footer className="relative py-8 px-4 sm:px-6 lg:px-8 bg-[#020617] border-t border-steel-500/20 shadow-[0_-10px_30px_rgba(14,165,233,0.05)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-steel-500 to-steel-600 flex items-center justify-center shadow-[0_0_10px_rgba(14,165,233,0.3)]">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="text-sm text-steel-400">© 2025 SmartTraffic. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs text-steel-500 hover:text-white transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
