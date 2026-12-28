"use client";

import { useState } from "react";

/** The real email in a locked-down frame: scripts and links can't run. */
export default function EmailPreview({ html }: { html: string }) {
  const [phone, setPhone] = useState(true);
  return (
    <div>
      <div className="mb-3 flex gap-2" role="group" aria-label="Preview size">
        <button type="button" className="chip" aria-pressed={phone} onClick={() => setPhone(true)}>
          Phone
        </button>
        <button type="button" className="chip" aria-pressed={!phone} onClick={() => setPhone(false)}>
          Computer
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl">
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          className="mx-auto block h-[70dvh] rounded-2xl bg-white"
          style={{ width: phone ? 375 : 680, maxWidth: phone ? "100%" : undefined }}
        />
      </div>
    </div>
  );
}
