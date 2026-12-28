"use client";

import { useRef, useState } from "react";

const COMPUTER_WIDTH = 680;

/** The real email in a locked-down frame: scripts and links can't run. */
export default function EmailPreview({ html }: { html: string }) {
  const box = useRef<HTMLDivElement>(null);
  // null shows the phone size; otherwise how far to shrink the computer size to fit.
  const [scale, setScale] = useState<number | null>(null);
  const phone = scale === null;
  return (
    <div>
      <div className="mb-3 flex gap-2" role="group" aria-label="Preview size">
        <button type="button" className="chip" aria-pressed={phone} onClick={() => setScale(null)}>
          Phone
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={!phone}
          onClick={() => setScale(Math.min(1, box.current!.clientWidth / COMPUTER_WIDTH))}
        >
          Computer
        </button>
      </div>
      {/* contain: the wide email must never stretch the page around it. */}
      <div ref={box} className="h-[70dvh] overflow-hidden rounded-2xl contain-inline-size">
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          className="mx-auto block rounded-2xl bg-white"
          style={
            phone
              ? { width: 375, maxWidth: "100%", height: "100%" }
              : {
                  width: COMPUTER_WIDTH,
                  maxWidth: "none",
                  height: `${100 / scale}%`,
                  transform: `scale(${scale})`,
                  transformOrigin: "0 0",
                }
          }
        />
      </div>
    </div>
  );
}
