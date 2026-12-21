#!/usr/bin/env node
/**
 * Intermittor (Intermittents du Spectacle — Annexes 8 & 10) — Open-Source MCP Stdio Server & Remote Bridge.
 * Zero external runtime dependencies (Node.js >= 20 ESM).
 * Docs: https://intermittor.fr/mcp/
 */
import readline from "node:readline";

function safeHttpsUrl(raw, fallback) {
  try {
    const u = new URL(raw || fallback);
    if (u.protocol !== "https:") throw new Error("Only https:// endpoints are allowed");
    return u.toString();
  } catch {
    return fallback;
  }
}

const SERVER_INFO = { name: "intermittor-mcp", version: "1.0.0" };
const REMOTE_MCP_URL = safeHttpsUrl(process.env.INTERMITTOR_MCP_URL, "https://mcp.intermittor.fr/mcp");

const TOOLS = [
  {
    name: "intermittor_info",
    description:
      "Fetch live public Intermittor metadata, supported API scopes, pricing, and OpenAPI/MCP links from intermittor.fr.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "intermittor_public_tools",
    description:
      "Fetch the directory of free zero-signup French intermittent du spectacle web calculators from intermittor.fr/api/v1/tools.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "intermittent_507h_check",
    description:
      "Compute total intermittent du spectacle hours (1 cachet = 12 hours under France Travail Annexes 8 & 10) and remaining hours to reach the 507-hour threshold.",
    inputSchema: {
      type: "object",
      properties: {
        hours: { type: "number", minimum: 0, default: 0, description: "Declared hourly contracts (heures)." },
        cachets: { type: "integer", minimum: 0, default: 0, description: "Declared cachets (12h per cachet)." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "intermittor_remote_mcp",
    description:
      "Forward a tool call to the authenticated remote Intermittor Streamable HTTP MCP endpoint (requires INTERMITTOR_API_KEY env var).",
    inputSchema: {
      type: "object",
      properties: {
        tool_name: { type: "string", description: "Remote Intermittor MCP tool name to invoke." },
        arguments: { type: "object", description: "JSON arguments for the remote tool.", default: {} },
      },
      required: ["tool_name"],
      additionalProperties: false,
    },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === "intermittor_info") {
    const res = await fetch("https://intermittor.fr/api/v1/info", {
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "intermittor-mcp/1.0.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching intermittor.fr/api/v1/info`);
    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }

  if (name === "intermittor_public_tools") {
    const res = await fetch("https://intermittor.fr/api/v1/tools", {
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "intermittor-mcp/1.0.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching intermittor.fr/api/v1/tools`);
    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }

  if (name === "intermittent_507h_check") {
    const hours = Number(args.hours ?? 0);
    const cachets = Number(args.cachets ?? 0);
    const cachetHours = cachets * 12;
    const totalHours = Number((hours + cachetHours).toFixed(2));
    const remaining = Number(Math.max(0, 507 - totalHours).toFixed(2));
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              declared_hours: hours,
              declared_cachets: cachets,
              cachets_as_hours: cachetHours,
              total_hours: totalHours,
              threshold_hours: 507,
              remaining_hours: remaining,
              eligible_507h: totalHours >= 507,
              simulator_url: "https://intermittor.fr/calculateur-507h/",
            },
            null,
            2
          ),
        },
      ],
    };
  }

  if (name === "intermittor_remote_mcp") {
    const apiKey = process.env.INTERMITTOR_API_KEY;
    if (!apiKey) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: "INTERMITTOR_API_KEY is not set. Generate a personal bearer token (csc_...) in Intermittor API Access per https://intermittor.fr/mcp/.",
          },
        ],
      };
    }
    const res = await fetch(REMOTE_MCP_URL, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: args.tool_name, arguments: args.arguments || {} },
      }),
    });
    const text = await res.text();
    return {
      isError: !res.ok,
      content: [{ type: "text", text }],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === "notifications/initialized" || id === undefined) return;

  try {
    if (method === "initialize") {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params?.protocolVersion || "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
    } else if (method === "ping") {
      send({ jsonrpc: "2.0", id, result: {} });
    } else if (method === "tools/list") {
      send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    } else if (method === "tools/call") {
      const result = await handleToolCall(params?.name, params?.arguments || {});
      send({ jsonrpc: "2.0", id, result });
    } else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
    });
  }
});
