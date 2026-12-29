import * as cheerio from "cheerio";

export type ProductPage = {
  name: string | null;
  brand: string | null;
  colour: string | null;
  /** Ready to show, such as "₹1,999". */
  price: string | null;
  images: string[];
};
type Found = {
  name: string | null;
  brand: string | null;
  colours: Set<string>;
  price: string | null;
  images: string[];
};

/** Finds the product name and photos: structured product data first, then the social preview image. */
export function readProductPage(html: string, pageUrl: string): ProductPage {
  const $ = cheerio.load(html);
  const found: Found = { name: null, brand: null, colours: new Set(), price: null, images: [] };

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
  const meta = (...properties: string[]) =>
    properties.map((p) => $(`meta[property="${p}"]`).attr("content")).find((content) => content?.trim());
  return {
    name: tidy(name, 120),
    brand: tidy(found.brand || meta("product:brand", "og:brand"), 60),
    // A page that sells several colours doesn't say which one you have. The photo does.
    colour: found.colours.size > 1 ? null : tidy([...found.colours][0] || meta("product:color", "og:color"), 40),
    price:
      found.price ??
      money(
        meta("product:price:amount", "og:price:amount"),
        meta("product:price:currency", "og:price:currency"),
      ),
    images: [...new Set(images)],
  };
}

const tidy = (value: string | null | undefined, max: number) =>
  value?.replace(/\s+/g, " ").trim().slice(0, max) || null;

function money(amount: unknown, currency: unknown) {
  const value = Number(String(amount ?? "").replace(/,/g, ""));
  if (!(value > 0) || typeof currency !== "string") return null;
  try {
    const locale = currency.toUpperCase() === "INR" ? "en-IN" : "en-US";
    const digits = Number.isInteger(value) ? 0 : 2;
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: digits }).format(value);
  } catch {
    return null; // Not a real currency code.
  }
}

function offerPrice(offers: unknown) {
  for (const offer of [offers].flat()) {
    if (!offer || typeof offer !== "object") continue;
    const { price, lowPrice, priceCurrency } = offer as Record<string, unknown>;
    const found = money(price ?? lowPrice, priceCurrency);
    if (found) return found;
  }
  return null;
}

/** Shops write these as plain text, or as an object with a name. */
function label(value: unknown): string | null {
  const first = [value].flat()[0];
  if (typeof first === "string") return first;
  const name = first && typeof first === "object" ? (first as Record<string, unknown>).name : null;
  return typeof name === "string" ? name : null;
}

function collectProducts(node: unknown, found: Found, depth = 0) {
  if (!node || typeof node !== "object" || depth > 6) return;
  if (Array.isArray(node)) return node.forEach((child) => collectProducts(child, found, depth + 1));

  const record = node as Record<string, unknown>;
  const types = [record["@type"]].flat();
  if (types.includes("Product") || types.includes("ProductGroup")) {
    if (typeof record.name === "string") found.name ??= record.name;
    found.brand ??= label(record.brand);
    found.price ??= offerPrice(record.offers);
    const colour = label(record.color);
    if (colour) found.colours.add(colour.toLowerCase());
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
