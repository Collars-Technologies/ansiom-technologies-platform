import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PostSummary } from "@/lib/api";

export function ArticleCard({ post, level = "h3" }: { post: PostSummary; level?: "h2" | "h3" }) {
  const t = useTranslations("blog");
  const format = useFormatter();
  const Heading = level;
  return (
    <article className="group relative flex h-full flex-col rounded-card border border-line bg-white p-7 transition duration-250 ease-out-soft hover:shadow-raised">
      <p className="text-sm font-semibold text-gold-700">{post.category.name}</p>
      <Heading className="mt-2 text-h3">
        <Link href={post.path} className="after:absolute after:inset-0 after:rounded-card group-hover:text-blue-700">
          {post.title}
        </Link>
      </Heading>
      <p className="mt-3 mb-6">{post.excerpt}</p>
      <p className="mt-auto text-sm text-soft">
        <time dateTime={post.publishedAt}>{format.dateTime(new Date(post.publishedAt), { dateStyle: "medium" })}</time>
        {" · "}
        {t("minutes", { count: post.readingMinutes })}
      </p>
    </article>
  );
}
