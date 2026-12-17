import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const BRAND = { name: "PhuiLeague", display: "Phủi League", tagline: "Nền tảng bóng đá phong trào miền Bắc" };

