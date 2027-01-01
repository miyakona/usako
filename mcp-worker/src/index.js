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
  // The outer Worker handler applies an exact Origin allowlist from env.
  allowedOriginHostnames: "*",
  legacy: "stateless",
  responseMode: "json",
});

async function readBoundedBody(request) {
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_REQUEST_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function isAllowedOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const allowedOrigins = String(env?.MCP_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return allowedOrigins.includes(origin);
}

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

    if (!isAllowedOrigin(request, env)) {
      return new Response("Forbidden Origin", { status: 403 });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    }

    const protocolVersion = request.headers.get("MCP-Protocol-Version");
    if (protocolVersion && !SUPPORTED_PROTOCOL_VERSIONS.has(protocolVersion)) {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: {
            code: -32022,
            message: "Unsupported protocol version",
            data: {
              supported: [...SUPPORTED_PROTOCOL_VERSIONS],
              requested: protocolVersion,
            },
          },
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      return new Response("Request Too Large", { status: 413 });
    }

    const body = await readBoundedBody(request);
    if (body === null) {
      return new Response("Request Too Large", { status: 413 });
    }

    return handleMcp(new Request(request, { body }), env, ctx);
  },
};
