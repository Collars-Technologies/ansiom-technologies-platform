import { Picture } from "@/components/ui/picture";
import { Link } from "@/i18n/navigation";
import type { BannerView } from "@/lib/api";

/** A message from the admin panel at the top of the home page, such as a trade fair. */
export function Banner({ banner: { title, linkUrl, image } }: { banner: BannerView }) {
  const content = (
    <>
      {image && <Picture src={image.url} alt="" width={96} height={64} className="h-14 w-20 shrink-0 rounded-xl object-cover" />}
      <span>{title}</span>
    </>
  );
  const style = "page flex min-h-14 items-center justify-center gap-4 py-2 font-semibold text-white";
  return (
    <div className="bg-blue-700">
      {!linkUrl ? (
        <p className={style}>{content}</p>
      ) : linkUrl.startsWith("/") ? (
        <Link href={linkUrl} className={`${style} underline underline-offset-4`}>
          {content}
        </Link>
      ) : (
        <a href={linkUrl} className={`${style} underline underline-offset-4`}>
          {content}
        </a>
      )}
    </div>
  );
}
