// Small original canvas character. Coordinates are in a 100 × 132 sprite.
// The center of the shadow is the foot point used for collision detection.
export function drawIntern(canvas: HTMLCanvasElement, dx: number, dy: number, phase: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 100, 132);
  const side = Math.abs(dx) > 0.2;
  const back = dy < -0.2;
  const foot = Math.sin(phase);
  const tilt = side ? 9 : 0;
  const dark = '#243342';
  function oval(x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, angle = 0) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  function line(points: number[], color: string, width: number) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  function shading(x: number, y: number, r: number, a: string, b: string) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  oval(50, 120, 29, 7, shading(50, 120, 30, '#66462477', '#60381400'));
  oval(50, 120, 23, 4, '#58371235');
  if (dx < 0) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  const hair = shading(38, 26, 49, '#735141', '#2d242c');
  for (const s of [-1, 1]) {
    const x = 50 + s * (side ? 4 : 10),
      y = 116 - Math.max(0, foot * s) * 9;
    const tip = x + (side ? foot * 13 * s : 0);
    line([x, 89, x, 101, tip, y - 2], dark, 13);
    oval(tip + (side ? 3 : 0), y, 10, 5.8, '#416b73');
    oval(tip + (side ? 3 : 0), y - 2, 9.5, 5, '#f6f9fc');
  }
  ctx.translate(0, -Math.abs(foot) * 3);
  const arm = (s: number) => {
    const x = 50 + 18 * s,
      hand = x + 4 * s - (side ? foot * 14 * s : 0);
    const y = 90 + (side ? 0 : foot * 6 * s);
    line([x, 71, hand, y], '#9eb9c4', 14);
    line([x, 71, hand, y], '#f5faff', 11);
    oval(hand, y + 4, 6, 6, '#f4b180');
  };
  arm(1);
  ctx.fillStyle = shading(44, 74, 32, 'white', '#c8dce5');
  ctx.beginPath();
  ctx.roundRect(30, 60, 40, 39, [16, 16, 6, 6]);
  ctx.fill();
  if (!back) {
    line([41 + tilt, 69, 50 + tilt, 82, 59 + tilt, 69], '#007e75', 4);
    ctx.fillStyle = '#25a495';
    ctx.fillRect(44 + tilt, 81, 13, 10);
    line([47 + tilt, 86, 53 + tilt, 86], 'white', 2);
  } else {
    ctx.fillStyle = '#16786e';
    ctx.beginPath();
    ctx.roundRect(35, 64, 28, 28, 8);
    ctx.fill();
    line([40, 81, 57, 81], '#75dbc6', 3);
  }
  arm(-1);
  ctx.translate(0, Math.cos(phase * 2) * 0.7);
  oval(49, 41, 33, 32, hair);
  if (!back) {
    oval(20 + tilt, 52, 7, 8, '#f1b88f');
    oval(79, 51, 6, 7, '#f1b88f');
    oval(50 + tilt * 0.6, 48, 28, 24, shading(51, 47, 28, '#ffe4bf', '#f1b281'));
    for (const s of [-1, 1]) {
      const x = 50 + tilt + s * (side ? 10 : 12);
      oval(x, 50, 3.9, 5.7, '#31262a');
      oval(x - 0.7, 48, 1.3, 1.5, '#fff');
      oval(x + s * 3, 57, 5, 2.5, '#f99d8f88');
    }
    line([46 + tilt, 60, 50 + tilt, 62, 54 + tilt, 60], '#995343', 2.2);
    oval(35 + tilt, 27, 22, 10, hair, -0.53);
    oval(68 + tilt * 0.3, 29, 14, 9, hair, 0.6);
  }
  oval(44, 15, 13, 10, hair);
  line([28, 16, 34, 21, 47, 22], '#27b5a6', 4);
  oval(side ? 26 : 25, 34, 5, 3, '#ffaa40', -0.9);
  oval(side ? 26 : 25, 34, 1.5, 4.5, '#ffe28d', -0.9);
  // A small amber marker keeps the playable intern distinct from portraits.
  line([45, 2, 50, 6, 55, 2], '#bc6717', 4);
}
