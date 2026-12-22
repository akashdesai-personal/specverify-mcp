import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, "index.mjs");

function parseToolResult(result) {
  assert.notEqual(result.isError, true, `Tool returned error: ${JSON.stringify(result)}`);
  assert.ok(Array.isArray(result.content) && result.content.length > 0, "Expected non-empty content array");
  const textBlock = result.content.find((c) => c.type === "text");
  assert.ok(textBlock && typeof textBlock.text === "string", "Expected text content block");
  return JSON.parse(textBlock.text);
}

async function runTests() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
    stderr: "pipe",
  });

  const client = new Client(
    { name: "ax-buying-oracles-mcp-test", version: "1.0.0" },
    { capabilities: {} }
  );

  await client.connect(transport);

  try {
    // 1. Verify tools/list returns all 8 expected tools with AX-SEO descriptions
    const listed = await client.listTools();
    const names = listed.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "check_ergonomic_fit",
      "compare_str_markets",
      "compare_water_tco",
      "find_wfh_stipend_bundle",
      "get_str_jurisdiction",
      "list_str_markets",
      "query_water_filters",
      "resolve_str_address",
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
    console.log("PASS [1/8] tools/list -> 8 AX-SEO tools verified:", names.join(", "));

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
      `PASS [2/5] query_water_filters -> ${waterRes.returned}/${waterRes.total_matched} certified systems (top: ${waterRes.items[0].slug}, 3yr TCO $${waterRes.items[0].tco_3yr_usd})`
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
      `PASS [3/5] compare_water_tco -> cheapest=${tcoRes.cheapest_slug}, spread=$${tcoRes.tco_spread_usd}, tested_only traps surfaced`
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
      `PASS [4/5] find_wfh_stipend_bundle -> ${bundleRes.total_valid_bundles} valid bundles (top: ${bundleRes.bundles[0].desk.slug} + ${bundleRes.bundles[0].chair.slug} + ${bundleRes.bundles[0].monitor_arm.slug} = $${bundleRes.bundles[0].total_price_usd})`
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
      `PASS [5/8] check_ergonomic_fit -> verdict=${fitRes.overall_verdict}, cross_item_traps=${fitRes.cross_item_traps.length}, all 3 hardware traps caught`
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
    console.log(`PASS [6/8] list_str_markets -> ${strListRes.returned}/${strListRes.total_matched} CA markets`);

    // 7. Live call: get_str_jurisdiction
    const strDetailRes = parseToolResult(
      await client.callTool({
        name: "get_str_jurisdiction",
        arguments: { slug: "south-lake-tahoe-ca" },
      })
    );
    assert.equal(strDetailRes.slug, "south-lake-tahoe-ca");
    assert.ok(strDetailRes.official_source_url.startsWith("https://"));
    console.log(`PASS [7/8] get_str_jurisdiction -> ${strDetailRes.slug} (${strDetailRes.investor_non_owner_occupied_legal})`);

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
    console.log(`PASS [8/8] compare_str_markets -> ${strVsRes.canonical_url}`);

    console.log("\nALL 8 LIVE MCP STDIO TESTS PASSED (0 errors).");
  } finally {
    await client.close();
  }
}

runTests().catch((error) => {
  console.error("MCP TEST FAILED:", error);
  process.exit(1);
});
