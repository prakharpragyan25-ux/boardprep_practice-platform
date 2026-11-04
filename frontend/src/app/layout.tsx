import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Script from "next/script";
import OfflineGate from "@/components/OfflineGate";
import RegisterSW from "@/components/RegisterSW";
import FxLoader from "@/components/FxLoader";
import "@/styles/globals.css";
import "@/styles/street.css";
import "@/styles/lite.css";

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
          {"try{if(localStorage.getItem('boardprep.theme')==='light')document.documentElement.dataset.theme='light';if(localStorage.getItem('boardprep.street')==='off')document.documentElement.dataset.street='off';var n=navigator,c=n.connection||{},v=localStorage.getItem('boardprep.lite'),low=(n.deviceMemory&&n.deviceMemory<=4)||(n.hardwareConcurrency&&n.hardwareConcurrency<=4)||c.saveData;if(v==='1'||(v!=='0'&&low))document.documentElement.dataset.lite='1'}catch(e){}"}
        </Script>
        <div className="above">{children}</div>
        <OfflineGate />
        <RegisterSW />
        <FxLoader />
      </body>
    </html>
  );
}
