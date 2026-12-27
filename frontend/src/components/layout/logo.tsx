import { Picture } from "@/components/ui/picture";
import { Link } from "@/i18n/navigation";

export function Logo() {
  return (
    <Link href="/" className="shrink-0 py-1">
      <Picture src="/logo.webp" alt="AT CNC" width={92} height={48} loading="eager" />
    </Link>
  );
}
