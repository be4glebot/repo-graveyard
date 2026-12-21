/**
 * Slot for the revive action. Empty unless the verdict is `revive` and the
 * caller supplied the facts and announcer.
 */
import type { ReviveFacts } from "@/lib/revive-brief";
import type { SeanceResult } from "@/lib/seance-schema";
import { ReviveButton } from "./ReviveButton";

export interface ReviveSlotProps {
  result?: SeanceResult;
  facts?: ReviveFacts;
  onAnnounce?: (message: string) => void;
  onOpenChange?: (open: boolean) => void;
}

export function ReviveSlot({ result, facts, onAnnounce, onOpenChange }: ReviveSlotProps = {}) {
  if (result?.verdict === "revive" && facts && onAnnounce) {
    return (
      <div data-slot="revive" className="contents">
        <ReviveButton result={result} facts={facts} onAnnounce={onAnnounce} onOpenChange={onOpenChange} />
      </div>
    );
  }
  return null;
}
