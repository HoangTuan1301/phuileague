/**
 * Hình minh họa sân bóng nhìn từ trên xuống, vẽ bằng SVG — nhẹ, sắc nét,
 * không bao giờ lỗi ảnh. Có thể thay bằng ảnh thật qua field.imageUrl.
 */
import { cn } from "@/lib/utils";

const PALETTE: Record<string, [string, string]> = {
  emerald: ["#0f8a57", "#0c7a4c"],
  teal: ["#0f8a7a", "#0c786b"],
  lime: ["#4d9a1f", "#43881a"],
  green: ["#2f8a3a", "#287a32"],
  cyan: ["#0e7f8f", "#0b6f7d"],
};

export function PitchArt({ color = "emerald", className, players = 0 }: { color?: string; className?: string; players?: number }) {
  const [a, b] = PALETTE[color] ?? PALETTE.emerald;
  const stripes = Array.from({ length: 10 }, (_, i) => i);
  const line = { stroke: "rgba(255,255,255,0.85)", strokeWidth: 2, fill: "none" };
  return (
    <svg viewBox="0 0 400 240" className={cn("h-full w-full", className)} preserveAspectRatio="xMidYMid slice" aria-hidden>
      {stripes.map((i) => (
        <rect key={i} x={i * 40} y={0} width={40} height={240} fill={i % 2 ? a : b} />
      ))}
      <rect x={20} y={16} width={360} height={208} rx={2} {...line} />
      <line x1={200} y1={16} x2={200} y2={224} {...line} />
      <circle cx={200} cy={120} r={34} {...line} />
      <circle cx={200} cy={120} r={3} fill="white" />
      <rect x={20} y={70} width={50} height={100} {...line} />
      <rect x={330} y={70} width={50} height={100} {...line} />
      <rect x={20} y={98} width={18} height={44} {...line} />
      <rect x={362} y={98} width={18} height={44} {...line} />
      <path d="M70 98 A 26 26 0 0 1 70 142" {...line} />
      <path d="M330 98 A 26 26 0 0 0 330 142" {...line} />
      {players > 0 &&
        [[120, 80], [150, 160], [250, 110], [290, 70], [270, 175]].slice(0, players).map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={5} fill={i % 2 ? "#d4f54c" : "white"} stroke="rgba(0,0,0,0.25)" />
        ))}
      <defs>
        <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
          <stop offset="60%" stopColor="black" stopOpacity="0" />
          <stop offset="100%" stopColor="black" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect width={400} height={240} fill="url(#vignette)" />
    </svg>
  );
}
