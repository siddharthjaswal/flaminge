import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import zlib from "node:zlib";
import ipaddr from "ipaddr.js";

/**
 * Fetches a URL that a stranger typed in. It refuses anything that isn't a public address,
 * checks the address it actually connects to (so DNS can't change between check and use),
 * re-checks every redirect, and caps size and time.
 */

const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 12_000;

export class BlockedUrlError extends Error {}

export function isPublicAddress(address: string) {
  if (!ipaddr.isValid(address)) return false;
  return ipaddr.process(address).range() === "unicast";
}

export function parsePublicUrl(input: string) {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new BlockedUrlError("Not a valid link");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedUrlError("Only web links work");
  if (url.username || url.password) throw new BlockedUrlError("Links with a login in them aren't allowed");
  if (url.port && url.port !== "80" && url.port !== "443") throw new BlockedUrlError("Unusual port");
  // Literal IPs never reach the DNS lookup below, so check them here.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (ipaddr.isValid(host) && !isPublicAddress(host)) throw new BlockedUrlError("Private address");
  return url;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, found) => {
    const addresses = found as LookupAddress[];
    if (error) return callback(error, "", 0);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new BlockedUrlError("Private address"), "", 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

type Fetched = { url: string; contentType: string; body: Buffer };

export async function safeFetch(input: string, options: { accept: string; maxBytes: number }): Promise<Fetched> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = parsePublicUrl(input);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await requestOnce(url, options, signal);
    if ("redirect" in result) {
      url = parsePublicUrl(new URL(result.redirect, url).href);
      continue;
    }
    return { url: url.href, ...result };
  }
  throw new Error("Too many redirects");
}

function requestOnce(url: URL, { accept, maxBytes }: { accept: string; maxBytes: number }, signal: AbortSignal) {
  return new Promise<{ redirect: string } | { contentType: string; body: Buffer }>((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.get(
      url,
      {
        lookup: publicLookup,
        signal,
        headers: {
          accept,
          "accept-encoding": "gzip, br",
          "accept-language": "en",
          "user-agent": "Mozilla/5.0 (compatible; WardrobeLinkImport/1.0)",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400 && response.headers.location) {
          response.destroy();
          return resolve({ redirect: response.headers.location });
        }
        if (status !== 200) {
          response.destroy();
          return reject(new Error(`Site answered ${status}`));
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) return response.destroy(new Error("File is too large"));
          chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          try {
            const raw = Buffer.concat(chunks);
            const encoding = response.headers["content-encoding"];
            const limit = { maxOutputLength: maxBytes };
            const body =
              encoding === "gzip"
                ? zlib.gunzipSync(raw, limit)
                : encoding === "br"
                  ? zlib.brotliDecompressSync(raw, limit)
                  : raw;
            resolve({ contentType: response.headers["content-type"] ?? "", body });
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on("error", reject);
  });
}
