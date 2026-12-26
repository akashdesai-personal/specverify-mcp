# SpecVerify MCP (`specverify-mcp`)

Zero-auth, read-only Model Context Protocol (MCP) server exposing deterministic, primary-source verified product specs, certifications, and calculators backed live by:

- **[WaterCertIndex](https://watercertindex.com)** — 20 audited water filtration systems with NSF/ANSI/WQA/IAPMO registry verification (standards 42, 53, 58, 401, P473), strict PFAS certification filtering (excluding SGS/internal-lab `tested_only` marketing traps), and 3-year OEM filter Total Cost of Ownership (TCO).
- **[StipendFit](https://stipendfit.com)** — 35 audited standing desks, ergonomic chairs, and monitor arms with BIFMA G1 anthropometric height math, `$500`–`$2,000` corporate WFH stipend bundle optimization (IRS Accountable Plan vs Taxable LSA, `portal` receipt-compliance routing, and single-vendor invoice filtering), and hardware-trap auditing (petite `<5'4"` traps, `45"+` tall wobble, Secretlab MAGNUS Pro/XL 10.5cm clamp traps, and Herman Miller Aeron A/B/C fixed seat depth).
- **[STR Permit Index](https://strpermitindex.com)** — 83 primary-source verified US short-term rental jurisdictions (plus 38 head-to-head `/vs/` boundary comparisons) with `.gov` ordinance citations, permit caps, waitlists, transferability, TOT taxes, official waitlist/zoning map link-outs, and live US Census TIGER/Line boundary resolution.
- **[SpecVerify FIPS](https://fips.specverify.dev)** — 27 primary-source-verified enterprise SaaS, Cloud, and AI vendors audited for FedRAMP authorization, NIST CMVP FIPS 140-3 (post-Sept 21, 2026 FIPS 140-2 sunset risk), GovRAMP, and HIPAA BAA minimum tiers, plus searchable access to all 652 official FedRAMP Marketplace products.
- **[SpecVerify Codes](https://codes.specverify.dev)** — 25 major US cities/counties plus all 50 US state + DC building code baselines (IBC, IRC, IECC, NEC), AHJ portals, NREL SolarAPP+ eligibility, late-2026/Jan-2027 transition cutoffs, and local amendment traps.
- **[CA ADU Permit Index](https://adu.specverify.dev)** — 42 primary-source verified California cities and unincorporated counties audited against active Gov. Code §§ 66310–66342 (SB 1211, AB 2533, AB 1033 separate-sale opt-ins, AB 1332 preapproved plans, Coastal/WUI overlays) with live US Census TIGER/Line boundary verification.

**No API keys. No sign-up. Zero scraping.** Every tool calls live, deterministic JSON APIs (`https://watercertindex.com/api/v1/query`, `https://stipendfit.com/api/v1/query`, `https://strpermitindex.com/api/v1/{query,check,compare,resolve-address}`, `https://fips.specverify.dev/{api/v1/solve,api/v1/compare,api/v1/diff,fedramp}`, `https://codes.specverify.dev/{api/v1/solve,api/v1/compare,api/v1/address,city/:slug}`, and `https://adu.specverify.dev/api/v1/{query,check,resolve-address,compare}`).

---

## Exposed Tools (24 Tools Across 6 Domains)

| Tool | Live Data Source | Purpose |
| :--- | :--- | :--- |
| `query_water_filters` | [watercertindex.com](https://watercertindex.com) | Filter 20 audited water filters by NSF/ANSI standard (`42`, `53`, `58`, `401`, `P473`), strict `pfas_certified`, form factor, and max 3-year OEM TCO. |
| `compare_water_tco` | [watercertindex.com](https://watercertindex.com) | Compute deterministic 36-month (or custom horizon) OEM filter replacement TCO and third-party `certified` vs `tested_only` certification scope breakdown for specific slugs. |
| `find_wfh_stipend_bundle` | [stipendfit.com](https://stipendfit.com) | Rank anthropometrically valid standing desk + ergonomic chair (+ optional clamp-compatible monitor arm) bundles for exact user height (`54"`–`84"`), weight (`lbs`), corporate WFH stipend cap (`$500`–`$2,000`), and `portal` / `single_vendor_only` receipt compliance. |
| `check_ergonomic_fit` | [stipendfit.com](https://stipendfit.com) | Audit specific desk, chair, and monitor arm slugs for BIFMA G1 petite (`<5'4"`) traps, `45"+` tall wobble, Secretlab MAGNUS Pro/XL 10.5cm cable-tray clamp traps, and Aeron A/B/C fixed seat depth. |
| `solve_stipend_bundle` | [stipendfit.com](https://stipendfit.com) | Single-round-trip WFH stipend solver (`GET /api/v1/solve`) encoding IRS Accountable Plan vs Taxable LSA math, `portal` receipt compliance (`benepass`/`forma`/`compt`/`navia`/`expensify`), state sales tax, Truemed HSA/FSA guardrails, and hardware collision auto-injections. |
| `compare_skus_diff` | [watercertindex.com](https://watercertindex.com) / [stipendfit.com](https://stipendfit.com) | Token-lean batch SKU delta diff (`POST /api/v1/compare`) returning only differing fields (`delta_table`) + provenance stamps for 2–5 `water-air` or `wfh-ergonomics` slugs. |
| `list_str_markets` | [strpermitindex.com](https://strpermitindex.com) | Filter 83 verified US STR jurisdictions by state, region, authority type (`incorporated_city`, `mcd_town`, `unincorporated_county`), investor legality, permit transferability, and max TOT tax. |
| `get_str_jurisdiction` | [strpermitindex.com](https://strpermitindex.com) | Fetch the complete primary-source STR ordinance dossier, permit cap, waitlist status, and `.gov` citation for a jurisdiction slug. |
| `resolve_str_address` | [strpermitindex.com](https://strpermitindex.com) | Resolve a US street address (or `lat`/`lon` coordinates) via US Census TIGER/Line boundaries to its exact governing STR jurisdiction and matched ordinance rules. |
| `compare_str_markets` | [strpermitindex.com](https://strpermitindex.com) | Compare two neighboring US STR jurisdictions (e.g., incorporated city vs unincorporated county) side-by-side. |
| `check_str_verdict` | [strpermitindex.com](https://strpermitindex.com) | Single-round-trip compact Atomic Verdict (`GET /api/v1/check?format=compact`) by jurisdiction `slug` or US street `address` returning `verdict`, `deal_killers`, `disqualified_with_reason`, and official waitlist/zoning map URLs. |
| `batch_compare_str_markets` | [strpermitindex.com](https://strpermitindex.com) | Batch-compare 2 to 5 candidate US STR market slugs (`POST /api/v1/compare`) in a single call for a compact side-by-side regulatory delta table. |
| `fips_solve_requirements` | [fips.specverify.dev](https://fips.specverify.dev) | Single-round-trip compliance solver (`GET /api/v1/solve`) across 27 enterprise vendors for FedRAMP, FIPS 140-3, GovRAMP, and HIPAA BAA tiers with `disqualified_with_reason`. |
| `fips_compare_vendors` | [fips.specverify.dev](https://fips.specverify.dev) | Side-by-side delta comparison (`POST /api/v1/compare`) for 2 to 5 enterprise SaaS/Cloud/AI vendor slugs. |
| `fips_search_fedramp` | [fips.specverify.dev](https://fips.specverify.dev) | Search all 652 official FedRAMP Marketplace products (`GET /fedramp` with `Accept: application/json`) by CSP/CSO/ID, status, impact level, and service model. |
| `fips_get_changelog` | [fips.specverify.dev](https://fips.specverify.dev) | Nightly FedRAMP Marketplace diff ledger (`GET /api/v1/diff`). |
| `codes_solve_project` | [codes.specverify.dev](https://codes.specverify.dev) | Single-round-trip US building code & AHJ solver (`GET /api/v1/solve`) returning active IBC/IRC/IECC/NEC editions, SolarAPP+ eligibility, and local amendment traps. |
| `codes_lookup_city` | [codes.specverify.dev](https://codes.specverify.dev) | Look up the complete verified building code profile (`GET /city/:slug` with `Accept: application/json`) for one of 25 major US cities/counties. |
| `codes_compare_cities` | [codes.specverify.dev](https://codes.specverify.dev) | Batch-compare 2 to 5 major US city/county building code jurisdictions (`POST /api/v1/compare`) with delta-only rows. |
| `codes_lookup_address` | [codes.specverify.dev](https://codes.specverify.dev) | Resolve any US street address across 30,467+ FEMA BCAT jurisdictions (`GET /api/v1/address`) with Ed25519 attestation. |
| `adu_query_jurisdictions` | [adu.specverify.dev](https://adu.specverify.dev) | Filter 42 verified California ADU cities and counties (`GET /api/v1/query`) by county, region, AB 1033 separate-sale opt-in, Coastal Zone, and AB 1332 preapproved plans. |
| `adu_check_verdict` | [adu.specverify.dev](https://adu.specverify.dev) | Single-call California ADU Atomic Verdict (`GET /api/v1/check?format=compact`) by slug, fuzzy city, or address with deal-killers, max sq ft/height, and Gov. Code §§ 66310–66342 rules. |
| `adu_resolve_address` | [adu.specverify.dev](https://adu.specverify.dev) | Resolve a California street address or lat/lon via US Census TIGER/Line (`GET /api/v1/resolve-address`) to distinguish incorporated cities from unincorporated counties. |
| `adu_compare_jurisdictions` | [adu.specverify.dev](https://adu.specverify.dev) | Batch-compare 2 to 5 California ADU jurisdictions side-by-side (`POST /api/v1/compare`) on max sq ft, height, AB 1033, deal-killers, and permit fees. |

---

## Quick Start (Zero-Auth `npx`)

Zero API keys, zero environment variables, and zero sign-up required—run directly over stdio:

```bash
npx -y specverify-mcp
```

Or run locally from source:

```bash
git clone https://github.com/akashdesai-personal/specverify-mcp.git
cd specverify-mcp
npm install
npm start
```

---

## Agent Skill Installation

This repository ships a standard Agent Skill at [`skills/specverify/SKILL.md`](skills/specverify/SKILL.md) that helps AI coding and research agents route to the right zero-auth `specverify-mcp` tools across all 6 verticals.

### Install via `npx skills` (Claude Code, Cursor, Codex, Antigravity, etc.)

```bash
npx skills add akashdesai-personal/specverify-mcp
```

### Manual Installation

Copy `skills/specverify/SKILL.md` into your client's skills directory:

- **Claude Code:** `.claude/skills/specverify/SKILL.md` (or `~/.claude/skills/specverify/SKILL.md`)
- **Cursor:** `.cursor/skills/specverify/SKILL.md`
- **Codex / generic Agent Skills:** `.agents/skills/specverify/SKILL.md`
- **Antigravity:** `~/.gemini/antigravity/skills/specverify/SKILL.md`

---

## Reference Agents & Examples

See **[specverify-examples](https://github.com/akashdesai-personal/specverify-examples)** for runnable reference agents and framework starter integrations built on top of `specverify-mcp` and the SpecVerify JSON APIs.

---

## Client Configuration (Zero-Auth)

No `env` block, API keys, or tokens are required for any MCP client.

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "specverify": {
      "command": "npx",
      "args": ["-y", "specverify-mcp"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add specverify -- npx -y specverify-mcp
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "specverify": {
      "command": "npx",
      "args": ["-y", "specverify-mcp"]
    }
  }
}
```

### Antigravity (`mcp_config.json`)

```json
{
  "mcpServers": {
    "specverify": {
      "command": "npx",
      "args": ["-y", "specverify-mcp"]
    }
  }
}
```

### Local Development Config

```json
{
  "mcpServers": {
    "specverify": {
      "command": "node",
      "args": ["/absolute/path/to/specverify-mcp/index.mjs"]
    }
  }
}
```

---

## Verification

Run syntax checks, unit tests (header attribution + registry metadata parity), and end-to-end live stdio MCP tests:

```bash
npm run typecheck && npm test
```

---

## Canonical Web & Machine-Readable Endpoints

- **WaterCertIndex:** [https://watercertindex.com](https://watercertindex.com) · [llms.txt](https://watercertindex.com/llms.txt) · [OpenAPI 3.1](https://watercertindex.com/openapi.json) · [Live JSON API](https://watercertindex.com/api/v1/query)
- **StipendFit:** [https://stipendfit.com](https://stipendfit.com) · [llms.txt](https://stipendfit.com/llms.txt) · [OpenAPI 3.1](https://stipendfit.com/openapi.json) · [Live JSON API](https://stipendfit.com/api/v1/query) · [Remote MCP](https://stipendfit.com/mcp)
- **STR Permit Index:** [https://strpermitindex.com](https://strpermitindex.com) · [llms.txt](https://strpermitindex.com/llms.txt) · [OpenAPI 3.1](https://strpermitindex.com/openapi.json) · [Live JSON API](https://strpermitindex.com/api/v1/query)
- **SpecVerify FIPS:** [https://fips.specverify.dev](https://fips.specverify.dev) · [llms.txt](https://fips.specverify.dev/llms.txt) · [OpenAPI 3.1](https://fips.specverify.dev/openapi.json) · [Live JSON API](https://fips.specverify.dev/api/v1/solve) · [Remote MCP](https://fips.specverify.dev/mcp)
- **SpecVerify Codes:** [https://codes.specverify.dev](https://codes.specverify.dev) · [llms.txt](https://codes.specverify.dev/llms.txt) · [OpenAPI 3.1](https://codes.specverify.dev/openapi.json) · [Live JSON API](https://codes.specverify.dev/api/v1/solve) · [Remote MCP](https://codes.specverify.dev/mcp)
- **CA ADU Permit Index:** [https://adu.specverify.dev](https://adu.specverify.dev) · [llms.txt](https://adu.specverify.dev/llms.txt) · [OpenAPI 3.1](https://adu.specverify.dev/openapi.json) · [Live JSON API](https://adu.specverify.dev/api/v1/query) · [Remote MCP](https://adu.specverify.dev/mcp)

Published by **SpecVerify Media** · MIT License.
