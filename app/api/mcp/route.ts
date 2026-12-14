import { timingSafeEqual } from "node:crypto";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { campaignServer } from "@/lib/campaign-mcp";

export const runtime = "nodejs";

// Stateless Streamable HTTP. No cookie authentication or browser clients.
export async function POST(request: Request) {
  const token = process.env.LEILON_MCP_TOKEN;
  if (!token || token.trim().length < 32) return new Response(null, { status: 503 });
  if (request.headers.has("origin")) return new Response(null, { status: 403 });
  const expected = Buffer.from(`Bearer ${token}`);
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  if (provided.length !== expected.length || !timingSafeEqual(expected, provided)) {
    return new Response(null, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  const server = campaignServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
