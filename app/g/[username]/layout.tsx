import type { ReactNode } from "react";

import SceneThemeScope from "@/components/scene/SceneThemeScope";

export default function GraveyardLayout({ children }: { children: ReactNode }) {
  return <SceneThemeScope>{children}</SceneThemeScope>;
}
