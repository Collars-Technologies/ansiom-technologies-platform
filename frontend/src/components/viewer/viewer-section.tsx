import { Picture } from "@/components/ui/picture";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import type { MachineDetail } from "@/lib/api";
import { chooseModel, partSpec, PARTS } from "@/lib/models";
import { MachineViewer } from "./machine-viewer";
import type { Hotspot } from "./types";

/** The 3D section of a machine page. Machines without a fitting model have none. */
export async function ViewerSection({ machine, locale }: { machine: MachineDetail; locale: Locale }) {
  const model = chooseModel(machine);
  if (!model) return null;
  const t = await getTranslations({ locale, namespace: "viewer" });
  const { drawn } = model;
  const hotspots: Hotspot[] = drawn
    ? PARTS.map((part) => ({
        part,
        title: t(`${drawn}.${part}.title`),
        text: t(`${drawn}.${part}.text`),
        value: partSpec(part, machine),
      }))
    : machine.hotspots.map(({ part, x, y, z, title, body }) => ({ part, title, text: body ?? "", at: [x, y, z] }));
  return (
    <section id="view-3d" className="page pb-20">
      <h2 className="text-h2">{t("title")}</h2>
      <p className="mt-3 mb-8 max-w-2xl text-lg">{t(hotspots.length > 0 ? "intro" : "introPlain")}</p>
      <MachineViewer url={model.url} name={machine.card.name} illustrative={drawn !== null} hotspots={hotspots}>
        {model.poster && (
          <Picture src={model.poster} alt="" fill sizes="(min-width: 1280px) 1240px, 100vw" className="object-contain" />
        )}
      </MachineViewer>
    </section>
  );
}
