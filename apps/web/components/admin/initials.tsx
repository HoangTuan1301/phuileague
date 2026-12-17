"use client";

import { useState } from "react";

/** Ảnh đại diện; không có ảnh (hoặc ảnh lỗi) thì hiện chữ cái đầu với màu cố định theo tên. */
const AV = ["#22314f", "#0b7a3e", "#b42318", "#0b5cad", "#9a4d00", "#7a2e8a", "#4a5c82", "#0e6034"];
export function Initials({ name, size = 34, src }: { name: string; size?: number; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  const letters = name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();
  const color = AV[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV.length];
  if (src && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-extrabold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}>
      {letters}
    </span>
  );
}
