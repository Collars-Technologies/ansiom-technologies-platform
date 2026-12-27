// The opacity changes at once. A button that is ready must not be pale for a moment.
const BASE =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-center font-semibold leading-tight transition-[color,background-color,border-color,scale] duration-150 ease-out active:scale-[.98] disabled:cursor-wait disabled:opacity-70";

const VARIANTS = {
  primary: "bg-blue-700 text-white hover:bg-blue-800",
  whatsapp: "bg-whatsapp text-white hover:bg-whatsapp-dark",
  outline: "border border-control bg-white text-ink hover:border-blue-700 hover:text-blue-700",
} as const;

/** One look for links and buttons alike. */
export const buttonClass = (variant: keyof typeof VARIANTS, extra = "") => `${BASE} ${VARIANTS[variant]} ${extra}`;
