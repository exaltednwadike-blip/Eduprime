import { redirect } from "next/navigation";

// A subject's courses are now listed together on its page. Kept so old links still work.
export default async function StudyHubCategoryPage({ params }: { params: Promise<{ subject: string }> }) {
  const { subject } = await params;
  redirect(`/dashboard/study-hub/${subject}`);
}
