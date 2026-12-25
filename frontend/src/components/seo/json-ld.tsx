import { serialise } from "@/lib/json-ld";

export function JsonLd({ nodes }: { nodes: Parameters<typeof serialise>[0] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialise(nodes) }} />;
}
