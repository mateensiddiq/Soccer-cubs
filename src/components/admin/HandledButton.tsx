"use client";

import { useFormStatus } from "react-dom";
import { Check } from "@phosphor-icons/react";

export default function HandledButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-chalk/85 transition-colors hover:bg-white/10 disabled:text-sun cursor-pointer"
    >
      <Check size={18} weight="bold" aria-hidden="true" />
      {pending ? "Handled" : "Mark handled"}
    </button>
  );
}
