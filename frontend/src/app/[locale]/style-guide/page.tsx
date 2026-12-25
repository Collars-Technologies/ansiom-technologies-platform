import type { Metadata } from "next";
import { buttonClass } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Toolpath } from "@/components/ui/toolpath";
import { readLocale } from "@/i18n/locale";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

const COLOURS = [
  ["Ink", "bg-ink"],
  ["Text", "bg-text"],
  ["Blue 700", "bg-blue-700"],
  ["Blue 500", "bg-blue-500"],
  ["Gold 500", "bg-gold-500"],
  ["Gold 700", "bg-gold-700"],
  ["WhatsApp", "bg-whatsapp"],
  ["Danger", "bg-danger"],
  ["Surface", "bg-surface"],
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await readLocale(params);
  return pageMetadata({ locale, path: "/style-guide", title: "Style guide | AT CNC", description: "For the team", index: false });
}

/** For the team only: every basic part on one page. Not linked and never offered to Google. */
export default async function StyleGuide({ params }: Props) {
  await readLocale(params);
  return (
    <div className="page section grid gap-14">
      <h1 className="headline text-h1">Style guide</h1>
      <section>
        <h2 className="text-h2">Colours</h2>
        <ul className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
          {COLOURS.map(([name, background]) => (
            <li key={name} className="text-sm">
              <span className={`mb-2 block h-16 rounded-2xl border border-line ${background}`} />
              {name}
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-4">
        <h2 className="text-h2">Type</h2>
        <p className="headline font-display text-hero leading-none font-bold">Hero</p>
        <p className="font-display text-h1 leading-tight font-bold text-ink">Heading 1</p>
        <p className="font-display text-h2 leading-tight font-bold text-ink">Heading 2 · हिंदी शीर्षक</p>
        <p className="font-display text-h3 font-bold text-ink">Heading 3</p>
        <p>Body text. Spindle 7.5 kW, up to 24,000 rpm. ग्रेनाइट और मार्बल के लिए।</p>
        <Toolpath className="w-72" />
      </section>
      <section>
        <h2 className="text-h2">Buttons</h2>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={buttonClass("primary")}>Get a quote</button>
          <button type="button" className={buttonClass("whatsapp")}>WhatsApp</button>
          <button type="button" className={buttonClass("outline")}>Call now</button>
          <button type="button" disabled className={buttonClass("primary")}>Sending</button>
        </div>
      </section>
      <section className="max-w-xl">
        <h2 className="text-h2">Form fields</h2>
        <div className="mt-6 grid gap-5">
          <Field id="sg-1" label="Text" hint="A hint">
            <Input id="sg-1" aria-describedby="sg-1-hint" />
          </Field>
          <Field id="sg-2" label="With an error" error="Enter a valid phone number">
            <Input id="sg-2" aria-invalid aria-describedby="sg-2-error" defaultValue="123" />
          </Field>
          <Field id="sg-3" label="Choice">
            <Select id="sg-3">
              <option>Granite</option>
              <option>Marble</option>
            </Select>
          </Field>
          <Field id="sg-4" label="Long text">
            <Textarea id="sg-4" rows={3} />
          </Field>
          <Checkbox id="sg-5" label="A checkbox" />
        </div>
      </section>
    </div>
  );
}
