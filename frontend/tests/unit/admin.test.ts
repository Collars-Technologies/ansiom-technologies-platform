import { describe, expect, it } from "vitest";
import { type Field, toIso, toLocal, toRequest, write } from "@/admin/form-values";
import { slugOf } from "@/admin/format";
import { entryFor } from "@/admin/menu";
import { nextAddress } from "@/admin/next-address";

const FIELDS: Field[] = [
  { name: "slug", label: "" },
  { name: "featured", label: "", kind: "check" },
  { name: "ids", label: "", kind: "many" },
  { name: "translations.en.name", label: "" },
  { name: "translations.hi.name", label: "" },
  { name: "translations.hi.complete", label: "", kind: "check" },
];

describe("admin forms", () => {
  it("send only known fields, trim texts and leave out an empty Hindi version", () => {
    const values = { id: 5, slug: " a ", translations: { en: { name: "A", extra: 1 }, hi: { name: " ", complete: false } } };
    expect(toRequest(FIELDS, values, 3)).toEqual({
      slug: "a",
      featured: false,
      ids: [],
      translations: { en: { name: "A", complete: true } },
      version: 3,
    });
  });

  it("keep a started Hindi version", () => {
    const request = toRequest(FIELDS, { translations: { hi: { name: "क" } } });
    expect(request.translations).toMatchObject({ hi: { name: "क", complete: false } });
    expect(request).not.toHaveProperty("version");
  });

  it("do not change the old values", () => {
    const old = { a: { b: 1 } };
    expect(write(old, "a.c", 2)).toEqual({ a: { b: 1, c: 2 } });
    expect(old).toEqual({ a: { b: 1 } });
  });

  it("read times as Indian time", () => {
    expect(toIso("2027-01-31T02:00")).toBe("2027-01-30T20:30:00.000Z");
    expect(toLocal("2027-01-30T20:30:00Z")).toBe("2027-01-31T02:00");
  });

  it("suggest web addresses", () => {
    expect(slugOf("  5-Axis Bridge Saw (AT/BS)  ")).toBe("5-axis-bridge-saw-at-bs");
  });
});

describe("admin addresses", () => {
  it("go on only to pages of the panel after signing in", () => {
    expect(nextAddress("?next=%2Fadmin%2Fenquiries%3Fstatus%3DNEW")).toBe("/admin/enquiries?status=NEW");
    for (const bad of ["//evil.example", "https://evil.example/admin", "/admin/../x", "/admin\\evil", "/administrator", "/admin/login", ""]) {
      expect(nextAddress(`?next=${encodeURIComponent(bad)}`)).toBe("/admin");
    }
  });

  it("belong to the right menu entry", () => {
    expect(entryFor("/admin/blog/5")?.label).toBe("Blog posts");
    expect(entryFor("/admin/blog-authors")?.label).toBe("Blog authors");
    expect(entryFor("/admin/profile")).toBeUndefined();
  });
});
