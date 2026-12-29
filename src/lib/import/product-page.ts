import * as cheerio from "cheerio";

export type ProductPage = { name: string | null; images: string[] };

/** Finds the product name and photos: structured product data first, then the social preview image. */
export function readProductPage(html: string, pageUrl: string): ProductPage {
  const $ = cheerio.load(html);
  const found: { name: string | null; images: string[] } = { name: null, images: [] };

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      collectProducts(JSON.parse($(el).text()), found);
    } catch {
      // Plenty of shops ship broken JSON-LD. Skip it and use the next source.
    }
  });

  for (const selector of [
    'meta[property="og:image"]',
    'meta[property="og:image:secure_url"]',
    'meta[name="twitter:image"]',
  ]) {
    $(selector).each((_, el) => {
      const content = $(el).attr("content");
      if (content) found.images.push(content);
    });
  }

  // Page titles usually end with the shop's name: "Linen shirt | Shop".
  const title = $('meta[property="og:title"]').attr("content") || $("title").first().text();
  const name = found.name || title.split(" | ")[0];
  const images = found.images.flatMap((src) => {
    try {
      const url = new URL(src.trim(), pageUrl);
      return url.protocol === "http:" || url.protocol === "https:" ? [url.href] : [];
    } catch {
      return [];
    }
  });
  return { name: name?.replace(/\s+/g, " ").trim().slice(0, 120) || null, images: [...new Set(images)] };
}

function collectProducts(node: unknown, found: { name: string | null; images: string[] }, depth = 0) {
  if (!node || typeof node !== "object" || depth > 6) return;
  if (Array.isArray(node)) return node.forEach((child) => collectProducts(child, found, depth + 1));

  const record = node as Record<string, unknown>;
  const types = [record["@type"]].flat();
  if (types.includes("Product") || types.includes("ProductGroup")) {
    if (typeof record.name === "string") found.name ??= record.name;
    for (const image of [record.image].flat()) {
      if (typeof image === "string") found.images.push(image);
      else if (image && typeof image === "object") {
        const src = (image as Record<string, unknown>).url ?? (image as Record<string, unknown>).contentUrl;
        if (typeof src === "string") found.images.push(src);
      }
    }
  }
  for (const key of ["@graph", "mainEntity", "hasVariant", "itemListElement"]) {
    collectProducts(record[key], found, depth + 1);
  }
}

/** Android's share sheet often puts the link inside the text, so look in both places. */
export function firstLink(...values: (string | undefined)[]) {
  for (const value of values) {
    const match = value?.match(/https?:\/\/[^\s<>"']+/);
    if (match) return match[0];
  }
  return "";
}
