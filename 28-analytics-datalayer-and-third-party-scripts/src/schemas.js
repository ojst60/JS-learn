// §3 Event schemas with TypeBox: one definition gives you runtime validation, JSON Schema for other
// teams/tools, and (in TypeScript) a static type via Static<typeof schema>. A production data layer
// can keep its schemas in JSON files and validates with TypeBox's Value.Check in the same way.
import { Type } from "@sinclair/typebox";

// Reusable pieces
export const Viewport = Type.Object({ width: Type.Integer({ minimum: 1 }), height: Type.Integer({ minimum: 1 }) });
export const Currency = Type.Union([Type.Literal("USD"), Type.Literal("EUR"), Type.Literal("CAD")]);
export const Sha256Hex = Type.String({ pattern: "^[0-9a-f]{64}$" });

// Customer data: hashed, never raw PII. Fields are OPTIONAL and non-nullable: "unknown" means the key
// is absent, not null. (Compare the production bug in the README case study: nulls pushed into
// string-typed fields failed validation and dropped the whole event.)
export const CustomerData = Type.Object({
  customerId: Type.Optional(Type.Integer({ minimum: 1 })),
  hashedEmail: Type.Optional(Sha256Hex),
  hashedGivenName: Type.Optional(Sha256Hex),
  hashedFamilyName: Type.Optional(Sha256Hex),
  loggedIn: Type.Boolean(),
});

// Every event shares an envelope
const base = {
  event: Type.String({ minLength: 1 }),
  schemaVersion: Type.Literal(2),
  timestamp: Type.Integer({ minimum: 0 }),
  sessionId: Type.String({ minLength: 8 }),
  pageType: Type.Union([Type.Literal("home"), Type.Literal("catalog"), Type.Literal("product"), Type.Literal("cart"), Type.Literal("order"), Type.Literal("account"), Type.Literal("other")]),
};

export const PageView = Type.Object({
  ...base,
  event: Type.Literal("pageView"),
  page: Type.String({ minLength: 1 }),
  title: Type.String(),
  referrer: Type.Optional(Type.String()),
  viewport: Viewport,
  customerData: CustomerData,
}, { additionalProperties: false, $id: "pageView" });

export const ProductView = Type.Object({
  ...base,
  event: Type.Literal("productView"),
  sku: Type.String({ pattern: "^[0-9]{6,12}$" }),
  price: Type.Number({ minimum: 0 }),
  currency: Currency,
  inStock: Type.Boolean(),
}, { additionalProperties: false, $id: "productView" });

export const AddToCart = Type.Object({
  ...base,
  event: Type.Literal("addToCart"),
  sku: Type.String({ pattern: "^[0-9]{6,12}$" }),
  price: Type.Number({ minimum: 0 }),
  currency: Currency,
  quantity: Type.Integer({ minimum: 1, maximum: 10, default: 1 }),
  source: Type.Union([Type.Literal("product"), Type.Literal("catalog"), Type.Literal("recommendations")]),
}, { additionalProperties: false, $id: "addToCart" });

export const WebVital = Type.Object({
  ...base,
  event: Type.Literal("webVital"),
  name: Type.Union([Type.Literal("LCP"), Type.Literal("CLS"), Type.Literal("INP"), Type.Literal("TTFB")]),
  value: Type.Number({ minimum: 0 }),
  rating: Type.Union([Type.Literal("good"), Type.Literal("needs-improvement"), Type.Literal("poor")]),
}, { additionalProperties: false, $id: "webVital" });

export const schemas = { pageView: PageView, productView: ProductView, addToCart: AddToCart, webVital: WebVital };
