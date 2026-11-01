"use client";

import dynamic from "next/dynamic";

/* Browser only: some ReactBits components read window while rendering, which a server render cannot do. */
const Gallery = dynamic(() => import("./Gallery"), { ssr: false });

export default function ReactBitsPreviewPage() {
  return <Gallery />;
}
