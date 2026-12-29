import assert from "node:assert/strict";
import { test } from "node:test";
import { firstLink, readProductPage } from "./product-page.ts";
import { BlockedUrlError, isPublicAddress, parsePublicUrl, safeFetch } from "./safe-fetch.ts";

test("private, loopback, link-local and mapped addresses are not public", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.5",
    "192.168.1.1",
    "172.16.0.1",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "64:ff9b::a9fe:a9fe",
  ]) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});

test("disguised local links are refused", () => {
  for (const url of [
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://0x7f.1/",
    "http://[::1]/",
    "http://[::ffff:7f00:1]/",
    "file:///etc/passwd",
    "https://user:pw@shop.com/",
    "http://shop.com:5432/",
    "nonsense",
  ]) {
    assert.throws(() => parsePublicUrl(url), BlockedUrlError, url);
  }
});

test("a hostname that resolves to this machine is refused at connection time", async () => {
  await assert.rejects(safeFetch("http://localhost/", { accept: "*/*", maxBytes: 1000 }), BlockedUrlError);
});

test("product data wins over the social preview, and relative links resolve", () => {
  const page = readProductPage(
    `<title>Shop</title><meta property="og:image" content="/social.jpg">
     <script type="application/ld+json">{broken</script>
     <script type="application/ld+json">{"@graph":[{"@type":["Product"],"name":"Linen  shirt","brand":{"@type":"Brand","name":"Uniqlo"},"color":"Olive","offers":{"@type":"Offer","price":"1999.00","priceCurrency":"INR"},"image":[{"url":"/a.jpg"},"https://cdn.shop.com/b.jpg"]}]}</script>`,
    "https://shop.com/p/1",
  );
  assert.deepEqual(page, {
    name: "Linen shirt",
    brand: "Uniqlo",
    colour: "olive",
    price: "₹1,999",
    images: ["https://shop.com/a.jpg", "https://cdn.shop.com/b.jpg", "https://shop.com/social.jpg"],
  });
});

test("falls back to the social preview", () => {
  const page = readProductPage(
    `<meta property="og:title" content="Chelsea boots | Shop US"><meta property="og:image" content="https://x.com/i.jpg">`,
    "https://x.com",
  );
  assert.deepEqual(page, { name: "Chelsea boots", brand: null, colour: null, price: null, images: ["https://x.com/i.jpg"] });
});

test("a page selling several colours doesn't guess which one is yours", () => {
  const page = readProductPage(
    `<script type="application/ld+json">{"@type":"ProductGroup","name":"Tee","brand":"Zara","hasVariant":[{"@type":"Product","color":"Red"},{"@type":"Product","color":"Blue"}]}</script>`,
    "https://x.com",
  );
  assert.equal(page.brand, "Zara");
  assert.equal(page.colour, null);
});

test("reads prices with pennies, ranges and odd currencies", () => {
  const price = (offers: string) =>
    readProductPage(
      `<script type="application/ld+json">{"@type":"Product","name":"Tee","offers":${offers}}</script>`,
      "https://x.com",
    ).price;
  assert.equal(price('[{"price":49.5,"priceCurrency":"USD"}]'), "$49.50");
  assert.equal(price('{"@type":"AggregateOffer","lowPrice":"1,299","priceCurrency":"INR"}'), "₹1,299");
  assert.equal(price('{"price":"10","priceCurrency":"nonsense"}'), null);
  assert.equal(price('{"price":"0","priceCurrency":"USD"}'), null);
});

test("finds the link inside shared text", () => {
  assert.equal(firstLink(undefined, "Look at this https://shop.com/p/1?c=2 nice"), "https://shop.com/p/1?c=2");
  assert.equal(firstLink("", "no link"), "");
});
