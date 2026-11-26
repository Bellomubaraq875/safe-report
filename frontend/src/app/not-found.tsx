import Link from "next/link";
import { PageShell, primaryButton } from "@/components/ui";

export default function NotFound() {
  return (
    <PageShell title="Page not found" intro="The page you're looking for doesn't exist or has moved.">
      <div className="text-center">
        <Link href="/" className={primaryButton}>Back to the home page</Link>
      </div>
    </PageShell>
  );
}
