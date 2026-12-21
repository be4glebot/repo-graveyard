"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/scene/ThemeProvider";

/**
 * Scene routes (/g/[username], /estate) open at night (`?lights=on` opens
 * them in daylight). The toggle state lives in memory only. The scene's loading shell sits inside
 * the same scope, so there is no night flash before the scene paints.
 */
export default function SceneThemeScope({ children }: { children: ReactNode }) {
  return <ThemeProvider initialTheme="night">{children}</ThemeProvider>;
}
