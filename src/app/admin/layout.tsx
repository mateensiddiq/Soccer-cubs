import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./admin.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Soccer Cubs Admin",
  description: null,
  manifest: "/admin-app/manifest.json",
  icons: { apple: "/admin-app/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Cubs Admin", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#14181d", viewportFit: "cover" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`admin ${manrope.variable} relative z-0 min-h-dvh`}>
      <div className="admin-scene" aria-hidden="true" />
      {children}
    </div>
  );
}
