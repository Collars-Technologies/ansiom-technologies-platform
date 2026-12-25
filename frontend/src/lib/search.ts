import type { MachineCard } from "./api";

const plain = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(\d)\s*[x×*]\s*(?=\d)/g, "$1×");

/** Every word must appear somewhere in the machine's name, type, text or main specs. */
export function searchMachines(machines: MachineCard[], query: string): MachineCard[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return machines;
  return machines.filter((m) => {
    const specs = m.highlights.map((s) => `${s.label} ${s.value}`);
    const text = plain([m.name, m.modelCode, m.tagline, m.summary, m.category.name, m.division.name, ...specs].join(" "));
    return words.every((word) => text.includes(word));
  });
}
