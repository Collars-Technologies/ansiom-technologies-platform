import { deflateSync } from "node:zlib";
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";

type Rgb = [number, number, number];
export const COLOURS = { red: [200, 30, 30], green: [30, 160, 60], blue: [30, 60, 200], purple: [140, 40, 160], orange: [240, 140, 20] } satisfies Record<string, Rgb>;
export type Colour = keyof typeof COLOURS;

let count = 0;
const crc = (data: Buffer) => {
  let sum = ~0;
  for (const byte of data) {
    sum ^= byte;
    for (let i = 0; i < 8; i++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return ~sum >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};

/** A real PNG in one colour, so that a test can see which upload is on the screen. No two are the same file. */
export function photo(colour: Colour, width = 1200, height = 900) {
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array.from({ length: width }, () => Buffer.from(COLOURS[colour])))]);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  const [r, g, b] = COLOURS[colour];
  pixels.set([r, g, b ^ (++count & 7), r, (g ^ process.pid) & 255], 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("tEXt", Buffer.from(`id\0${Date.now()}-${process.pid}-${count}`)),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { name: `${colour} machine.png`, mimeType: "image/png", buffer };
}

export const pdf = (mark: string) => ({ name: `${mark}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.7\n% ${mark}\n%%EOF\n`) });

/** Looks at the picture on the screen itself: a wrong, old or broken one gives another colour. */
export async function colourOf(image: Locator): Promise<string> {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  const shot = (await image.screenshot({ animations: "disabled" })).toString("base64");
  const seen = await image.page().evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    const draw = canvas.getContext("2d")!;
    draw.drawImage(picture, 0, 0);
    return [...draw.getImageData(Math.floor(picture.width / 2), Math.floor(picture.height / 2), 1, 1).data].slice(0, 3);
  }, shot);
  const far = (colour: Rgb) => colour.reduce((sum, value, i) => sum + Math.abs(value - seen[i]!), 0);
  const [name, distance] = Object.entries(COLOURS)
    .map(([key, colour]) => [key, far(colour)] as const)
    .sort((a, b) => a[1] - b[1])[0]!;
  return distance < 60 ? name : `rgb(${seen})`;
}
