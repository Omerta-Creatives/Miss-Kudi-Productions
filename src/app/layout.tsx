import "./globals.css";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";

export const metadata = {
  title:
    "Miss Kuddy Global Resources Enterprises Ltd · Garment Manufacturing in Surulere, Lagos",
  description:
    "Miss Kuddy Global Resources Enterprises Ltd — Garment manufacturing partner at 1, Alawode Street, Kilo, Surulere, Lagos (08183477399 · misskudy@gmail.com). Bulk cut-and-sew, private-label production, pattern grading, and quality control.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/mk-logo.svg",
    apple: "/images/mk-apple-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" data-theme="light">
      <body className="h-full">
        <SiteHeader />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
