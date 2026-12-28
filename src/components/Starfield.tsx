'use client';

import { useEffect, useRef } from 'react';

const LINK_DISTANCE = 130;

/** Fondo de constelaciones. Queda quieto si el usuario pide menos movimiento. */
export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let w = 0;
    let h = 0;
    let frame = 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();

    const stars = Array.from({ length: Math.min(180, Math.floor((w * h) / 9000)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      vx: (Math.random() - 0.5) * 0.15,
      vy: (Math.random() - 0.5) * 0.15,
      alpha: Math.random() * 0.6 + 0.2,
      pulse: Math.random() * Math.PI * 2,
    }));

    const dot = (x: number, y: number, radius: number, color: string) => {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const light = document.documentElement.getAttribute('data-theme') === 'light';
      const line = light ? '232, 154, 32' : '255, 160, 30';
      const point = light ? '232, 154, 32' : '255, 230, 180';

      stars.forEach((a, i) => {
        for (const b of stars.slice(i + 1)) {
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance >= LINK_DISTANCE) continue;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${line}, ${(light ? 0.35 : 0.12) * (1 - distance / LINK_DISTANCE)})`;
          ctx.lineWidth = light ? 0.9 : 0.6;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      });

      for (const s of stars) {
        s.x = (s.x + s.vx + w) % w;
        s.y = (s.y + s.vy + h) % h;
        s.pulse += 0.02;
        const alpha = Math.min(1, s.alpha * (0.7 + 0.3 * Math.sin(s.pulse)) * (light ? 1.1 : 1));
        dot(s.x, s.y, s.r * (light ? 1.3 : 1), `rgba(${point}, ${alpha})`);
        if (s.r > 0.8) dot(s.x, s.y, s.r * 4, `rgba(${line}, ${alpha * (light ? 0.22 : 0.15)})`);
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const onResize = () => {
      resize();
      if (still) draw();
    };
    window.addEventListener('resize', onResize);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas id="starfield" ref={ref} aria-hidden="true" />;
}
