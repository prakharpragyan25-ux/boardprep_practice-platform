import { handleTutor } from "@backend/functions/tutor";
import { toBackendRequest, toNextResponse } from "@/lib/server/nextAdapter";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return toNextResponse(await handleTutor(await toBackendRequest(req)));
}

export async function POST(req: Request) {
  return toNextResponse(await handleTutor(await toBackendRequest(req)));
}

export async function DELETE(req: Request) {
  return toNextResponse(await handleTutor(await toBackendRequest(req)));
}

