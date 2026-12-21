"use client";

import { usePathname } from "next/navigation";
import LoadingCard from "@/components/scene/LoadingCard";
import { loadingLabel, usernameFromPath } from "@/lib/edge-states";

/** Loading card that resolves the username from the current pathname. */
export default function GraveyardLoadingLabel() {
  const pathname = usePathname() ?? "";
  return (
    <LoadingCard label={loadingLabel(usernameFromPath(pathname))} />
  );
}
