import PaperBrowser from "@/components/PaperBrowser";
import { listPapers } from "@/lib/papers";

export const dynamic = "force-dynamic";

export default async function PyqPage() {
  const papers = await listPapers();
  return <PaperBrowser papers={papers} />;
}