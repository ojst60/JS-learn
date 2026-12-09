// A TypeScript file so the TS lint block and `npm run typecheck` have something to check.
export interface PriceResponse {
  price: string;
  slug: string;
}

export function isPriceResponse(value: unknown): value is PriceResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as PriceResponse).price === "string" &&
    typeof (value as PriceResponse).slug === "string"
  );
}
