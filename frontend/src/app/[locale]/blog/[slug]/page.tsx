import type { Metadata } from "next";
import { Picture } from "@/components/ui/picture";
import { getFormatter, getTranslations } from "next-intl/server";
import { MachineGrid } from "@/components/machines/machine-card";
import { JsonLd } from "@/components/seo/json-ld";
import { ArticleCard } from "@/components/ui/article-card";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EnglishNote } from "@/components/ui/english-note";
import { Prose } from "@/components/ui/prose";
import { QuoteSection } from "@/components/ui/quote-section";
import { readLocale } from "@/i18n/locale";
import { getMachineNames, getPost, getPosts, getSettings, isHindiReady } from "@/lib/api";
import { prepareHtml } from "@/lib/html";
import { article, breadcrumbs } from "@/lib/json-ld";
import { redirectOrNotFound } from "@/lib/missing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };

/** The author entry that stands for the company and not for a person. */
const TEAM = "at-cnc-team";

export const generateStaticParams = async () => (await getPosts("en")).map(({ slug }) => ({ slug }));

async function load(params: Props["params"]) {
  const locale = await readLocale(params);
  const { slug } = await params;
  const path = `/blog/${slug}`;
  return { locale, path, detail: (await getPost(slug, locale)) ?? (await redirectOrNotFound(path, locale)) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, path, detail } = await load(params);
  return pageMetadata({
    locale,
    path,
    title: detail.seoTitle,
    description: detail.seoDescription,
    hindiReady: await isHindiReady(path),
    type: "article",
  });
}

export default async function ArticlePage({ params }: Props) {
  const { locale, path, detail } = await load(params);
  const { post, locale: language } = detail;
  const [t, common, nav, home, format, machines, settings] = await Promise.all([
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home" }),
    getFormatter({ locale }),
    getMachineNames(locale),
    getSettings(),
  ]);
  const { html, toc } = prepareHtml(detail.bodyHtml, locale);
  const trail = [
    { name: common("home"), path: "/" },
    { name: nav("blog"), path: "/blog" },
    { name: post.title, path },
  ];
  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbs(trail, locale),
          article({
            title: post.title,
            description: detail.seoDescription,
            path,
            locale: language,
            image: post.cover?.url,
            author: post.author?.slug === TEAM ? null : post.author?.name,
            publishedAt: post.publishedAt,
            updatedAt: post.updatedAt,
          }),
        ]}
      />
      <div className="page pt-8 pb-12" data-revision={`blog-post-${detail.id}-${detail.version}`}>
        <Breadcrumbs items={trail} />
        <h1 lang={language} className="headline mt-8 max-w-4xl text-h1">
          {post.title}
        </h1>
        <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-soft">
          {post.author && <span>{t("by", { name: post.author.name })}</span>}
          <time dateTime={post.publishedAt}>{format.dateTime(new Date(post.publishedAt), { dateStyle: "long" })}</time>
          <span>{t("minutes", { count: post.readingMinutes })}</span>
        </p>
        <EnglishNote shown={language} />
      </div>
      <div className="page grid items-start gap-10 pb-20 lg:grid-cols-[16rem_1fr] lg:gap-16">
        {toc.length > 1 && (
          <nav aria-labelledby="toc" className="rounded-card bg-surface p-6 lg:sticky lg:top-28">
            <h2 id="toc" className="text-lg">
              {t("toc")}
            </h2>
            <ol lang={language} className="mt-2">
              {toc.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className="flex min-h-11 items-center py-1.5 leading-snug hover:text-blue-700 hover:underline">
                    {item.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <article>
          {post.cover?.width && post.cover.height && (
            <Picture
              src={post.cover.url}
              alt={post.cover.alt ?? ""}
              width={post.cover.width}
              height={post.cover.height}
              sizes="(min-width: 1024px) 800px, 100vw"
              className="mb-8 rounded-card"
            />
          )}
          <Prose lang={language} html={html} />
        </article>
      </div>
      {detail.machines.length > 0 && (
        <section className="bg-surface">
          <div className="page section">
            <h2 className="mb-8 text-h2">{t("machines")}</h2>
            <MachineGrid machines={detail.machines.slice(0, 3)} />
          </div>
        </section>
      )}
      {detail.related.length > 0 && (
        <section className="page section">
          <h2 className="mb-8 text-h2">{t("related")}</h2>
          <ul className="grid gap-5 md:grid-cols-3">
            {detail.related.slice(0, 3).map((other) => (
              <li key={other.slug}>
                <ArticleCard post={other} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <QuoteSection title={home("finalTitle")} text={home("quoteText")} machines={machines} settings={settings} />
    </>
  );
}
