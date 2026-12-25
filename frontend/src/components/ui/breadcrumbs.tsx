import { Link } from "@/i18n/navigation";

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  const current = items.length - 1;
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm">
        {items.map((item, i) => (
          <li key={item.path} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {i === current ? (
              <span aria-current="page">{item.name}</span>
            ) : (
              <Link href={item.path} className="py-2 font-semibold text-blue-700 hover:underline">
                {item.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
