import http from "node:http";
import { formatPrice, slugify } from "@demo/format";

export function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/healthz") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (url.pathname === "/price") {
      const amount = Number(url.searchParams.get("amount"));
      if (!Number.isFinite(amount)) {
        res.writeHead(400, { "content-type": "application/json" });
        return res.end(JSON.stringify({ error: "amount must be a number" }));
      }
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(
        JSON.stringify({
          price: formatPrice(amount),
          slug: slugify(url.searchParams.get("name") ?? ""),
        }),
      );
    }
    res.writeHead(404);
    res.end();
  });
}

// Only listen when run directly (not when imported by tests)
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(`web listening on ${port}`));
}
