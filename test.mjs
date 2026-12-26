import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { MCP_VERSION, TOOL_DEFINITIONS, USER_AGENT, executeTool } from "./tools.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, "index.mjs");
const MOCK_ONLY = process.argv.includes("--mock");

function parseToolResult(result) {
  assert.notEqual(result.isError, true, `Tool returned error: ${JSON.stringify(result)}`);
  assert.ok(Array.isArray(result.content) && result.content.length > 0, "Expected non-empty content array");
  const textBlock = result.content.find((c) => c.type === "text");
  assert.ok(textBlock && typeof textBlock.text === "string", "Expected text content block");
  return JSON.parse(textBlock.text);
}

async function runHeaderAttributionUnitTests() {
  const expectedUserAgent = `specverify-mcp/${MCP_VERSION} (+https://github.com/akashdesai-personal/specverify-mcp)`;
  assert.equal(USER_AGENT, expectedUserAgent);

  const testCases = [
    {
      name: "query_water_filters",
      args: { nsf_standard: "58", limit: 2 },
      mockBody: { updated_at: "2026-01-01", total_matched: 0, items: [] },
    },
    {
      name: "compare_water_tco",
      args: { slugs: ["apec-roes-50"] },
      mockBody: { updated_at: "2026-01-01", items: [] },
    },
    {
      name: "find_wfh_stipend_bundle",
      args: { height_inches: 70, budget_usd: 1200 },
      mockBody: { updated_at: "2026-01-01", bundles: [], items: [] },
    },
    {
      name: "check_ergonomic_fit",
      args: { slugs: ["secretlab-magnus-pro"] },
      mockBody: { updated_at: "2026-01-01", items: [] },
    },
    {
      name: "solve_stipend_bundle",
      args: { height_in: 74, budget_usd: 1500, tax_plan: "taxable_lsa", format: "compact" },
      expectedMethod: "GET",
      expectedUrl:
        "https://stipendfit.com/api/v1/solve?height_in=74&budget_usd=1500&tax_plan=taxable_lsa&format=compact",
      mockBody: { niche: "wfh-ergonomics", matched_bundles_count: 1 },
    },
    {
      name: "compare_skus_diff",
      args: { niche: "water-air", slugs: ["apec-roes-50", "aquasana-smartflow-ro"] },
      expectedMethod: "POST",
      expectedUrl: "https://watercertindex.com/api/v1/compare",
      expectedBody: JSON.stringify({ slugs: ["apec-roes-50", "aquasana-smartflow-ro"] }),
      mockBody: { niche: "water-air", differing_fields_count: 1, delta_table: {}, provenance: [] },
    },
    {
      name: "list_str_markets",
      args: { state: "CA", limit: 2 },
      mockBody: { returned: 0, total_matched: 0, items: [] },
    },
    {
      name: "get_str_jurisdiction",
      args: { slug: "south-lake-tahoe-ca" },
      mockBody: { slug: "south-lake-tahoe-ca" },
    },
    {
      name: "resolve_str_address",
      args: { address: "123 Main St, South Lake Tahoe, CA 96150" },
      mockBody: { matched: false },
    },
    {
      name: "compare_str_markets",
      args: { slug_a: "south-lake-tahoe-ca", slug_b: "el-dorado-county-tahoe-ca" },
      mockBody: { market_a: {}, market_b: {} },
    },
    {
      name: "check_str_verdict",
      args: { slug: "maui-county-hi" },
      expectedMethod: "GET",
      expectedUrl: "https://strpermitindex.com/api/v1/check?slug=maui-county-hi&format=compact",
      mockBody: {
        slug: "maui-county-hi",
        verdict: "zoning_restricted",
        deal_killers: ["Minatoya List phase-out"],
        disqualified_with_reason: null,
        official_waitlist_url: null,
        official_zoning_map_url: "https://www.mauicounty.gov/",
      },
    },
    {
      name: "batch_compare_str_markets",
      args: { slugs: ["maui-county-hi", "austin-tx", "san-diego-ca"] },
      expectedMethod: "POST",
      expectedUrl: "https://strpermitindex.com/api/v1/compare",
      expectedBody: JSON.stringify({ slugs: ["maui-county-hi", "austin-tx", "san-diego-ca"] }),
      mockBody: {
        compared: 3,
        markets: [],
      },
    },
    {
      name: "fips_solve_requirements",
      args: { fedramp: "high", fips: "validated", hipaa: "required", format: "compact" },
      expectedMethod: "GET",
      expectedUrl:
        "https://fips.specverify.dev/api/v1/solve?fedramp=high&fips=validated&hipaa=required&format=compact",
      mockBody: { match_count: 1, disqualified_count: 0, matches: [], disqualified_with_reason: [] },
    },
    {
      name: "fips_compare_vendors",
      args: { vendors: ["aws", "azure"] },
      expectedMethod: "POST",
      expectedUrl: "https://fips.specverify.dev/api/v1/compare",
      expectedBody: JSON.stringify({ vendors: ["aws", "azure"] }),
      mockBody: { vendors: [], delta_only: [] },
    },
    {
      name: "fips_search_fedramp",
      args: { q: "openai", status: "FedRAMP Authorized", limit: 5 },
      expectedMethod: "GET",
      expectedUrl:
        "https://fips.specverify.dev/fedramp?q=openai&status=FedRAMP+Authorized",
      mockBody: { meta: {}, total_matches: 1, page: 1, results: [{ id: "FR2533155773" }] },
    },
    {
      name: "codes_solve_project",
      args: { city: "san-francisco", project_type: "residential_solar", format: "compact" },
      expectedMethod: "GET",
      expectedUrl:
        "https://codes.specverify.dev/api/v1/solve?city=san-francisco&project_type=residential_solar&format=compact",
      mockBody: { jurisdiction: "San Francisco, CA", project_type: "residential_solar", solarapp_eligible: true },
    },
    {
      name: "codes_lookup_city",
      args: { city: "san-francisco" },
      expectedMethod: "GET",
      expectedUrl: "https://codes.specverify.dev/city/san-francisco",
      mockBody: { slug: "san-francisco", city: "San Francisco", state: "CA" },
    },
    {
      name: "codes_compare_cities",
      args: { cities: ["san-francisco", "miami-dade"] },
      expectedMethod: "POST",
      expectedUrl: "https://codes.specverify.dev/api/v1/compare",
      expectedBody: JSON.stringify({ cities: ["san-francisco", "miami-dade"] }),
      mockBody: { cities: ["san-francisco", "miami-dade"], deltas_only: [] },
    },
    {
      name: "fips_get_changelog",
      args: { since: "2026-12-22" },
      expectedMethod: "GET",
      expectedUrl: "https://fips.specverify.dev/api/v1/diff?since=2026-12-22",
      mockBody: { entries: [] },
    },
    {
      name: "codes_lookup_address",
      args: { address: "150 N Capitol Blvd, Boise, ID 83702", project_type: "residential_solar" },
      expectedMethod: "GET",
      expectedUrl: "https://codes.specverify.dev/api/v1/address?q=150+N+Capitol+Blvd%2C+Boise%2C+ID+83702&project=residential_solar",
      mockBody: { resolution_tier: "fema_bcat_jurisdiction" },
    },
    {
      name: "adu_query_jurisdictions",
      args: { county: "Santa Clara", ab1033: true, limit: 5 },
      expectedMethod: "GET",
      expectedUrl: "https://adu.specverify.dev/api/v1/query?county=Santa+Clara&ab1033=true&limit=5",
      mockBody: { total_matched: 1, returned: 1, items: [] },
    },
    {
      name: "adu_check_verdict",
      args: { slug: "san-jose-ca" },
      expectedMethod: "GET",
      expectedUrl: "https://adu.specverify.dev/api/v1/check?slug=san-jose-ca&format=compact",
      mockBody: {
        slug: "san-jose-ca",
        verdict: "ministerial_allowed",
        ab1033_separate_sale_opted_in: true,
        deal_killers: [],
      },
    },
    {
      name: "adu_resolve_address",
      args: { address: "2111 Avy Ave, Menlo Park, CA 94025" },
      expectedMethod: "GET",
      expectedUrl:
        "https://adu.specverify.dev/api/v1/resolve-address?address=2111+Avy+Ave%2C+Menlo+Park%2C+CA+94025",
      mockBody: {
        matched: true,
        jurisdiction: { slug: "unincorporated-san-mateo-county-ca" },
      },
    },
    {
      name: "adu_compare_jurisdictions",
      args: { slugs: ["san-jose-ca", "palo-alto-ca", "oakland-ca"] },
      expectedMethod: "POST",
      expectedUrl: "https://adu.specverify.dev/api/v1/compare",
      expectedBody: JSON.stringify({ slugs: ["san-jose-ca", "palo-alto-ca", "oakland-ca"] }),
      mockBody: { compared: 3, comparison: [] },
    },
  ];

  // Ensure unit test matrix covers every registered tool in TOOL_DEFINITIONS
  assert.deepEqual(
    testCases.map((t) => t.name).sort(),
    TOOL_DEFINITIONS.map((t) => t.name).sort(),
    "Header attribution unit test matrix must cover every MCP tool"
  );

  for (const tc of testCases) {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init?.method, headers: init?.headers ?? {}, body: init?.body });
      return {
        ok: true,
        status: 200,
        json: async () => tc.mockBody,
        text: async () => JSON.stringify(tc.mockBody),
      };
    };

    await executeTool(tc.name, tc.args, { fetchImpl: mockFetch });
    assert.equal(calls.length, 1, `Expected 1 outbound fetch for ${tc.name}`);
    assert.equal(
      calls[0].headers["User-Agent"],
      expectedUserAgent,
      `Expected User-Agent attribution header on ${tc.name}`
    );
    assert.equal(
      calls[0].headers["X-SpecVerify-Tool"],
      tc.name,
      `Expected X-SpecVerify-Tool=${tc.name}`
    );
    assert.equal(
      calls[0].headers.Accept,
      "application/json",
      `Expected Accept: application/json on ${tc.name}`
    );
    if (tc.expectedMethod) {
      assert.equal(calls[0].method, tc.expectedMethod, `Expected HTTP ${tc.expectedMethod} on ${tc.name}`);
    }
    if (tc.expectedUrl) {
      assert.equal(calls[0].url, tc.expectedUrl, `Expected URL ${tc.expectedUrl} on ${tc.name}`);
    }
    if (tc.expectedBody !== undefined) {
      assert.equal(calls[0].headers["Content-Type"], "application/json", `Expected Content-Type: application/json on ${tc.name}`);
      assert.equal(calls[0].body, tc.expectedBody, `Expected POST body on ${tc.name}`);
    }
  }
  console.log(
    `PASS [1/28] unit/headers -> all ${testCases.length} tools stamp User-Agent (${expectedUserAgent}) + X-SpecVerify-Tool`
  );

  // Verify compare_str_markets 404 reversed-slug fallback also stamps both headers
  const fallbackCalls = [];
  const fallbackFetch = async (url, init) => {
    fallbackCalls.push({ url, headers: init?.headers ?? {} });
    if (fallbackCalls.length === 1) {
      return {
        ok: false,
        status: 404,
        text: async () => "Not Found",
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ market_a: {}, market_b: {} }),
      text: async () => "{}",
    };
  };
  await executeTool(
    "compare_str_markets",
    { slug_a: "south-lake-tahoe-ca", slug_b: "el-dorado-county-tahoe-ca" },
    { fetchImpl: fallbackFetch }
  );
  assert.equal(fallbackCalls.length, 2, "Expected 2 fetches on compare_str_markets 404 fallback");
  for (const call of fallbackCalls) {
    assert.equal(call.headers["User-Agent"], expectedUserAgent);
    assert.equal(call.headers["X-SpecVerify-Tool"], "compare_str_markets");
  }
  console.log("PASS [2/28] unit/headers -> compare_str_markets 404 fallback preserves User-Agent + X-SpecVerify-Tool");

  // Verify check_str_verdict address mode + batch_compare_str_markets input validation
  const addrCalls = [];
  const addrFetch = async (url, init) => {
    addrCalls.push({ url, headers: init?.headers ?? {} });
    return {
      ok: true,
      status: 200,
      json: async () => ({ verdict: "legal_capped_waitlist", deal_killers: [] }),
      text: async () => "{}",
    };
  };
  const addrRes = await executeTool(
    "check_str_verdict",
    { address: "123 Main St, South Lake Tahoe, CA 96150" },
    { fetchImpl: addrFetch }
  );
  assert.equal(addrCalls.length, 1);
  assert.ok(
    addrCalls[0].url.startsWith("https://strpermitindex.com/api/v1/check?address=") &&
      addrCalls[0].url.endsWith("&format=compact"),
    `Unexpected check_str_verdict address URL: ${addrCalls[0].url}`
  );
  assert.equal(addrCalls[0].headers["X-SpecVerify-Tool"], "check_str_verdict");
  assert.ok(/hoa|cc&r/i.test(addrRes.disclaimer), "Expected disclaimer on check_str_verdict");

  await assert.rejects(
    () => executeTool("check_str_verdict", {}, { fetchImpl: addrFetch }),
    /slug.*address/i
  );
  await assert.rejects(
    () => executeTool("check_str_verdict", { slug: "austin-tx", address: "123 Main St" }, { fetchImpl: addrFetch }),
    /not both/i
  );
  await assert.rejects(
    () => executeTool("batch_compare_str_markets", { slugs: ["austin-tx"] }, { fetchImpl: addrFetch }),
    /2 to 5/i
  );
  await assert.rejects(
    () =>
      executeTool(
        "batch_compare_str_markets",
        { slugs: ["a", "b", "c", "d", "e", "f"] },
        { fetchImpl: addrFetch }
      ),
    /2 to 5/i
  );
  await assert.rejects(
    () => executeTool("batch_compare_str_markets", { slugs: ["austin-tx", "austin-tx"] }, { fetchImpl: addrFetch }),
    /distinct/i
  );
  await assert.rejects(
    () => executeTool("fips_compare_vendors", { vendors: ["aws"] }, { fetchImpl: addrFetch }),
    /2 to 5/i
  );
  await assert.rejects(
    () => executeTool("fips_compare_vendors", { vendors: ["aws", "aws"] }, { fetchImpl: addrFetch }),
    /distinct/i
  );
  await assert.rejects(
    () => executeTool("codes_solve_project", { project_type: "residential_solar" }, { fetchImpl: addrFetch }),
    /city.*state/i
  );
  await assert.rejects(
    () => executeTool("codes_solve_project", { city: "austin", project_type: "invalid_scope" }, { fetchImpl: addrFetch }),
    /project_type/i
  );
  await assert.rejects(
    () => executeTool("codes_lookup_city", { city: "../etc/passwd" }, { fetchImpl: addrFetch }),
    /lowercase hyphen-separated/i
  );
  await assert.rejects(
    () => executeTool("codes_compare_cities", { cities: ["austin", "austin"] }, { fetchImpl: addrFetch }),
    /distinct/i
  );
  await assert.rejects(
    () => executeTool("adu_check_verdict", {}, { fetchImpl: addrFetch }),
    /locator/i
  );
  await assert.rejects(
    () => executeTool("adu_check_verdict", { lat: 37.33 }, { fetchImpl: addrFetch }),
    /lat.*lon/i
  );
  await assert.rejects(
    () => executeTool("adu_resolve_address", {}, { fetchImpl: addrFetch }),
    /address.*lat/i
  );
  await assert.rejects(
    () => executeTool("adu_compare_jurisdictions", { slugs: ["san-jose-ca"] }, { fetchImpl: addrFetch }),
    /2 to 5/i
  );
  await assert.rejects(
    () => executeTool("adu_compare_jurisdictions", { slugs: ["san-jose-ca", "san-jose-ca"] }, { fetchImpl: addrFetch }),
    /distinct/i
  );
  await assert.rejects(
    () => executeTool("adu_query_jurisdictions", { jurisdiction_type: "invalid_type" }, { fetchImpl: addrFetch }),
    /jurisdiction_type/i
  );
  console.log("PASS [3/28] unit/validation -> check_str_verdict, batch_compare, fips, codes, and adu input validation verified");
}

function runRegistryMetadataTests() {
  const pkg = JSON.parse(readFileSync(path.join(__dirname, "package.json"), "utf8"));
  const serverJson = JSON.parse(readFileSync(path.join(__dirname, "server.json"), "utf8"));
  const smitheryYaml = readFileSync(path.join(__dirname, "smithery.yaml"), "utf8");

  assert.equal(pkg.name, "specverify-mcp");
  assert.equal(pkg.mcpName, serverJson.name, "package.json mcpName must match server.json name");
  assert.equal(pkg.version, serverJson.version, "package.json version must match server.json version");
  assert.equal(pkg.bin?.["specverify-mcp"], "index.mjs");
  assert.equal(pkg.license, "MIT");
  assert.ok(serverJson.description.length > 0 && serverJson.description.length <= 100, "server.json description must be <= 100 chars");
  assert.equal(serverJson.packages?.[0]?.registryType, "npm");
  assert.equal(serverJson.packages?.[0]?.identifier, pkg.name);
  assert.equal(serverJson.packages?.[0]?.version, pkg.version);
  assert.equal(serverJson.packages?.[0]?.transport?.type, "stdio");

  const publisherMeta = serverJson._meta?.["io.modelcontextprotocol.registry/publisher-provided"] ?? {};
  const publisherMetaBytes = Buffer.byteLength(JSON.stringify(publisherMeta), "utf8");
  assert.ok(
    publisherMetaBytes < 4096,
    `server.json publisher-provided _meta must stay under 4096 bytes (got ${publisherMetaBytes})`
  );

  const metaTools = publisherMeta.tools ?? [];
  assert.deepEqual(
    metaTools.map((t) => t.name).sort(),
    TOOL_DEFINITIONS.map((t) => t.name).sort(),
    "server.json publisher-provided tools must match TOOL_DEFINITIONS"
  );
  assert.ok(smitheryYaml.includes("type: stdio"), "smithery.yaml must declare stdio transport");
  assert.ok(smitheryYaml.includes("specverify-mcp"), "smithery.yaml must invoke specverify-mcp");

  console.log(
    `PASS [4/28] unit/registry -> server.json (${serverJson.description.length} chars, _meta=${publisherMetaBytes}B < 4096B), package.json, and smithery.yaml aligned`
  );
}

async function runTests() {
  await runHeaderAttributionUnitTests();
  runRegistryMetadataTests();
  if (MOCK_ONLY) {
    console.log("\nALL OFFLINE (--mock) MCP UNIT & REGISTRY TESTS PASSED (0 errors).");
    return;
  }

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
    stderr: "pipe",
  });

  const client = new Client(
    { name: "specverify-mcp-test", version: "1.0.0" },
    { capabilities: {} }
  );

  await client.connect(transport);

  try {
    // 1. Verify tools/list returns all 24 expected tools with AX-SEO descriptions
    const listed = await client.listTools();
    const names = listed.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "adu_check_verdict",
      "adu_compare_jurisdictions",
      "adu_query_jurisdictions",
      "adu_resolve_address",
      "batch_compare_str_markets",
      "check_ergonomic_fit",
      "check_str_verdict",
      "codes_compare_cities",
      "codes_lookup_address",
      "codes_lookup_city",
      "codes_solve_project",
      "compare_skus_diff",
      "compare_str_markets",
      "compare_water_tco",
      "find_wfh_stipend_bundle",
      "fips_compare_vendors",
      "fips_get_changelog",
      "fips_search_fedramp",
      "fips_solve_requirements",
      "get_str_jurisdiction",
      "list_str_markets",
      "query_water_filters",
      "resolve_str_address",
      "solve_stipend_bundle",
    ]);
    for (const tool of listed.tools) {
      assert.ok(
        tool.description && tool.description.length > 80,
        `Tool ${tool.name} description too short`
      );
      assert.ok(
        /zero auth/i.test(tool.description),
        `Tool ${tool.name} description should state zero auth`
      );
      assert.equal(tool.inputSchema?.type, "object");
    }
    console.log(`PASS [5/28] tools/list -> ${names.length} AX-SEO tools verified:`, names.join(", "));

    // 2. Live call: query_water_filters (strict PFAS certified + NSF 58)
    const waterRes = parseToolResult(
      await client.callTool({
        name: "query_water_filters",
        arguments: {
          nsf_standard: "58",
          pfas_certified: true,
          sort: "tco_asc",
          limit: 5,
        },
      })
    );
    assert.equal(waterRes.canonical_site, "https://watercertindex.com");
    assert.ok(waterRes.returned > 0, "Expected at least 1 NSF 58 PFAS-certified system");
    for (const item of waterRes.items) {
      assert.equal(item.pfas_certified, true, `Expected pfas_certified=true for ${item.slug}`);
      assert.equal(typeof item.tco_3yr_usd, "number", `Expected numeric tco_3yr_usd for ${item.slug}`);
      assert.ok(item.product_url.startsWith("https://watercertindex.com/product/"));
    }
    console.log(
      `PASS [6/28] query_water_filters -> ${waterRes.returned}/${waterRes.total_matched} certified systems (top: ${waterRes.items[0].slug}, 3yr TCO $${waterRes.items[0].tco_3yr_usd})`
    );

    // 3. Live call: compare_water_tco (certified vs tested_only trap)
    const tcoRes = parseToolResult(
      await client.callTool({
        name: "compare_water_tco",
        arguments: {
          slugs: ["express-water-ro5dx", "apec-roes-50"],
          horizon_months: 36,
        },
      })
    );
    assert.equal(tcoRes.horizon_months, 36);
    assert.equal(tcoRes.comparisons.length, 2);
    assert.equal(typeof tcoRes.tco_spread_usd, "number");
    const express = tcoRes.comparisons.find((c) => c.slug === "express-water-ro5dx");
    assert.ok(express, "Expected express-water-ro5dx in comparison");
    assert.ok(
      express.certifications.tested_only_traps.length > 0,
      "Expected express-water-ro5dx tested_only trap to be surfaced"
    );
    console.log(
      `PASS [7/28] compare_water_tco -> cheapest=${tcoRes.cheapest_slug}, spread=$${tcoRes.tco_spread_usd}, tested_only traps surfaced`
    );

    // 4. Live call: find_wfh_stipend_bundle (tall user + monitor arm within $1,500)
    const bundleRes = parseToolResult(
      await client.callTool({
        name: "find_wfh_stipend_bundle",
        arguments: {
          height_inches: 74,
          budget_usd: 1500,
          weight_lbs: 200,
          include_monitor_arm: true,
          limit: 3,
        },
      })
    );
    assert.equal(bundleRes.canonical_site, "https://stipendfit.com");
    assert.equal(bundleRes.bifma_targets.stability_critical, true);
    assert.ok(bundleRes.returned > 0, "Expected at least 1 valid tall bundle with monitor arm under $1,500");
    for (const b of bundleRes.bundles) {
      assert.ok(b.total_price_usd <= 1500, `Bundle exceeded budget: $${b.total_price_usd}`);
      assert.ok(b.desk && b.chair && b.monitor_arm, "Expected desk, chair, and monitor_arm in bundle");
    }
    console.log(
      `PASS [8/28] find_wfh_stipend_bundle -> ${bundleRes.total_valid_bundles} valid bundles (top: ${bundleRes.bundles[0].desk.slug} + ${bundleRes.bundles[0].chair.slug} + ${bundleRes.bundles[0].monitor_arm.slug} = $${bundleRes.bundles[0].total_price_usd})`
    );

    // 5. Live call: check_ergonomic_fit (Secretlab 10.5cm clamp trap + petite trap + Aeron fixed seat depth)
    const fitRes = parseToolResult(
      await client.callTool({
        name: "check_ergonomic_fit",
        arguments: {
          slugs: [
            "secretlab-magnus-pro",
            "ergotron-lx-desk-monitor-arm",
            "herman-miller-aeron-remastered-size-b",
          ],
          height_inches: 62,
        },
      })
    );
    assert.equal(fitRes.overall_verdict, "fail");
    assert.ok(
      fitRes.cross_item_traps.some((t) => t.code === "SECRETLAB_CLAMP_INCOMPATIBLE"),
      "Expected SECRETLAB_CLAMP_INCOMPATIBLE cross-item trap"
    );
    const magnusAudit = fitRes.item_audits.find((a) => a.slug === "secretlab-magnus-pro");
    assert.ok(
      magnusAudit?.traps.some((t) => t.code === "BIFMA_PETITE_SITTING_TRAP"),
      "Expected BIFMA_PETITE_SITTING_TRAP for 62\" user on Secretlab MAGNUS Pro"
    );
    const aeronAudit = fitRes.item_audits.find(
      (a) => a.slug === "herman-miller-aeron-remastered-size-b"
    );
    assert.ok(
      aeronAudit?.traps.some((t) => t.code === "AERON_FIXED_SEAT_DEPTH_TRAP"),
      "Expected AERON_FIXED_SEAT_DEPTH_TRAP on Herman Miller Aeron Size B"
    );
    console.log(
      `PASS [9/28] check_ergonomic_fit -> verdict=${fitRes.overall_verdict}, cross_item_traps=${fitRes.cross_item_traps.length}, all 3 hardware traps caught`
    );

    // 6. Live call: list_str_markets
    const strListRes = parseToolResult(
      await client.callTool({
        name: "list_str_markets",
        arguments: { state: "CA", limit: 5 },
      })
    );
    assert.equal(strListRes.canonical_site, "https://strpermitindex.com");
    assert.ok(strListRes.returned > 0, "Expected at least 1 verified CA STR jurisdiction");
    assert.ok(/hoa|cc&r/i.test(strListRes.disclaimer), "Expected non-HOA disclaimer");
    console.log(`PASS [10/28] list_str_markets -> ${strListRes.returned}/${strListRes.total_matched} CA markets`);

    // 7. Live call: get_str_jurisdiction
    const strDetailRes = parseToolResult(
      await client.callTool({
        name: "get_str_jurisdiction",
        arguments: { slug: "south-lake-tahoe-ca" },
      })
    );
    assert.equal(strDetailRes.slug, "south-lake-tahoe-ca");
    assert.ok(strDetailRes.official_source_url.startsWith("https://"));
    console.log(`PASS [11/28] get_str_jurisdiction -> ${strDetailRes.slug} (${strDetailRes.investor_non_owner_occupied_legal})`);

    // 8. Live call: compare_str_markets
    const strVsRes = parseToolResult(
      await client.callTool({
        name: "compare_str_markets",
        arguments: {
          slug_a: "south-lake-tahoe-ca",
          slug_b: "el-dorado-county-tahoe-ca",
        },
      })
    );
    assert.ok(strVsRes.market_a && strVsRes.market_b, "Expected both markets in comparison");
    console.log(`PASS [12/28] compare_str_markets -> ${strVsRes.canonical_url}`);

    // 9. Live call: check_str_verdict
    const verdictRes = parseToolResult(
      await client.callTool({
        name: "check_str_verdict",
        arguments: { slug: "maui-county-hi" },
      })
    );
    assert.ok(verdictRes.verdict, "Expected verdict field from check_str_verdict");
    assert.ok(Array.isArray(verdictRes.deal_killers), "Expected deal_killers array from check_str_verdict");
    assert.ok(/hoa|cc&r/i.test(verdictRes.disclaimer), "Expected non-HOA disclaimer on check_str_verdict");
    console.log(
      `PASS [13/28] check_str_verdict -> maui-county-hi verdict=${verdictRes.verdict}, deal_killers=${verdictRes.deal_killers.length}`
    );

    // 10. Live call: batch_compare_str_markets
    const batchRes = parseToolResult(
      await client.callTool({
        name: "batch_compare_str_markets",
        arguments: {
          slugs: ["maui-county-hi", "austin-tx", "san-diego-ca"],
        },
      })
    );
    assert.ok(/hoa|cc&r/i.test(batchRes.disclaimer), "Expected non-HOA disclaimer on batch_compare_str_markets");
    assert.equal(batchRes.count, 3, "Expected count=3 in batch_compare_str_markets response");
    assert.ok(Array.isArray(batchRes.comparison), "Expected comparison array in batch_compare_str_markets response");
    assert.equal(batchRes.comparison.length, 3, "Expected 3 markets in batch_compare_str_markets comparison");
    for (const row of batchRes.comparison) {
      assert.ok(row.verdict, `Expected verdict for ${row.slug}`);
      assert.ok(Array.isArray(row.deal_killers), `Expected deal_killers array for ${row.slug}`);
    }
    console.log(
      `PASS [14/28] batch_compare_str_markets -> compared ${batchRes.comparison.length} markets (${batchRes.comparison.map((r) => `${r.slug}=${r.verdict}`).join(", ")})`
    );

    // 11. Live call: solve_stipend_bundle (IRS tax/LSA + Truemed + collision solver)
    const solveRes = parseToolResult(
      await client.callTool({
        name: "solve_stipend_bundle",
        arguments: {
          height_in: 74,
          weight_lb: 200,
          budget_usd: 1500,
          tax_plan: "taxable_lsa",
          state: "CA",
          has_hsa_fsa: true,
          format: "compact",
        },
      })
    );
    assert.equal(solveRes.niche, "wfh-ergonomics");
    assert.equal(solveRes.financial_compliance.est_lsa_income_tax_drag_usd, 450);
    assert.ok(solveRes.matched_bundles_count > 0, "Expected matched bundles from /api/v1/solve");
    console.log(
      `PASS [15/28] solve_stipend_bundle -> ${solveRes.matched_bundles_count} bundles, LSA drag=$${solveRes.financial_compliance.est_lsa_income_tax_drag_usd}`
    );

    // 12. Live call: compare_skus_diff (POST /api/v1/compare token-lean delta_table)
    const diffRes = parseToolResult(
      await client.callTool({
        name: "compare_skus_diff",
        arguments: {
          niche: "water-air",
          slugs: ["apec-roes-50", "aquasana-smartflow-ro"],
        },
      })
    );
    assert.equal(diffRes.niche, "water-air");
    assert.ok(diffRes.differing_fields_count > 0, "Expected differing fields in delta_table");
    assert.ok(diffRes.delta_table.price_usd, "Expected price_usd in delta_table");
    assert.equal(diffRes.provenance.length, 2);
    console.log(
      `PASS [16/28] compare_skus_diff -> ${diffRes.differing_fields_count} differing fields, ${diffRes.omitted_identical_fields.length} identical omitted`
    );

    // 13. Live call: fips_solve_requirements
    const fipsSolveRes = parseToolResult(
      await client.callTool({
        name: "fips_solve_requirements",
        arguments: {
          fedramp: "high",
          fips: "validated",
          hipaa: "required",
          format: "compact",
        },
      })
    );
    assert.equal(fipsSolveRes.canonical_site, "https://fips.specverify.dev");
    assert.ok(fipsSolveRes.match_count > 0, "Expected matching vendors from fips_solve_requirements");
    assert.ok(Array.isArray(fipsSolveRes.disqualified_with_reason), "Expected disqualified_with_reason array");
    console.log(
      `PASS [17/28] fips_solve_requirements -> ${fipsSolveRes.match_count} matched, ${fipsSolveRes.disqualified_count} disqualified`
    );

    // 14. Live call: fips_compare_vendors
    const fipsCmpRes = parseToolResult(
      await client.callTool({
        name: "fips_compare_vendors",
        arguments: { vendors: ["aws", "azure", "gcp"] },
      })
    );
    assert.equal(fipsCmpRes.canonical_site, "https://fips.specverify.dev");
    assert.equal(fipsCmpRes.vendors.length, 3);
    assert.ok(Array.isArray(fipsCmpRes.delta_only) && fipsCmpRes.delta_only.length > 0, "Expected delta_only rows");
    console.log(
      `PASS [18/28] fips_compare_vendors -> compared ${fipsCmpRes.vendors.length} vendors, ${fipsCmpRes.delta_only.length} differing fields`
    );

    // 15. Live call: fips_search_fedramp
    const fedrampRes = parseToolResult(
      await client.callTool({
        name: "fips_search_fedramp",
        arguments: { q: "openai", limit: 5 },
      })
    );
    assert.equal(fedrampRes.canonical_site, "https://fips.specverify.dev");
    assert.ok(fedrampRes.total_matches >= 1, "Expected at least 1 FedRAMP match for openai");
    assert.ok(fedrampRes.returned >= 1 && fedrampRes.returned <= 5);
    assert.equal(fedrampRes.results[0].id, "FR2533155773");
    console.log(
      `PASS [19/28] fips_search_fedramp -> ${fedrampRes.returned}/${fedrampRes.total_matches} matches (top: ${fedrampRes.results[0].id})`
    );

    // 16. Live call: codes_solve_project
    const codesSolveRes = parseToolResult(
      await client.callTool({
        name: "codes_solve_project",
        arguments: {
          city: "san-francisco",
          project_type: "residential_solar",
          format: "compact",
        },
      })
    );
    assert.equal(codesSolveRes.canonical_site, "https://codes.specverify.dev");
    assert.equal(codesSolveRes.solarapp_eligible, true);
    assert.ok(codesSolveRes.codes?.ibc, "Expected IBC edition from codes_solve_project");
    console.log(
      `PASS [20/28] codes_solve_project -> ${codesSolveRes.jurisdiction} solarapp_eligible=${codesSolveRes.solarapp_eligible}`
    );

    // 17. Live call: codes_lookup_city
    const codesCityRes = parseToolResult(
      await client.callTool({
        name: "codes_lookup_city",
        arguments: { city: "san-francisco" },
      })
    );
    assert.equal(codesCityRes.canonical_site, "https://codes.specverify.dev");
    assert.equal(codesCityRes.slug, "san-francisco");
    assert.ok(codesCityRes.ahj_name, "Expected ahj_name from codes_lookup_city");
    assert.equal(codesCityRes.markdown_url, "https://codes.specverify.dev/city/san-francisco.md");
    console.log(
      `PASS [21/28] codes_lookup_city -> ${codesCityRes.slug} (${codesCityRes.ahj_name})`
    );

    // 18. Live call: codes_compare_cities
    const codesCmpRes = parseToolResult(
      await client.callTool({
        name: "codes_compare_cities",
        arguments: { cities: ["san-francisco", "miami-dade"] },
      })
    );
    assert.equal(codesCmpRes.canonical_site, "https://codes.specverify.dev");
    assert.deepEqual(codesCmpRes.cities, ["san-francisco", "miami-dade"]);
    assert.ok(Array.isArray(codesCmpRes.deltas_only) && codesCmpRes.deltas_only.length > 0, "Expected deltas_only rows");
    console.log(
      `PASS [22/28] codes_compare_cities -> compared ${codesCmpRes.cities.length} cities, ${codesCmpRes.deltas_only.length} differing fields`
    );

    // 19. Live call: fips_get_changelog
    const changelogRes = parseToolResult(
      await client.callTool({
        name: "fips_get_changelog",
        arguments: { since: "2026-12-22" },
      })
    );
    assert.equal(changelogRes.canonical_site, "https://fips.specverify.dev");
    assert.ok(Array.isArray(changelogRes.entries) && changelogRes.entries.length >= 1, "Expected changelog entries");
    console.log(
      `PASS [23/28] fips_get_changelog -> ${changelogRes.entries.length} ledger entries`
    );

    // 20. Live call: codes_lookup_address (nationwide 30,467-jurisdiction BCAT lookup)
    const addrCodeRes = parseToolResult(
      await client.callTool({
        name: "codes_lookup_address",
        arguments: {
          address: "150 N Capitol Blvd, Boise, ID 83702",
          project_type: "residential_solar",
          format: "compact",
        },
      })
    );
    assert.equal(addrCodeRes.canonical_site, "https://codes.specverify.dev");
    assert.equal(addrCodeRes.resolution_tier, "fema_bcat_jurisdiction");
    assert.ok(addrCodeRes.attestation?.verify_url, "Expected Ed25519 attestation verify_url");
    console.log(
      `PASS [24/28] codes_lookup_address -> Boise, ID (${addrCodeRes.resolution_tier}, signed=${addrCodeRes.attestation.alg})`
    );

    // 21. Live call: adu_query_jurisdictions
    const aduQueryRes = parseToolResult(
      await client.callTool({
        name: "adu_query_jurisdictions",
        arguments: { ab1033: true, limit: 10 },
      })
    );
    assert.equal(aduQueryRes.canonical_site, "https://adu.specverify.dev");
    assert.ok(aduQueryRes.total_matched >= 1, "Expected AB 1033 opted-in CA ADU jurisdictions");
    console.log(
      `PASS [25/28] adu_query_jurisdictions -> ${aduQueryRes.total_matched} AB 1033 opted-in jurisdictions`
    );

    // 22. Live call: adu_check_verdict (San Jose AB 1033 opt-in)
    const aduCheckRes = parseToolResult(
      await client.callTool({
        name: "adu_check_verdict",
        arguments: { slug: "san-jose-ca", format: "compact" },
      })
    );
    assert.equal(aduCheckRes.canonical_site, "https://adu.specverify.dev");
    assert.equal(aduCheckRes.slug, "san-jose-ca");
    assert.equal(aduCheckRes.ab1033_separate_sale_opted_in, true);
    console.log(
      `PASS [26/28] adu_check_verdict -> san-jose-ca (verdict=${aduCheckRes.verdict}, ab1033=${aduCheckRes.ab1033_separate_sale_opted_in})`
    );

    // 23. Live call: adu_resolve_address (Menlo Park 94025 unincorporated trap)
    const aduAddrRes = parseToolResult(
      await client.callTool({
        name: "adu_resolve_address",
        arguments: { address: "2111 Avy Ave, Menlo Park, CA 94025" },
      })
    );
    assert.equal(aduAddrRes.canonical_site, "https://adu.specverify.dev");
    assert.equal(aduAddrRes.matched, true);
    assert.equal(aduAddrRes.jurisdiction?.slug, "unincorporated-san-mateo-county-ca");
    console.log(
      `PASS [27/28] adu_resolve_address -> 2111 Avy Ave resolved to ${aduAddrRes.jurisdiction?.slug}`
    );

    // 24. Live call: adu_compare_jurisdictions
    const aduCmpRes = parseToolResult(
      await client.callTool({
        name: "adu_compare_jurisdictions",
        arguments: { slugs: ["san-jose-ca", "palo-alto-ca", "oakland-ca"] },
      })
    );
    assert.equal(aduCmpRes.canonical_site, "https://adu.specverify.dev");
    assert.equal(aduCmpRes.compared ?? aduCmpRes.comparison?.length, 3);
    console.log(
      `PASS [28/28] adu_compare_jurisdictions -> compared 3 CA ADU jurisdictions`
    );

    console.log("\nALL 28 MCP UNIT & LIVE STDIO TESTS PASSED (0 errors).");
  } finally {
    await client.close();
  }
}

runTests().catch((error) => {
  console.error("MCP TEST FAILED:", error);
  process.exit(1);
});
