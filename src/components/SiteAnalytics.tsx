"use client";

import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SOURCE_KEY } from "@/lib/signupTerms";

// Billing and family links carry a private token in the address, so drop it before
// the page view is recorded.
export default function SiteAnalytics() {
  // Remembers which flyer (?src=flyer) brought them until they sign up, from
  // whichever page the flyer opened. Gone when they close the tab.
  useEffect(() => {
    const source = new URLSearchParams(window.location.search).get("src");
    try {
      if (source) sessionStorage.setItem(SOURCE_KEY, source);
    } catch {
      // Storage is turned off. The sign-up still works without it.
    }
  }, []);

  return (
    <Analytics
      beforeSend={(event) =>
        /\/(billing|family)/.test(event.url) ? { ...event, url: event.url.split("?")[0] } : event
      }
    />
  );
}
