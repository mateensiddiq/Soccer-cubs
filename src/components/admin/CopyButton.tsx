"use client";

import { useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

export default function CopyButton({ text, children }: { text: string; children: string }) {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch (err) {
      console.error(err);
      setState("failed");
    }
    setTimeout(() => setState("ready"), 2500);
  }

  const Icon = state === "copied" ? Check : Copy;
  return (
    <button type="button" className="chip" onClick={copy}>
      <Icon size={18} weight={state === "copied" ? "bold" : "regular"} aria-hidden="true" />
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy, try again" : children}
      </span>
    </button>
  );
}
