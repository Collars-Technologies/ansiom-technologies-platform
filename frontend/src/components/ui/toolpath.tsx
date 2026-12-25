/** The site's signature: a gold line like a CNC toolpath. Only decoration. */
export function Toolpath({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 288 20" aria-hidden="true" className={className}>
      <path className="toolpath" pathLength={1} strokeWidth={3} d="M2 10h96l12-8 12 16 12-16 12 16 12-8h124" />
      <circle cx="284" cy="10" r="3" className="fill-gold-500" />
    </svg>
  );
}
