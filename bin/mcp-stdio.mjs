#!/usr/bin/env node

import readline from "node:readline";

const ENDPOINT = process.env.SEARCHANYTHING_MCP_URL || "https://searchanything-web.vercel.app/api/mcp";
const API_KEY = process.env.SEARCHANYTHING_API_KEY || "";

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON" } }) + "\n"
    );
    return;
  }

  try {
    const headers = { "Content-Type": "application/json" };
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(req),
    });

    if (res.status === 202 || res.status === 204) {
      return;
    }

    const text = await res.text();
    if (text) {
      process.stdout.write(text + "\n");
    }
  } catch (err) {
    if (req.id !== undefined) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: req.id,
          error: {
            code: -32000,
            message: err instanceof Error ? err.message : "Remote MCP bridge error",
          },
        }) + "\n"
      );
    }
  }
});
