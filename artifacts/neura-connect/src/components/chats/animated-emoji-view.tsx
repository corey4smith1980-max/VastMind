"use client";
import { useState } from "react";
import { notoAnimatedUrl } from "@/components/chats/animated-emoji";

/** The animated WebP is requested only after the cell is actually shown. */
export function AnimatedEmojiView({ code, label, className, eager = false }: { code: string; label: string; className?: string; eager?: boolean }) {
  const [ready, setReady] = useState(eager);
  return (
    <span className={className} ref={eager ? undefined : (node) => {
      if (!node || ready) return;
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      }, { rootMargin: "80px" });
      observer.observe(node);
    }}>
      {ready ? <img src={notoAnimatedUrl(code)} alt={label} loading="lazy" decoding="async" className="h-full w-full object-contain" /> : <span className="block h-full w-full animate-pulse rounded-full bg-muted" aria-hidden="true" />}
    </span>
  );
}
