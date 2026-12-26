import { redirect } from "next/navigation";

// The subjects now live on the home page. Kept so old links still work.
export default function StudyHubPage() {
  redirect("/dashboard");
}
