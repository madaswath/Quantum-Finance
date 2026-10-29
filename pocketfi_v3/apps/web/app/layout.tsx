import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PocketFi",
  description: "Personal finance for India. Educational, not advice.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(function (regs) {
              regs.forEach(function (reg) {
                var url = reg.active && reg.active.scriptURL;
                if (url && url.indexOf('/sw.js') === -1) reg.unregister();
              });
              navigator.serviceWorker.register('/sw.js');
            });
          }`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
