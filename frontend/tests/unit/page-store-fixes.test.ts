import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { pageStoreFixes } from "../../page-store-fixes";

const FILES = [
  "node_modules/@cloudflare/workers-response-store/dist/metadata-do.js",
  "node_modules/@vinext/cloudflare/dist/cache/response-store-adapter.worker.js",
  "node_modules/@vinext/cloudflare/dist/cache/response-store-data.runtime.js",
];

test("the corrections of the page store still fit the installed version", () => {
  const { transform } = pageStoreFixes() as unknown as { transform: (this: object, code: string, id: string) => { code: string } | null };
  const context = { error: (text: string) => { throw new Error(text); } };
  for (const file of FILES) {
    const code = readFileSync(file, "utf8");
    expect(transform.call(context, code, file)?.code).not.toBe(code);
    expect(() => transform.call(context, "something else", file)).toThrow("no longer fits");
  }
  expect(transform.call(context, "anything", "src/app/page.tsx")).toBeNull();
});
