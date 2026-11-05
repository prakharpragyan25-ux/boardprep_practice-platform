import { handleDoubts } from "@backend/functions/doubts";
import { toBackendRequest, toNextResponse } from "@/lib/server/nextAdapter";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return toNextResponse(await handleDoubts(await toBackendRequest(req)));
}

export async function POST(req: Request) {
  return toNextResponse(await handleDoubts(await toBackendRequest(req)));
}

export async function DELETE(req: Request) {
  return toNextResponse(await handleDoubts(await toBackendRequest(req)));
}

export async function PATCH(req: Request) {
  return toNextResponse(await handleDoubts(await toBackendRequest(req)));
}

