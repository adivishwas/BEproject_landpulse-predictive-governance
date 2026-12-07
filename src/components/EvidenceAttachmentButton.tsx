import { useState } from "react";
import { ExternalLink, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

interface EvidenceAttachmentButtonProps {
  evidenceKey: string | null | undefined;
  label?: string;
  size?: "sm" | "default";
}

function formatAttachmentLabel(key: string): string {
  const segment = key.split("/").pop() ?? key;
  // Strip UUID prefix added by backend storage key builder if present
  const match = segment.match(/^[0-9a-f]{10}-(.+)$/i);
  return match?.[1] ?? segment;
}

export function EvidenceAttachmentButton({
  evidenceKey,
  label,
  size = "sm",
}: EvidenceAttachmentButtonProps) {
  const [opening, setOpening] = useState(false);

  if (!evidenceKey) return null;

  const displayName = label ?? formatAttachmentLabel(evidenceKey);

  const handleOpen = async () => {
    if (/^https?:\/\//i.test(evidenceKey)) {
      window.open(evidenceKey, "_blank", "noopener,noreferrer");
      return;
    }

    setOpening(true);
    try {
      const res = await api.getPresignedDownloadUrl(evidenceKey);
      window.open(res.presignedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not generate download link.";
      toast.error(msg);
    } finally {
      setOpening(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      className="h-7 gap-1.5 text-xs"
      disabled={opening}
      onClick={() => void handleOpen()}
    >
      {opening ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Paperclip className="h-3.5 w-3.5 text-primary" />
      )}
      <span className="max-w-44 truncate">{displayName}</span>
      <ExternalLink className="h-3 w-3 text-muted-foreground" />
    </Button>
  );
}
