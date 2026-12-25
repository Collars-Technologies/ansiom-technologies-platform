/** Only addresses of this panel, so that a link cannot send people elsewhere after signing in. */
export function nextAddress(search: string): string {
  const next = new URLSearchParams(search).get("next") ?? "";
  return /^\/admin(\/[\w/-]*)?(\?[^#\\]*)?$/.test(next) && !next.startsWith("/admin/login") ? next : "/admin";
}
