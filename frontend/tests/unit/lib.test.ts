import { describe, expect, it } from "vitest";
import en from "../../messages/en.json" with { type: "json" };
import hi from "../../messages/hi.json" with { type: "json" };
import { article, company, postalAddress, product, serialise } from "@/lib/json-ld";
import { stat } from "node:fs/promises";
import { BoxGeometry, Mesh, Object3D, Vector3 } from "three";
import { anchorFor } from "@/components/viewer/load-model";
import type { MachineCard, MachineDetail } from "@/lib/api";
import { chooseModel, partSpec } from "@/lib/models";
import { prepareHtml } from "@/lib/html";
import { searchMachines } from "@/lib/search";
import { displayPhone, readPhone, whatsappLink } from "@/lib/phone";
import { clip, languageLinks, localPath, MAX_DESCRIPTION, MAX_TITLE, pageMetadata } from "@/lib/seo";
import { readVisit } from "@/lib/visit";

const settings = {
  company_name: "Ansiom Technologies",
  phone: "+918290717287",
  whatsapp: "+918290717287",
  email: "contact@ansiomtech.com",
  address: "57 Dwarika Nagar, Basni 2nd Phase, Jodhpur, Rajasthan 342005",
  business_hours: "Mo-Sa 09:00-18:00",
  facebook_url: "",
  instagram_url: "",
  youtube_url: "",
  linkedin_url: "",
  founding_year: "",
};

describe("phone", () => {
  it.each(["9876543210", "098765 43210", "+91 98765 43210", "+91 098765-43210", "0091 9876543210", "919876543210"])(
    "reads %s",
    (typed) => expect(readPhone(typed)).toBe("+919876543210"),
  );
  it.each(["", "+91 ", "12345", "98765 4321", "98765 432101", "abc"])("refuses %s", (typed) =>
    expect(readPhone(typed)).toBeNull(),
  );
  it("accepts foreign numbers", () => expect(readPhone("+971 50 123 4567")).toBe("+971501234567"));
  it("shows and links numbers", () => {
    expect(displayPhone("+918290717287")).toBe("+91 82907 17287");
    expect(whatsappLink("+918290717287", "a & b")).toBe("https://wa.me/918290717287?text=a%20%26%20b");
  });
});

describe("visit", () => {
  it("keeps campaign values and only the site name of the referrer", () => {
    expect(readVisit("?utm_source=google&utm_term=%20&x=1", "https://google.com/search?q=secret", "ansiomtech.com")).toEqual({
      utmSource: "google",
      referrer: "https://google.com",
    });
  });
  it("ignores our own pages and broken referrers", () => {
    expect(readVisit("", "https://ansiomtech.com/a", "ansiomtech.com")).toEqual({});
    expect(readVisit("", "", "ansiomtech.com")).toEqual({});
  });
});

describe("seo", () => {
  it("puts Hindi under /hi", () => {
    expect(localPath("/", "hi")).toBe("/hi");
    expect(localPath("/about", "hi")).toBe("/hi/about");
    expect(localPath("/about", "en")).toBe("/about");
  });
  it("links the two languages both ways", () => {
    expect(Object.keys(languageLinks("/about", true))).toEqual(["en-IN", "hi-IN", "x-default"]);
    expect(languageLinks("/about", false)).toEqual({});
  });
  it("points an unfinished Hindi page to the English one", () => {
    const meta = pageMetadata({ locale: "hi", path: "/x", title: "t", description: "d", hindiReady: false });
    expect(meta.alternates?.canonical).toBe("http://localhost:3010/x");
  });
  it("stays out of Google unless switched on", () => {
    expect(pageMetadata({ locale: "en", path: "/", title: "t", description: "d" }).robots).toMatchObject({ index: false });
  });
});

describe("structured data", () => {
  it("splits the address and leaves out unknown facts", () => {
    expect(postalAddress(settings.address)).toMatchObject({
      streetAddress: "57 Dwarika Nagar, Basni 2nd Phase",
      addressLocality: "Jodhpur",
      postalCode: "342005",
    });
    expect(postalAddress("Somewhere")).toBe("Somewhere");
    const node = company(settings);
    expect(node).not.toHaveProperty("foundingDate");
    expect(node).not.toHaveProperty("sameAs");
  });
  it("shows an offer only with a public price", () => {
    const base = { name: "n", description: "d", path: "/m", locale: "en" as const, images: [] };
    expect(product(base)).not.toHaveProperty("offers");
    expect(product({ ...base, priceFrom: 5 })).toHaveProperty("offers.lowPrice", 5);
  });
  it("names the company when an article has no author", () => {
    const node = article({ title: "t", description: "d", path: "/b", locale: "en", publishedAt: "1", updatedAt: "2" });
    expect(node.author).toHaveProperty("@id");
  });
  it("cannot be closed early by text", () => {
    expect(serialise([{ name: "</script><script>" }])).not.toContain("<");
  });
});

describe("texts", () => {
  const keys = (o: object, prefix = ""): string[] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${prefix}${k}.`) : `${prefix}${k}`));
  it("exist in both languages", () => expect(keys(hi)).toEqual(keys(en)));
  it.each([en, hi])("fit the search result", ({ meta }) => {
    for (const [key, text] of Object.entries(meta)) {
      expect(text.length, key).toBeLessThanOrEqual(key.endsWith("Description") ? MAX_DESCRIPTION : MAX_TITLE);
    }
  });
});

describe("search", () => {
  const machine = (name: string, value: string) =>
    ({ name, modelCode: null, tagline: null, summary: null, category: { name: "Lathes" }, division: { name: "Stone" }, highlights: [{ label: "Size", value }] }) as unknown as MachineCard;
  const list = [machine("Dual Pillar", "2000×3000 mm"), machine("Bridge Saw", "15 kW")];
  it("needs every word, in any order", () => {
    expect(searchMachines(list, "SAW bridge")).toHaveLength(1);
    expect(searchMachines(list, "bridge pillar")).toHaveLength(0);
    expect(searchMachines(list, "  ")).toHaveLength(2);
  });
  it("finds sizes typed with x", () => expect(searchMachines(list, "2000 x 3000")).toHaveLength(1));
});

describe("admin texts", () => {
  it("gets heading ids and a table of contents", () => {
    const { html, toc } = prepareHtml("<h2>A &amp; B</h2><p>x</p><h2><strong>C</strong></h2>", "en");
    expect(toc).toEqual([{ id: "part-1", title: "A & B" }, { id: "part-2", title: "C" }]);
    expect(html).toContain('<h2 id="part-2"><strong>C</strong></h2>');
  });
  it("keeps Hindi readers on Hindi pages", () => {
    const { html } = prepareHtml('<a href="/machines">a</a><a href="/hi/about">b</a><a href="https://x.in">c</a>', "hi");
    expect(html).toBe('<a href="/hi/machines">a</a><a href="/hi/about">b</a><a href="https://x.in">c</a>');
  });
  it("is cut at a word for search results", () => {
    expect(clip("one two three", 9)).toBe("one two…");
    expect(clip("short")).toBe("short");
  });
});

describe("3D models", () => {
  const machine = (drawnModel: string | null, media: object[] = []) =>
    ({ card: { slug: "any-address-at-all", drawnModel, image: { url: "https://x.in/photo.png" } }, media, specs: [{ label: "Spindles", value: "2 × 7.5 kW" }] }) as unknown as MachineDetail;
  const upload = { kind: "MODEL_3D", role: "MODEL_3D", url: "https://x.in/real.glb" };

  it("shows a drawing only where it resembles the machine", () => {
    expect(chooseModel(machine("bridge-saw"))?.drawn).toBe("bridge-saw");
    expect(chooseModel(machine(null))).toBeNull();
    expect(chooseModel(machine("no-such-drawing"))).toBeNull();
  });
  it("gives way to an uploaded model, with no label", () => {
    expect(chooseModel(machine("bridge-saw", [upload]))).toMatchObject({ url: upload.url, drawn: null });
    expect(chooseModel(machine(null, [upload]))?.url).toBe(upload.url);
  });
  it("finds the catalogue fact for a part", () => {
    expect(partSpec("SPINDLE", machine(null))).toBe("2 × 7.5 kW");
    expect(partSpec("BED", machine(null))).toBeUndefined();
  });
  it("stays under the 5 MB limit", async () => {
    for (const name of ["double-head-router", "bridge-saw", "fiber-laser"]) {
      expect((await stat(`public/models/${name}.glb`)).size).toBeLessThan(5 * 1024 * 1024);
    }
  });
  it("attaches hotspots of an uploaded model to the nearest part", () => {
    const part = (name: string, x: number) => {
      const object = new Mesh(new BoxGeometry(1, 1, 1));
      object.name = name;
      object.position.x = x;
      object.updateMatrixWorld();
      return { object, home: object.position.clone(), explode: new Vector3() };
    };
    const parts = [part("bed", 0), part("head", 5)];
    const mark = anchorFor({ scene: new Object3D(), parts, centre: new Vector3(), radius: 1, dispose() {} }, "SPINDLE", [5, 0.6, 0]);
    expect(mark?.parent?.name).toBe("head");
    expect(mark?.getWorldPosition(new Vector3()).toArray()).toEqual([5, 0.6, 0]);
  });
});
