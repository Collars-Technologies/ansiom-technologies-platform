import { getTranslations } from "next-intl/server";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { ArticleCard } from "@/components/ui/article-card";
import { buttonClass } from "@/components/ui/button";
import { EnglishNote } from "@/components/ui/english-note";
import { PageIntro } from "@/components/ui/page-intro";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getBlogCategories, getPosts } from "@/lib/api";

/** The blog, either complete or for one topic. */
export async function ArticleList({ locale, topic }: { locale: Locale; topic?: { slug: string; name: string } }) {
  const [t, common, nav, newsletter, posts, categories] = await Promise.all([
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "newsletter" }),
    getPosts(locale),
    getBlogCategories(locale),
  ]);
  const used = categories.filter((category) => posts.some((post) => post.category.slug === category.slug));
  const shown = topic ? posts.filter((post) => post.category.slug === topic.slug) : posts;
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("blog"), path: "/blog" },
    ...(topic ? [{ name: topic.name, path: `/blog/category/${topic.slug}` }] : []),
  ];
  const chip = (active: boolean) => buttonClass(active ? "primary" : "outline");
  return (
    <>
      <PageIntro trail={trail} title={topic?.name ?? t("title")} intro={t("intro")}>
        <EnglishNote shown="en" />
      </PageIntro>
      <div className="page pb-24">
        <nav aria-label={t("categories")}>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link href="/blog" aria-current={topic ? undefined : "page"} className={chip(!topic)}>
                {t("all")}
              </Link>
            </li>
            {used.map((category) => (
              <li key={category.slug}>
                <Link
                  href={`/blog/category/${category.slug}`}
                  aria-current={topic?.slug === category.slug ? "page" : undefined}
                  className={chip(topic?.slug === category.slug)}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {shown.length === 0 && <p className="mt-8">{t("empty")}</p>}
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((post) => (
            <li key={post.slug}>
              <ArticleCard post={post} level="h2" />
            </li>
          ))}
        </ul>
      </div>
      <section className="bg-surface">
        <div className="page section grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-h2">{newsletter("title")}</h2>
            <p className="mt-3 text-lg">{newsletter("text")}</p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}
