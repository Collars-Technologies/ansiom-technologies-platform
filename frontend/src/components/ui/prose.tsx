/** Text written in the admin panel. It is cleaned by the API before it is stored. */
export function Prose({ html, lang }: { html: string; lang?: string }) {
  return <div lang={lang} className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
}
