import PaperBrowser from "@/components/PaperBrowser";
import { listPapers } from "@/lib/papers";

// Read the papers folder on every request so a newly added PDF shows up without a rebuild.
export const dynamic = "force-dynamic";

export default async function PyqPage() {
  const papers = await listPapers();
  return <PaperBrowser papers={papers} />;
}