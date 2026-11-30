"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyShareButton({ shareId }: { shareId: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const shareUrl = `${window.location.origin}/sheet/${shareId}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-black hover:border-black transition-colors"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? "Link Copied" : "Copy Public Link"}</span>
    </button>
  );
}

