import { getRiskCategory, type RiskCategory } from "@/lib/risk-engine";
import type { UserRole } from "@/lib/landpulse-data";
import { cn } from "@/lib/utils";

export function RiskBadge({
  score,
  lowThreshold = 40,
  highThreshold = 70,
  showScore = false,
  className,
}: {
  score: number;
  lowThreshold?: number;
  highThreshold?: number;
  showScore?: boolean;
  className?: string;
}) {
  const category: RiskCategory = getRiskCategory(score, lowThreshold, highThreshold);
  const styles: Record<RiskCategory, string> = {
    Low: "bg-risk-low-bg text-risk-low border-risk-low/25",
    Medium: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    High: "bg-risk-high-bg text-risk-high border-risk-high/25",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[category],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {category}
      {showScore ? ` (${score})` : ""}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const labels: Record<UserRole, string> = {
    admin: "Admin · ML Ops",
    officer: "Govt Officer · LAO",
    public: "Public · Citizen",
  };
  const styles: Record<UserRole, string> = {
    admin: "bg-primary/15 text-primary border-primary/25",
    officer: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    public: "bg-risk-low-bg text-risk-low border-risk-low/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[role],
      )}
    >
      {labels[role]}
    </span>
  );
}