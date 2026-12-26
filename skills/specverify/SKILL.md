---
name: specverify
description: Query zero-auth, read-only SpecVerify MCP tools for structured verification across six domains: NSF/WQA/IAPMO water filter certifications and 3-year OEM TCO, BIFMA G1 WFH ergonomic stipend bundles, US short-term rental (STR) municipal permits, enterprise FedRAMP/FIPS 140-3/GovRAMP/HIPAA compliance, US building codes (IBC/IRC/IECC/NEC and SolarAPP+), and California ADU ordinances (Gov. Code §§ 66310–66342).
---

# SpecVerify MCP Skill

Use this skill when a user asks for structured, verifiable specifications, deterministic cost or fit calculations, or municipal/regulatory lookup data in any of the six domains covered by `specverify-mcp`.

All `specverify-mcp` tools are **read-only** and require **zero authentication** (no API keys, tokens, or sign-up). Always surface the primary-source URLs returned by the tools, and advise users to confirm critical legal, permitting, tax, or procurement decisions with the authoritative agency, registry, or planning department.

## Prerequisites

Ensure the `specverify-mcp` server is configured in the MCP client:

```bash
npx -y specverify-mcp
```

If MCP is unavailable, all six domains also expose unauthenticated JSON APIs and `llms.txt` / `openapi.json` manifests (and `stipendfit.com/mcp`, `watercertindex.com/mcp`, `fips.specverify.dev/mcp`, `codes.specverify.dev/mcp`, and `adu.specverify.dev/mcp` expose remote MCP endpoints).

---

## Domain Routing & Tool Selection

### 1. Water Filtration Certifications & 3-Year TCO (`watercertindex.com`)
**When to use:** Questions about NSF/ANSI/WQA/IAPMO water filter certifications (42, 53, 58, 401, P473), PFAS certification vs. `tested_only` marketing claims, form-factor filtering (RO, pitcher, gravity, under-sink carbon), or 3-year OEM filter replacement Total Cost of Ownership (TCO).

- `query_water_filters` — Filter 20 audited systems by `nsf_standard`, `pfas_certified`, `form_factor`, `max_tco_3yr_usd`, and `brand`.
- `compare_water_tco` — Compute deterministic 36-month (or custom `horizon_months`) OEM filter + electricity TCO and `certified` vs. `tested_only` certification breakdowns for specific slugs.
- `compare_skus_diff` (`niche: "water-air"`) — Token-lean delta-only diff for 2–5 water filter slugs with provenance stamps.

### 2. WFH Ergonomic Stipends & Hardware Fit (`stipendfit.com`)
**When to use:** Questions about allocating a `$500`–`$2,000` corporate WFH stipend across standing desks, ergonomic chairs, and monitor arms; BIFMA G1 height/weight fit (petite `<5'4"` or tall `6'0"+` stability); IRS Accountable Plan vs. Taxable LSA math; Truemed HSA/FSA guardrails; or hardware compatibility traps (e.g., Secretlab MAGNUS Pro 10.5cm cable-tray clamp clearance, Aeron A/B/C fixed seat depth).

- `solve_stipend_bundle` — Single-round-trip solver for height, weight, budget, `tax_plan`, `portal` (`benepass`/`forma`/`compt`/`navia`/`expensify`), `single_vendor_only`, US `state` sales tax, `desk_model` collisions, shared-desk `user2_height_in`, and `has_hsa_fsa`. Pass `format: "compact"` to save tokens.
- `find_wfh_stipend_bundle` — Rank anthropometrically valid desk + chair (+ optional clamp-compatible monitor arm) bundles across 35 audited SKUs for exact stature, budget, and optional `portal` / `single_vendor_only` receipt compliance.
- `check_ergonomic_fit` — Audit specific desk, chair, and monitor arm slugs for BIFMA G1 traps, weight headroom, and clamp clearance.
- `compare_skus_diff` (`niche: "wfh-ergonomics"`) — Token-lean delta-only diff for 2–5 WFH hardware slugs.

### 3. US Short-Term Rental (STR) Municipal Permits (`strpermitindex.com`)
**When to use:** Questions about non-owner-occupied STR legality, permit caps, waitlists, transferability on sale, transient occupancy taxes (TOT), or incorporated-city vs. unincorporated-county boundary differences across 83 US STR markets.

- `check_str_verdict` — Single-round-trip compact Atomic Verdict by either `slug` or full US `address` (mutually exclusive). Returns `verdict`, `deal_killers`, `disqualified_with_reason`, and official waitlist/zoning map URLs.
- `resolve_str_address` — Resolve a US street address (or `lat`/`lon`) via US Census TIGER/Line boundaries to its governing STR jurisdiction and `.gov` ordinance citations.
- `list_str_markets` — Filter all 83 markets by `state`, `region`, `jurisdiction_type`, `investor_legal`, `transferable`, or `max_tot_pct`.
- `get_str_jurisdiction` — Fetch the full primary-source ordinance dossier for a single `slug`.
- `compare_str_markets` — Side-by-side comparison of two neighboring jurisdictions (`slug_a`, `slug_b`).
- `batch_compare_str_markets` — Single-call regulatory delta table for 2–5 candidate market slugs.

*Scope note:* Covers municipal ordinances only—does not verify private HOA/CC&R restrictions and is not legal advice.

### 4. Enterprise FedRAMP, FIPS 140-3, GovRAMP & HIPAA (`fips.specverify.dev`)
**When to use:** Questions about enterprise SaaS/Cloud/AI vendor FedRAMP authorization levels, NIST CMVP FIPS 140-3 validation (and post-Sept 21, 2026 FIPS 140-2 sunset risk), GovRAMP authorization, HIPAA BAA minimum tiers, or searching the official 652-product FedRAMP Marketplace.

- `fips_solve_requirements` — Single-round-trip compliance solver across 27 audited enterprise vendors with `disqualified_with_reason`. Pass `format: "compact"` to save tokens.
- `fips_compare_vendors` — Delta-only side-by-side comparison for 2–5 vendor slugs.
- `fips_search_fedramp` — Search all 652 official FedRAMP Marketplace products by CSP/CSO/ID (`q`), `status`, `impact`, and service `model`.
- `fips_get_changelog` — Inspect the nightly FedRAMP Marketplace diff ledger (optionally filtered by `since: "YYYY-MM-DD"`).

### 5. US Building Codes, AHJs & SolarAPP+ (`codes.specverify.dev`)
**When to use:** Questions about active IBC, IRC, IECC/ASHRAE 90.1, or NEC editions, NREL SolarAPP+ instant-permit eligibility, local amendment traps, or late-2026/Jan-2027 code transitions for US cities, states, or specific street addresses.

- `codes_lookup_address` — Resolve any US street address across 30,467+ FEMA BCAT jurisdictions, 25 curated major cities, and 50 state + DC baselines (with Ed25519 attestation).
- `codes_solve_project` — Single-round-trip solver for a `city` or `state` and `project_type` (`residential_solar`, `commercial_ti`, `adu`, `ev_charger`, `heat_pump`).
- `codes_lookup_city` — Complete verified building code profile and AHJ portal for one of 25 major US cities/counties.
- `codes_compare_cities` — Delta-only comparison for 2–5 major US cities/counties.

### 6. California ADU Ordinances (`adu.specverify.dev`)
**When to use:** Questions about California ADU rules under Gov. Code §§ 66310–66342 (SB 1211, AB 2533, AB 1033 separate condo-sale opt-ins, AB 1332 pre-approved plans, Coastal/WUI overlays, detached sq ft and height limits) across 42 California cities and unincorporated counties.

- `adu_check_verdict` — Single-round-trip Atomic Verdict by `slug`, fuzzy `city`, `address`, or `lat`/`lon` (defaults to `format: "compact"`).
- `adu_resolve_address` — Resolve a California street address or `lat`/`lon` via US Census TIGER/Line to catch unincorporated postal-city traps (e.g., West Menlo Park 94025 -> Unincorporated San Mateo County).
- `adu_query_jurisdictions` — Filter all 42 jurisdictions by `county`, `region`, `jurisdiction_type`, `ab1033`, `coastal`, or `preapproved`.
- `adu_compare_jurisdictions` — Batch-compare 2–5 California jurisdiction slugs on max sq ft, height, AB 1033, deal-killers, and permit fees.

*Scope note:* Aggregates California state statutes and municipal ADU codes—does not verify parcel-specific zoning, HOA CC&Rs, or easements, and is not legal, architectural, or contracting advice.

---

## General Usage Guidelines

1. **Start with single-round-trip tools:** Prefer `solve_stipend_bundle`, `check_str_verdict`, `fips_solve_requirements`, `codes_solve_project` / `codes_lookup_address`, and `adu_check_verdict` for direct questions, using `format: "compact"` where supported.
2. **Use address resolution when boundary ambiguity matters:** Postal city names frequently differ from incorporated municipal boundaries; use `resolve_str_address`, `adu_resolve_address`, or `codes_lookup_address` whenever the user supplies a street address.
3. **Preserve provenance and disclaimers:** Include the returned `.gov`, registry, or vendor documentation URLs and any statutory/HOA disclaimers in your answer so the user can verify directly against primary sources.
