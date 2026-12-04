#!/usr/bin/env node

const ENDPOINT = process.env.SEARCHANYTHING_MCP_URL || "https://searchanything-web.vercel.app/api/mcp";
const API_KEY = process.env.SEARCHANYTHING_API_KEY || "";

function printHelp() {
  console.log(`searchanything-mcp (CLI)

Usage:
  searchanything enrich <domain> [--force-live] [--verbose]
  searchanything preflight <email_or_domain...>
  searchanything mx <domain>
  searchanything tools

Environment:
  SEARCHANYTHING_API_KEY   Optional for rate-limited demo; get a free key (50 domains) at https://searchanything-web.vercel.app/login
  SEARCHANYTHING_MCP_URL   Override endpoint (default: ${ENDPOINT})
`);
}

async function callRpc(method, params) {
  const headers = { "Content-Type": "application/json" };
  if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function main() {
  const [, , cmd, ...rest] = process.argv;

  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
    printHelp();
    process.exit(0);
  }

  try {
    if (cmd === "tools") {
      const data = await callRpc("tools/list");
      console.log(JSON.stringify(data.result?.tools || data, null, 2));
      return;
    }

    if (cmd === "enrich") {
      const domain = rest.find((a) => !a.startsWith("--"));
      if (!domain) {
        console.error("Error: Missing <domain>. Example: searchanything enrich stripe.com");
        process.exit(1);
      }
      const data = await callRpc("tools/call", {
        name: "enrich_company_domain",
        arguments: {
          domain,
          force_live: rest.includes("--force-live"),
          verbose: rest.includes("--verbose"),
        },
      });
      const text = data.result?.content?.[0]?.text;
      console.log(text ? JSON.stringify(JSON.parse(text), null, 2) : JSON.stringify(data, null, 2));
      if (data.result?.isError) process.exit(1);
      return;
    }

    if (cmd === "preflight") {
      const targets = rest.filter((a) => !a.startsWith("--"));
      if (targets.length === 0) {
        console.error("Error: Provide 1-20 emails or domains. Example: searchanything preflight sales@stripe.com legal@acme.com");
        process.exit(1);
      }
      const data = await callRpc("tools/call", {
        name: "verify_email_preflight",
        arguments: { targets },
      });
      const text = data.result?.content?.[0]?.text;
      console.log(text ? JSON.stringify(JSON.parse(text), null, 2) : JSON.stringify(data, null, 2));
      if (data.result?.isError) process.exit(1);
      return;
    }

    if (cmd === "mx") {
      const domain = rest[0];
      if (!domain) {
        console.error("Error: Missing <domain>. Example: searchanything mx stripe.com");
        process.exit(1);
      }
      const data = await callRpc("tools/call", {
        name: "check_domain_mx",
        arguments: { domain },
      });
      const text = data.result?.content?.[0]?.text;
      console.log(text ? JSON.stringify(JSON.parse(text), null, 2) : JSON.stringify(data, null, 2));
      if (data.result?.isError) process.exit(1);
      return;
    }

    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
  } catch (err) {
    console.error(`Request failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

main();
