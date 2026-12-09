// §22 Declaration merging and module augmentation. Type-checked by index.js (no errors expected).

// 1. Interfaces with the same name merge
interface Product { sku: string }
interface Product { price: number }
const p: Product = { sku: "123456", price: 1999 };

// 2. Global augmentation: tell TypeScript about globals your page actually has (topic 28's data layer)
declare global {
  interface Window {
    dataLayer: Array<Record<string, unknown>>;
  }
  interface Array<T> {
    /** a project-wide helper someone added to Array.prototype (don't, but this is how it is typed) */
    lastItem(): T | undefined;
  }
}
window.dataLayer = window.dataLayer ?? [];
window.dataLayer.push({ event: "pageView" });

// 3. Module augmentation: add a field to another package's interface (the Express pattern)
declare module "node:http" {
  interface IncomingMessage {
    requestId?: string;
  }
}
import type { IncomingMessage } from "node:http";
function logRequest(req: IncomingMessage): string { return req.requestId ?? "no-id"; }

// 4. A function and a namespace merge: a callable with static members, typed
function currency(amountMinor: number): string { return `$${(amountMinor / 100).toFixed(2)}`; }
declare namespace currency { const code: "USD"; }

export { p, logRequest, currency };
