# AX Buying Oracles MCP Server (`ax-buying-oracles-mcp`)

Zero-auth, read-only Model Context Protocol (MCP) server exposing deterministic, primary-source verified product specs, certifications, and calculators backed live by:

- **[WaterCertIndex](https://watercertindex.com)** — 20 audited water filtration systems with NSF/ANSI/WQA/IAPMO registry verification (standards 42, 53, 58, 401, P473), strict PFAS certification filtering (excluding SGS/internal-lab `tested_only` marketing traps), and 3-year OEM filter Total Cost of Ownership (TCO).
- **[StipendFit](https://stipendfit.com)** — 25 audited standing desks, ergonomic chairs, and monitor arms with BIFMA G1 anthropometric height math, `$500`–`$2,000` corporate WFH stipend bundle optimization, and hardware-trap auditing (petite `<5'4"` traps, `45"+` tall wobble, Secretlab MAGNUS Pro 10.5cm clamp traps, and Herman Miller Aeron A/B/C fixed seat depth).

**No API keys. No sign-up. Zero scraping.** Every tool calls our live, deterministic JSON APIs (`https://watercertindex.com/api/v1/query` and `https://stipendfit.com/api/v1/query`).

---

## Exposed Tools

| Tool | Live Data Source | Purpose |
| :--- | :--- | :--- |
| `query_water_filters` | [watercertindex.com](https://watercertindex.com) | Filter 20 audited water filters by NSF/ANSI standard (`42`, `53`, `58`, `401`, `P473`), strict `pfas_certified`, form factor, and max 3-year OEM TCO. |
| `compare_water_tco` | [watercertindex.com](https://watercertindex.com) | Compute deterministic 36-month (or custom horizon) OEM filter replacement TCO and third-party `certified` vs `tested_only` certification scope breakdown for specific slugs. |
| `find_wfh_stipend_bundle` | [stipendfit.com](https://stipendfit.com) | Rank anthropometrically valid standing desk + ergonomic chair (+ optional clamp-compatible monitor arm) bundles for exact user height (`54"`–`84"`), weight (`lbs`), and corporate WFH stipend cap (`$500`–`$2,000`). |
| `check_ergonomic_fit` | [stipendfit.com](https://stipendfit.com) | Audit specific desk, chair, and monitor arm slugs for BIFMA G1 petite (`<5'4"`) traps, `45"+` tall wobble, Secretlab MAGNUS Pro 10.5cm cable-tray clamp traps, and Aeron A/B/C fixed seat depth. |

---

## Quick Start (1-Command `npx`)

```bash
npx -y ax-buying-oracles-mcp
```

Or run locally from this directory:

```bash
npm install
npm start
```

---

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "ax-buying-oracles": {
      "command": "npx",
      "args": ["-y", "ax-buying-oracles-mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "ax-buying-oracles": {
      "command": "npx",
      "args": ["-y", "ax-buying-oracles-mcp"]
    }
  }
}
```

### Antigravity (`mcp_config.json`)

```json
{
  "mcpServers": {
    "ax-buying-oracles": {
      "command": "npx",
      "args": ["-y", "ax-buying-oracles-mcp"]
    }
  }
}
```

### Local Development Config (Before npm Publish)

```json
{
  "mcpServers": {
    "ax-buying-oracles": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/index.mjs"]
    }
  }
}
```

---

## Automated Live Verification

Run the end-to-end stdio MCP smoke test against both live production APIs:

```bash
npm test
```

---

## Canonical Web & Machine-Readable Endpoints

- **WaterCertIndex:** [https://watercertindex.com](https://watercertindex.com) · [llms.txt](https://watercertindex.com/llms.txt) · [OpenAPI 3.1](https://watercertindex.com/openapi.json) · [Live JSON API](https://watercertindex.com/api/v1/query)
- **StipendFit:** [https://stipendfit.com](https://stipendfit.com) · [llms.txt](https://stipendfit.com/llms.txt) · [OpenAPI 3.1](https://stipendfit.com/openapi.json) · [Live JSON API](https://stipendfit.com/api/v1/query)

Published by **SpecVerify Media** · MIT License.
