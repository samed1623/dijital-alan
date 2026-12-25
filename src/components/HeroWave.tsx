import { useEffect, useRef } from 'react';

interface HeroWaveProps {
  theme: 'dark' | 'light';
}

export function HeroWave({ theme }: HeroWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 320;
    let h = 220;
    let phase = 0;
    let rafId = 0;
    const pointer = { x: 0.5, y: 0.5, energy: 0 };
    let ripples: { x: number; y: number; r: number; alpha: number }[] = [];

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(120, rect.width);
      h = Math.max(120, rect.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onMove = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      pointer.x = (e.clientX - rect.left) / w;
      pointer.y = (e.clientY - rect.top) / h;
      pointer.energy = Math.min(1.4, pointer.energy + 0.35);
    };

    const onDown = (e: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      pointer.x = rx / w;
      pointer.y = ry / h;
      pointer.energy = Math.min(1.5, pointer.energy + 0.8);
      ripples.push({ x: rx, y: ry, r: 6, alpha: 0.36 });
    };

    parent.addEventListener('pointermove', onMove);
    parent.addEventListener('pointerdown', onDown);

    const accent = theme === 'dark' ? '#3FB950' : '#1F883D';
    const link = theme === 'dark' ? '#58A6FF' : '#0969DA';
    const star = theme === 'dark' ? '#E3B341' : '#BF8700';

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      phase += 0.015 + pointer.energy * 0.012;
      pointer.energy *= 0.955;

      const ribbons = [
        { yFrac: 0.72, amp: 14, freq: 0.009, mul: 1.0, alpha: 0.16, lw: 1.7, color: accent },
        { yFrac: 0.82, amp: 18, freq: 0.0065, mul: -0.75, alpha: 0.12, lw: 1.3, color: link },
        { yFrac: 0.62, amp: 10, freq: 0.012, mul: 1.35, alpha: 0.09, lw: 1.1, color: star }
      ];

      for (const rib of ribbons) {
        ctx.beginPath();
        const baseY = h * rib.yFrac;
        for (let x = 0; x <= w; x += 8) {
          const nx = x / w;
          const d = Math.abs(nx - pointer.x);
          const pull = Math.exp(-d * d * 11) * pointer.energy * 22 * (pointer.y - 0.5);
          const y =
            baseY +
            Math.sin(x * rib.freq + phase * rib.mul) * (rib.amp + pointer.energy * 7) +
            Math.cos(x * rib.freq * 0.5 - phase * 0.6) * (rib.amp * 0.35) +
            pull;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rib.color;
        ctx.globalAlpha = rib.alpha;
        ctx.lineWidth = rib.lw;
        ctx.stroke();
      }

      ripples = ripples.filter((r) => r.alpha > 0.015);
      for (const rp of ripples) {
        rp.r += 2.6;
        rp.alpha *= 0.935;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = rp.alpha;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      parent.removeEventListener('pointermove', onMove);
      parent.removeEventListener('pointerdown', onDown);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
