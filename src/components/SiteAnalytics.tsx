"use client";

import { Analytics } from "@vercel/analytics/next";

// Billing links carry a private token in the address, so drop it before
// the page view is recorded.
export default function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) =>
        event.url.includes("/billing") ? { ...event, url: event.url.split("?")[0] } : event
      }
    />
  );
}
