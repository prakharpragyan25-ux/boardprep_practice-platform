import { NextResponse } from "next/server";
import { handleRevisionPdf } from "@/functions/revision";
import { RevisionService } from "@/services/revisionService";
import { toBackendRequest } from "@/lib/nextAdapter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);

  // If streaming a locally uploaded PDF directly
  if (url.searchParams.get("stream") === "1") {
    const localPdf = RevisionService.getLocalUploadedPdfBuffer({
      id: url.searchParams.get("id") || undefined,
      chapterSlug: url.searchParams.get("chapter") || undefined,
      classLevel: Number(url.searchParams.get("class") || 10),
      subjectSlug: url.searchParams.get("subject") || undefined,
      storagePath: url.searchParams.get("path") || undefined,
    });

    if (localPdf) {
      return new NextResponse(new Uint8Array(localPdf.buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${encodeURIComponent(localPdf.title)}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }
  }

  const backendReq = await toBackendRequest(req);
  const res = await handleRevisionPdf(backendReq);
  const body = res.body as any;

  const wantsJson =
    url.searchParams.get("json") === "1" ||
    url.searchParams.get("json") === "true" ||
    req.headers.get("accept")?.includes("application/json");

  if (wantsJson || res.status !== 200) {
    return NextResponse.json(body, {
      status: res.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const targetUrl = body?.signedUrl || body?.url;
  if (!targetUrl) {
    return NextResponse.json({ error: "PDF URL not found" }, { status: 404 });
  }

  return NextResponse.redirect(new URL(targetUrl, req.url), 302);
}

export async function POST(req: Request) {
  const backendReq = await toBackendRequest(req);
  const res = await handleRevisionPdf(backendReq);
  return NextResponse.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
