import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Script from "next/script";
import OfflineGate from "@/components/OfflineGate";
import RegisterSW from "@/components/RegisterSW";
import "@/styles/globals.css";

// Placeholder fonts until the Dx Brutalist heading font file is added to public/fonts.
const heading = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-heading" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "BoardPrep",
  description: "Board exam practice for Class 10 and Class 12: previous-year questions, timed mock tests and revision.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        <Script id="boardprep-theme" strategy="beforeInteractive">
          {"try{if(localStorage.getItem('boardprep.theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}"}
        </Script>
        <div className="above">{children}</div>
        <OfflineGate />
        <RegisterSW />
      </body>
    </html>
  );
}
