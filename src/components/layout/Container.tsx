import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared global layout container aligning header, navigation, main content,
 * and footer along identical outer boundaries from 320px to 1920px+:
 * - Small Mobile (320px–374px): 100% width with 12px horizontal padding
 * - Mobile (375px–639px): 100% width with 16px horizontal padding
 * - Tablet Portrait (640px–767px): 100% width with 24px horizontal padding
 * - Tablet Landscape & Laptop (768px–1279px): 94% of viewport width
 * - Desktop (1280px–1535px): min(95%, 1520px)
 * - Large Desktop (>=1536px): min(95%, 1680px)
 */
export function Container({ children, className }: ContainerProps) {
  return <div className={cn("atelier-container", className)}>{children}</div>;
}
