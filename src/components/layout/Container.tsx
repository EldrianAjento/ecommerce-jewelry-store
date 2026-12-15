import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared global layout container aligning header, navigation, main content,
 * and footer along identical outer boundaries:
 * - Mobile (<768px): 100% width with comfortable 16px horizontal padding
 * - Tablet & Laptop (768px–1279px): 94% of viewport width
 * - Standard Desktop (1280px–1599px): min(94%, 1440px)
 * - Large Desktop (>=1600px): min(94%, 1500px)
 */
export function Container({ children, className }: ContainerProps) {
  return <div className={cn("atelier-container", className)}>{children}</div>;
}
