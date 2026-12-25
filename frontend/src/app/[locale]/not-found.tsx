import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const [t, nav, common] = await Promise.all([
    getTranslations("notFound"),
    getTranslations("nav"),
    getTranslations("common"),
  ]);
  return (
    <section className="page section">
      <title>{`${t("title")} | AT CNC`}</title>
      <h1 className="headline text-h1">{t("title")}</h1>
      <p className="mt-5 text-lg">{t("text")}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/machines" className={buttonClass("primary")}>
          {nav("allMachines")}
        </Link>
        <Link href="/contact" className={buttonClass("outline")}>
          {nav("contact")}
        </Link>
        <Link href="/" className={buttonClass("outline")}>
          {common("home")}
        </Link>
      </div>
    </section>
  );
}
