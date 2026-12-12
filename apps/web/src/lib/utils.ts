import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Ghép className kiểu shadcn: hợp nhất class Tailwind trùng nhau. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
