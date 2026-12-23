"use client";

import { useEffect, useRef } from "react";
import { prefersCalm } from "./_lib/site.ts";

// The hero's animated background: a twisting ribbon of thin wave lines plus a
// drifting network of nodes that link up when they come close. Drawn on one
// canvas, it pauses when the hero is off screen or the tab is hidden, caps
// the pixel ratio at 2, and draws a single still frame for reduced motion.

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  bright: boolean;
}

const WAVE_LINES = 42;
const LINK_DIST = 150;

interface Palette {
  from: string;
  to: string;
  waveAlpha: number;
  node: string;
  nodeBright: string;
  link: string;
}

function palette(): Palette {
  const light = document.documentElement.dataset.theme === "light";
  return light
    ? {
        from: "2,112,174",
        to: "124,58,237",
        waveAlpha: 0.26,
        node: "rgba(2,112,174,.55)",
        nodeBright: "rgba(124,58,237,.7)",
        link: "2,112,174",
      }
    : {
        from: "56,189,248",
        to: "139,92,246",
        waveAlpha: 0.4,
        node: "rgba(103,190,230,.75)",
        nodeBright: "rgba(226,242,255,.95)",
        link: "125,190,235",
      };
}

export default function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const calm = prefersCalm();
    let w = 0;
    let h = 0;
    let field = 0; // the band (from the top) the animation lives in
    let nodes: Node[] = [];
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let time = 0;

    function seed() {
      const count = Math.round(Math.min(90, Math.max(28, (w * field) / 16000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * field,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: 1.4 + Math.random() * 2.6,
        bright: Math.random() < 0.18,
      }));
    }

    function resize() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      field = Math.min(h, 980);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    }

    function drawWave(p: Palette) {
      if (!ctx) return;
      const mid = field * 0.5;
      const amp = Math.min(120, field * 0.13);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, `rgba(${p.from},1)`);
      grad.addColorStop(1, `rgba(${p.to},1)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      const step = Math.max(6, w / 220);
      for (let i = 0; i < WAVE_LINES; i++) {
        const t = i / (WAVE_LINES - 1);
        // Lines share one shape and drift apart in phase, which makes the twist.
        ctx.globalAlpha = p.waveAlpha * (0.35 + 0.65 * Math.sin(Math.PI * t));
        ctx.beginPath();
        for (let x = -step; x <= w + step; x += step) {
          const u = x / w;
          const y =
            mid +
            amp * Math.sin(u * 6.2 + time * 0.35 + t * 2.4) * (0.55 + 0.45 * Math.cos(u * 3.1 - time * 0.2)) +
            amp * 0.45 * Math.sin(u * 11 - time * 0.5 + t * 1.3) +
            (t - 0.5) * amp * 1.3 * Math.sin(u * 4.2 + time * 0.25 + 0.8);
          if (x === -step) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawNetwork(p: Palette, dt: number) {
      if (!ctx) return;
      for (const n of nodes) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < -20) n.x = w + 20;
        if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = field + 20;
        if (n.y > field + 20) n.y = -20;
      }
      ctx.lineWidth = 0.7;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > LINK_DIST * LINK_DIST) continue;
          const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.35;
          ctx.strokeStyle = `rgba(${p.link},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      for (const n of nodes) {
        ctx.fillStyle = n.bright ? p.nodeBright : p.node;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame(now: number) {
      if (!ctx) return;
      const dt = Math.min(48, now - last) / 16.7; // ~1 at 60fps, capped after a stall
      last = now;
      time += dt * 0.016;
      ctx.clearRect(0, 0, w, h);
      const p = palette();
      drawWave(p);
      drawNetwork(p, dt);
      if (!calm && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }

    function start() {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    resize();
    start();

    const ro = new ResizeObserver(() => {
      resize();
      if (calm) start();
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible && !calm) start();
    });
    io.observe(canvas);

    const onVisibility = () => {
      if (!document.hidden && !calm) start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Redraw the still frame (or keep animating) in the new colours on theme change.
    const mo = new MutationObserver(() => start());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}
