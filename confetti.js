const confetti = (() => {
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  const colors = ['#ffd21f', '#ff3357', '#19d38c', '#4fd8ff', '#ffffff', '#ff8a1f'];
  let bits = [];
  let frame = null;
  let last = 0;

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter((b) => b.y < innerHeight + 30);
    for (const b of bits) {
      b.vy += 900 * dt;
      b.vx *= 1 - 0.9 * dt;
      b.vy = Math.min(b.vy, 330);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.spin * dt;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.scale(1, Math.cos(b.a * 1.7));
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }
    frame = bits.length ? requestAnimationFrame(tick) : null;
  }

  return function burst(count = 110) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0;
      bits.push({
        x: left ? 0 : innerWidth,
        y: innerHeight * 0.6,
        vx: (left ? 1 : -1) * (80 + Math.random() * 520),
        vy: -(350 + Math.random() * 550),
        a: Math.random() * 6,
        spin: (Math.random() - 0.5) * 14,
        size: 9 + Math.random() * 9,
        color: colors[i % colors.length],
      });
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
})();
