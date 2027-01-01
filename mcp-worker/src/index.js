import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";

const MAX_REQUEST_BYTES = 64 * 1024;
const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2025-11-25", "2026-07-28"]);

function createServer() {
  return new McpServer({
    name: "usako-housework-mcp",
    version: "0.1.0",
  });
}

const handleMcp = createMcpHandler(createServer, {
  route: "/mcp",
  legacy: "stateless",
  responseMode: "json",
});

function emptyExecutionContext() {
  return {
    waitUntil() {},
    passThroughOnException() {},
  };
}

export default {
  async fetch(request, env, ctx = emptyExecutionContext()) {
    const url = new URL(request.url);

    if (url.pathname !== "/mcp") {
      return new Response("Not Found", { status: 404 });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    }

    const protocolVersion = request.headers.get("MCP-Protocol-Version");
    if (protocolVersion && !SUPPORTED_PROTOCOL_VERSIONS.has(protocolVersion)) {
      return new Response("Unsupported MCP protocol version", { status: 400 });
    }

    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      return new Response("Request Too Large", { status: 413 });
    }

    const body = await request.clone().arrayBuffer();
    if (body.byteLength > MAX_REQUEST_BYTES) {
      return new Response("Request Too Large", { status: 413 });
    }

    return handleMcp(request, env, ctx);
  },
};
