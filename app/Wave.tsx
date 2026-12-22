import { useEffect, useRef } from "react";
export default function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 1100, 450);
    let seed = 429;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) {
      const grad = g.createLinearGradient(0, 0, 1050, 0);
      [
        "#235dff",
        "#2873ff",
        "#1447ff",
        "#148cff",
        "#13e4ee",
        "#227aff",
        "#1437af",
      ].forEach((c, i) => grad.addColorStop(i / 6, c));
      g.strokeStyle = grad;
      g.fillStyle = grad;
      for (let j = 0; j < 104; j++) {
        let t = j / 103;
        g.beginPath();
        for (let x = 0; x <= 1100; x += 2) {
          let y =
            220 +
            Math.sin(x * 0.009 - 2.3 + t * 1.7 + k * 1.2) *
              (70 + 37 * Math.cos(x * 0.008 + t * 3)) +
            (t - 0.5) * (115 * Math.cos(x * 0.012 + k) + 60) +
            k * 25;
          g.lineTo(x, y);
          if (random() < 0.044) {
            g.globalAlpha = random() * 0.86;
            let r = random() * 1.9;
            g.fillRect(x, y + (random() - 0.5) * random() * 185, r, r);
          }
        }
        g.globalAlpha = k ? 0.115 : 0.27;
        g.lineWidth = j % 14 ? 0.72 : 1.6;
        g.stroke();
      }
    }
  }, []);
  return <canvas ref={ref} width="2200" height="900" aria-hidden />;
}
