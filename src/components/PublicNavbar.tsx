import { Link, useRouterState } from "@tanstack/react-router";
import { Landmark, Moon, Sun, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLandPulse } from "@/lib/landpulse-store";
import { cn } from "@/lib/utils";

export function PublicNavbar() {
  const { currentUser, settings, updateSettings } = useLandPulse();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-foreground">
              LandPulse AI
            </span>
            <span className="block text-[11px] font-medium text-muted-foreground">
              GovTech Predictive Governance
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <Link
            to="/"
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            Home
          </Link>
          <Link
            to="/about"
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/about"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            About & Architecture
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle dark mode"
            onClick={() => updateSettings({ darkMode: !settings.darkMode })}
          >
            {settings.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {currentUser ? (
            <Button asChild size="sm">
              <Link to="/dashboard">
                Open Portal
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/login">
                Launch Portal / Login
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}