import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index.js";

const executionContext = {
  waitUntil() {},
  passThroughOnException() {},
};

afterEach(() => vi.restoreAllMocks());

function request(path, method = "POST", body, headers = {}) {
  return new Request(`https://worker.test${path}`, {
    method,
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function sendMcp(message, method = message.method) {
  return worker.fetch(
    request("/mcp", "POST", message, {
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": method,
    }),
    {},
    executionContext,
  );
}

async function readRpcResponse(response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const text = await response.text();
    const data = text.match(/^data: (.+)$/m)?.[1];
    if (!data) throw new Error(`MCP event stream had no data: ${text}`);
    return JSON.parse(data);
  }
  return response.json();
}

describe("MCP Worker route", () => {
  it("does not expose any path other than /mcp", async () => {
    const response = await worker.fetch(
      request("/webhook"),
      {},
      executionContext,
    );

    expect(response.status).toBe(404);
  });

  it("rejects an Origin that is not explicitly allowed", async () => {
    const response = await worker.fetch(
      request("/mcp", "POST", { jsonrpc: "2.0", id: 1, method: "ping" }, {
        origin: "https://untrusted.example",
      }),
      {},
      executionContext,
    );

    expect(response.status).toBe(403);
  });

  it("accepts an exact configured Origin", async () => {
    const response = await worker.fetch(
      request("/mcp", "POST", {
        jsonrpc: "2.0",
        id: 1,
        method: "server/discover",
        params: {
          _meta: {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": {
              name: "local-test-client",
              version: "1.0.0",
            },
          },
        },
      }, {
        origin: "https://claude-client.example.test",
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "server/discover",
      }),
      { MCP_ALLOWED_ORIGINS: "https://claude-client.example.test" },
      executionContext,
    );

    expect(response.status).toBe(200);
  });

  it("accepts POST only on /mcp", async () => {
    const response = await worker.fetch(
      request("/mcp", "GET"),
      {},
      executionContext,
    );

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it("rejects an oversized body before protocol parsing", async () => {
    const response = await worker.fetch(
      request("/mcp", "POST", { padding: "x".repeat(65 * 1024) }),
      {},
      executionContext,
    );

    expect(response.status).toBe(413);
  });

  it("serves stateless MCP discovery with no tools registered", async () => {
    const response = await sendMcp(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "server/discover",
        params: {
          _meta: {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": {
              name: "local-test-client",
              version: "1.0.0",
            },
          },
        },
      },
    );

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(
      payload.result._meta["io.modelcontextprotocol/serverInfo"].name,
    ).toBe("usako-housework-mcp");
    expect(payload.result.supportedVersions).toContain("2026-07-28");
    expect(payload.result.capabilities).not.toHaveProperty("tools");
  });

  it("supports legacy initialize and ping", async () => {
    const initialize = await worker.fetch(
      request("/mcp", "POST", {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "legacy-test-client", version: "1.0.0" },
        },
      }),
      {},
      executionContext,
    );
    expect(initialize.status).toBe(200);
    expect((await readRpcResponse(initialize)).result.serverInfo.name).toBe(
      "usako-housework-mcp",
    );

    const ping = await worker.fetch(
      request("/mcp", "POST", {
        jsonrpc: "2.0",
        id: 2,
        method: "ping",
      }, { "MCP-Protocol-Version": "2025-11-25" }),
      {},
      executionContext,
    );
    expect(ping.status).toBe(200);
    expect((await readRpcResponse(ping)).result).toEqual({});
  });

  it("rejects malformed JSON as an MCP parse error", async () => {
    const response = await worker.fetch(
      new Request("https://worker.test/mcp", {
        method: "POST",
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
        },
        body: "{invalid",
      }),
      {},
      executionContext,
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe(-32700);
  });

  it("rejects protocol versions outside the supported compatibility window", async () => {
    const response = await worker.fetch(
      request(
        "/mcp",
        "POST",
        { jsonrpc: "2.0", id: 5, method: "ping" },
        { "MCP-Protocol-Version": "2099-01-01" },
      ),
      {},
      executionContext,
    );

    expect(response.status).toBe(400);
    const payload = await response.json();
    expect(payload.error.code).toBe(-32022);
    expect(payload.error.data).toEqual({
      supported: ["2025-11-25", "2026-07-28"],
      requested: "2099-01-01",
    });
  });

  it("bounds streamed request bodies without relying on Content-Length", async () => {
    const response = await worker.fetch(
      new Request("https://worker.test/mcp", {
        method: "POST",
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
        },
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(65 * 1024));
            controller.close();
          },
        }),
        duplex: "half",
      }),
      {},
      executionContext,
    );

    expect(response.status).toBe(413);
  });

  it("does not log request bodies or authorization values", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const privateValue = "private-mcp-test-value";
    const response = await worker.fetch(
      request("/mcp", "POST", {
        jsonrpc: "2.0",
        id: 4,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: privateValue, version: "1" },
        },
      }, { authorization: `Bearer ${privateValue}` }),
      {},
      executionContext,
    );
    await response.text();

    expect(response.status).toBe(200);
    for (const spy of [log, info, warn, error]) {
      expect(spy.mock.calls.flat().join(" ")).not.toContain(privateValue);
    }
  });
});
