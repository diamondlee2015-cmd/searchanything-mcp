# searchanything-mcp

**Zero-dependency Remote MCP Server & CLI for Agent-to-Agent B2B lead enrichment and DoH MX/ESP deliverability checks.**

Built for **Claude Code**, **Cursor**, **n8n**, and autonomous B2B workflows that need verified corporate contact signals without bloated JSON payloads or social-media scraping risks.

## Why Developers & B2B Teams Use It

- **Zero-Install Remote MCP**: Connect directly over Streamable HTTP (`https://searchanything-web.vercel.app/api/mcp`) — or use the included zero-dependency `stdio` bridge for local-only MCP hosts.
- **Token-Lean JSON Output**: Strips null/empty fields and verbose page metadata by default to cut downstream Agent token consumption.
- **3 Deterministic B2B Tools**:
  - `enrich_company_domain` — Public B2B website enrichment (verified emails, WhatsApp/phone fallbacks, DoH MX, ESP gateway, tech stack).
  - `verify_email_preflight` — Pre-flight deliverability & compliance guard for 1–20 emails/domains (blocks `legal@`, `dpo@`, `abuse@`, disposable domains, and no-MX targets; flags Mimecast/Proofpoint SEGs).
  - `check_domain_mx` — Fast DoH DNS/MX, SPF, DMARC & ESP strictness lookup with zero HTML scraping.
- **Fair Metering**: Zero credits charged when a target domain is unreachable or returns no actionable contact signals.

## Compliance & Risk Guardrails

- **Public Company Websites Only**: Hard blocklist rejects personal social-media and messaging domains (`x.com`, `twitter.com`, `linkedin.com`, `facebook.com`, `instagram.com`, `tiktok.com`, `xiaohongshu.com`, etc.) to avoid personal data & anti-scraping litigation exposure (ECPA/CIPA/GDPR).
- **No Personal Social Scraping**: Designed strictly for public corporate websites and business directories.

## Quick Start: Remote MCP (Recommended)

Add to `.cursor/mcp.json`, Claude Code, or your n8n MCP client:

```json
{
  "mcpServers": {
    "searchanything": {
      "url": "https://searchanything-web.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer sa_live_YOUR_API_KEY"
      }
    }
  }
}
```

> Get a free API key (50 verified domains) at [searchanything-web.vercel.app/login](https://searchanything-web.vercel.app/login). Anonymous calls also work with hourly demo rate limits.

## Claude Code & Claude Desktop Setup

### Claude Code (One-Line CLI)

```bash
claude mcp add --transport http searchanything https://searchanything-web.vercel.app/api/mcp \
  --header "Authorization: Bearer sa_live_YOUR_API_KEY"
```

### Claude Desktop (`claude_desktop_config.json`)

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "searchanything": {
      "command": "npx",
      "args": ["-y", "searchanything-mcp"],
      "env": {
        "SEARCHANYTHING_API_KEY": "sa_live_YOUR_API_KEY"
      }
    }
  }
}
```

### Example Agent Workflow Prompts

- **Lead Enrichment**: *"Use `enrich_company_domain` on `shopify.com` and return only the verified B2B contact email, MX deliverability, and ESP provider."*
- **Outbound Pre-Flight**: *"Before sending outreach, run `verify_email_preflight` on `sales@shopify.com`, `legal@shopify.com`, and `test@mailinator.com` and filter out blocked targets."*
- **Zero-Scrape DNS Check**: *"Run `check_domain_mx` on `stripe.com` to verify SPF, DMARC, and whether they use a strict enterprise SEG."*

## Local `stdio` Bridge (Optional)

For MCP hosts that only support local `stdio` transport:

```json
{
  "mcpServers": {
    "searchanything": {
      "command": "npx",
      "args": ["-y", "searchanything-mcp"],
      "env": {
        "SEARCHANYTHING_API_KEY": "sa_live_YOUR_API_KEY"
      }
    }
  }
}
```

## CLI Usage

```bash
# List available Remote MCP tools
npx -y -p searchanything-mcp searchanything tools

# Enrich a public company domain (token-lean JSON)
npx -y -p searchanything-mcp searchanything enrich stripe.com

# Pre-flight deliverability check before outreach
npx -y -p searchanything-mcp searchanything preflight sales@stripe.com legal@acme.com temp@mailinator.com

# Fast DoH MX / SPF / DMARC check
npx -y -p searchanything-mcp searchanything mx stripe.com
```

## Error Codes & Rate Limits

### Rate Limits & Fair Metering

| Tier | Limit / Quota | Notes |
| --- | --- | --- |
| **Anonymous Demo** (no API key) | **10 requests / hour** per IP | Shared across MCP `tools/call` requests. Tier-2 browser fallback is disabled. |
| **Free API Key** | **50 domains** | Sign up at `https://searchanything-web.vercel.app/login`. |
| **Credit Metering (`tools/call`)** | `enrich_company_domain`: 1 credit *only when signal is found*<br>`verify_email_preflight`: `ceil(targets / 10)` credits<br>`check_domain_mx`: 0 credits | Empty/no-signal enrichments cost 0 credits. |

### MCP Tool Error Codes (`isError: true`)

When a tool call fails, the MCP server returns `isError: true` with a JSON payload `{ "error": "...", "code": "..." }`:

| Code | Meaning | Resolution |
| --- | --- | --- |
| `AUTH_INVALID` | Invalid or malformed `SEARCHANYTHING_API_KEY` | Verify your `sa_live_...` key in `Authorization: Bearer` or `SEARCHANYTHING_API_KEY`. |
| `ANON_RATE_LIMIT` | Anonymous demo limit reached (10 req/hr) | Set `SEARCHANYTHING_API_KEY` (free 50-domain key at `/login`) or wait for the 1-hour window to reset. |
| `QUOTA_EXCEEDED` | Account domain quota exhausted | Top up with a Prepaid Pack or upgrade at `/pricing`. |
| `INVALID_ARGS` | Missing or invalid `domain` / `targets` (1–20 items) | Check required parameters against `tools/list` schema. |
| `UNKNOWN_TOOL` | Unsupported tool name | Use `enrich_company_domain`, `verify_email_preflight`, or `check_domain_mx`. |
| `TOOL_ERROR` | Target rejected or upstream failure | Returned for blocked personal social-media domains, private/SSRF IPs, or 10s live-fetch timeouts. |

### JSON-RPC Transport Errors

- `-32700` (HTTP `400`): Invalid JSON request body.
- `-32601` (HTTP `200`): Unsupported JSON-RPC method (supported: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`).

### `verify_email_preflight` Verdict Codes

- `SAFE_TO_SEND` (`safe: true`): Valid MX and no high-risk role or disposable flag.
- `THROTTLE_ENTERPRISE_GATEWAY` (`safe: true`): Protected by strict enterprise SEG (e.g., Mimecast/Proofpoint); throttle send rate.
- `BLOCK_HIGH_RISK_ROLE` (`safe: false`): High-risk role prefix (`legal@`, `dpo@`, `abuse@`, `noreply@`, etc.).
- `BLOCK_DISPOSABLE_OR_PARKED` (`safe: false`): Disposable email provider or parked DNS.
- `BLOCK_INVALID_OR_NO_MX` (`safe: false`): Invalid syntax or domain has no deliverable MX records.

## Disclaimer

Live web enrichment and DNS/MX checks depend on public source availability and query scope. Results are provided "as is" without guarantee of specific lead volume, deliverability, or commercial outcomes. See [Terms of Service](https://searchanything-web.vercel.app/terms).

## License

MIT
