"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function PremiumStar({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex shrink-0", className)} data-testid="badge-premium-star">
          <svg viewBox="0 0 24 24" aria-label="VastMind Premium" className="h-3.5 w-3.5 drop-shadow-[0_0_6px_rgba(0,198,255,0.65)]" role="img">
            <defs>
              <linearGradient id={id} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00C6FF" />
                <stop offset="0.55" stopColor="#5B7CFF" />
                <stop offset="1" stopColor="#B44CFF" />
              </linearGradient>
            </defs>
            <path fill={`url(#${id})`} d="M12 2.2 14.7 8.4l6.8.6-5.2 4.4 1.6 6.6L12 16.6 6.1 20l1.6-6.6L2.5 9l6.8-.6L12 2.2Z" />
          </svg>
        </span>
      </TooltipTrigger>
      <TooltipContent>VastMind Premium</TooltipContent>
    </Tooltip>
  );
}

export function PremiumName({ name, premium, className }: { name: string; premium?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 max-w-full items-center gap-1", className)}>
      <span className="truncate">{name}</span>
      {premium ? <PremiumStar /> : null}
    </span>
  );
}
