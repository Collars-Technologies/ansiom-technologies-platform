import Image from "next/image";
import { Link } from "@/i18n/navigation";

export function Logo() {
  return (
    <Link href="/" className="shrink-0 py-1">
      <Image src="/logo.webp" alt="AT CNC" width={92} height={48} loading="eager" />
    </Link>
  );
}
