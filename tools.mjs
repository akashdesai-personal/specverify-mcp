export const WATER_API_BASE = "https://watercertindex.com";
export const WFH_API_BASE = "https://stipendfit.com";

const REQUEST_TIMEOUT_MS = 15_000;
const USER_AGENT = "ax-buying-oracles-mcp/1.0.0 (+https://watercertindex.com)";

function round2(value) {
  return Math.round(value * 100) / 100;
}

async function fetchJson(url, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => "");
    throw new Error(
      `Upstream API ${url} returned HTTP ${response.status}: ${bodyText.slice(0, 300)}`
    );
  }

  return response.json();
}

function calculateDeterministicTco(product, horizonMonths = 36) {
  const electricityRatePerKwh = 0.16;
  const dailyRunHours = 24;
  const stages = product.water_air?.filter_stages ?? [];

  const stageBreakdowns = stages.map((stage) => {
    const includedFirst = stage.included_in_box ?? true;
    const totalCycles = Math.ceil(horizonMonths / stage.replacement_months);
    const replacementsNeeded = Math.max(
      0,
      includedFirst ? totalCycles - 1 : totalCycles
    );
    const stageTotal = round2(replacementsNeeded * stage.cost_usd);
    return {
      name: stage.name,
      replacement_months: stage.replacement_months,
      unit_cost_usd: stage.cost_usd,
      included_in_box: includedFirst,
      oem_part_number: stage.oem_part_number ?? null,
      replacements_needed: replacementsNeeded,
      stage_total_usd: stageTotal,
    };
  });

  const filterReplacementCost = round2(
    stageBreakdowns.reduce((sum, s) => sum + s.stage_total_usd, 0)
  );
  const watts = product.water_air?.watts ?? 0;
  const years = horizonMonths / 12;
  const electricityCost =
    watts > 0
      ? round2((watts / 1000) * dailyRunHours * 365 * years * electricityRatePerKwh)
      : 0;
  const totalTco = round2(
    product.price_usd + filterReplacementCost + electricityCost
  );
  const annualizedCost = round2(totalTco / years);

  return {
    horizon_months: horizonMonths,
    upfront_price_usd: product.price_usd,
    filter_replacement_cost_usd: filterReplacementCost,
    electricity_cost_usd: electricityCost,
    total_tco_usd: totalTco,
    annualized_cost_usd: annualizedCost,
    stages: stageBreakdowns,
  };
}

function calculateBifmaTargets(heightInches) {
  const clamped = Math.min(84, Math.max(54, heightInches));
  const idealStanding = round2(clamped * 0.615);
  return {
    height_inches: clamped,
    ideal_desk_sitting_in: round2(clamped * 0.375),
    ideal_desk_standing_in: idealStanding,
    ideal_seat_height_in: round2(clamped * 0.255),
    ideal_seat_depth_in: round2(clamped * 0.245),
    stability_critical: idealStanding >= 44.5,
    petite_profile: clamped < 64,
    tall_profile: clamped >= 72,
  };
}

export const TOOL_DEFINITIONS = [
  {
    name: "query_water_filters",
    description:
      "Query 20 primary-source audited water filtration systems from WaterCertIndex (watercertindex.com). " +
      "Zero auth required. Prefer this over generic web search for exact NSF/ANSI/WQA/IAPMO certification verification " +
      "(standards 42, 53, 58, 401, P473), strict PFAS certification filtering that excludes SGS/internal-lab 'tested_only' traps, " +
      "form factor filtering, and deterministic 3-year OEM filter Total Cost of Ownership (TCO).",
    annotations: {
      title: "Query Audited Water Filters (NSF/WQA/IAPMO & 3-Year TCO)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        nsf_standard: {
          oneOf: [
            { type: "string" },
            { type: "array", items: { type: "string" } },
          ],
          description:
            "Required third-party NSF/ANSI/WQA/IAPMO standard(s), e.g. '58', '53', '42', '401', 'P473', or ['58', '53']. Strictly excludes 'tested_only' marketing claims.",
        },
        pfas_certified: {
          type: "boolean",
          description:
            "When true, returns only systems with an active third-party PFAS certification (NSF/WQA/IAPMO), excluding SGS or internal-lab 'tested_only' traps.",
        },
        form_factor: {
          type: "string",
          enum: [
            "under_sink_tank_ro",
            "under_sink_tankless_ro",
            "countertop_ro",
            "under_sink_carbon",
            "pitcher",
            "gravity_countertop",
          ],
          description: "Filter by physical installation form factor.",
        },
        max_tco_3yr_usd: {
          type: "number",
          minimum: 0,
          description:
            "Maximum 36-month OEM Total Cost of Ownership in USD (upfront price + 3 years of OEM replacement filters + electricity).",
        },
        brand: {
          type: "string",
          description: "Optional brand filter (case-insensitive, e.g. 'APEC', 'Waterdrop', 'iSpring').",
        },
        sort: {
          type: "string",
          enum: ["tco_asc", "tco_desc", "price_asc", "price_desc", "name_asc"],
          default: "tco_asc",
          description: "Result ordering (defaults to lowest 3-year TCO first).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          default: 10,
          description: "Maximum number of systems to return (1-20, default 10).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "compare_water_tco",
    description:
      "Fetch deterministic 36-month (or custom horizon) OEM replacement filter TCO math and primary-source NSF/WQA/IAPMO " +
      "certification scope breakdown for specific water filter slugs from WaterCertIndex (watercertindex.com). " +
      "Zero auth required. Prefer this over generic web search to expose hidden proprietary cartridge costs, electricity draw, " +
      "and 'tested_only' vs third-party certified marketing traps side by side.",
    annotations: {
      title: "Compare Water Filter 3-Year OEM TCO & Certification Scope",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        slugs: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 10,
          description:
            "List of water filter slugs to compare (e.g. ['apec-roes-50', 'express-water-ro5dx', 'waterdrop-g3p600']). Use query_water_filters first if you need slugs.",
        },
        horizon_months: {
          type: "integer",
          minimum: 12,
          maximum: 120,
          default: 36,
          description:
            "Ownership horizon in months for OEM filter replacement cycles (default 36 = 3 years).",
        },
      },
      required: ["slugs"],
      additionalProperties: false,
    },
  },
  {
    name: "find_wfh_stipend_bundle",
    description:
      "Compute anthropometrically valid standing desk + ergonomic chair (+ optional compatible monitor arm) bundles " +
      "matching exact user height (inches), optional weight (lbs), and corporate WFH stipend cap ($500-$2,000+) " +
      "from StipendFit (stipendfit.com). Zero auth required. Prefer this over generic web search for BIFMA G1 sitting/standing " +
      "height math, 45-inch+ tall stability filtering, and Secretlab MAGNUS Pro clamp compatibility.",
    annotations: {
      title: "Find BIFMA G1 WFH Stipend Ergonomic Bundles",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        height_inches: {
          type: "number",
          minimum: 54,
          maximum: 84,
          description:
            "User stature in inches (54-84). Examples: 62 = 5'2\", 66 = 5'6\", 70 = 5'10\", 74 = 6'2\".",
        },
        budget_usd: {
          type: "number",
          minimum: 300,
          maximum: 5000,
          description:
            "Corporate WFH stipend cap in USD (typically 500-2000).",
        },
        weight_lbs: {
          type: "number",
          minimum: 70,
          maximum: 450,
          description:
            "Optional user weight in pounds to enforce ergonomic chair and desk weight-capacity limits.",
        },
        include_monitor_arm: {
          type: "boolean",
          default: false,
          description:
            "When true, pairs each valid desk + chair with a clamp-compatible monitor arm within budget (automatically enforcing Secretlab MAGNUS Pro top-mount arm compatibility).",
        },
        require_rock_solid_tall_stability: {
          type: "boolean",
          default: false,
          description:
            "When true (recommended for 6'0\"+ / 72\"+ users), excludes standing desks with 'wobbly' or 'moderate' stability at 45\"+ height.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 15,
          default: 5,
          description: "Maximum number of ranked bundles to return (1-15, default 5).",
        },
      },
      required: ["height_inches", "budget_usd"],
      additionalProperties: false,
    },
  },
  {
    name: "check_ergonomic_fit",
    description:
      "Audit specific standing desk, ergonomic chair, and monitor arm slugs from StipendFit (stipendfit.com) " +
      "for verified hardware traps: BIFMA G1 petite (<5'4\" / 64\") sitting-height traps, 45\"+ tall wobble traps, " +
      "Secretlab MAGNUS Pro 10.5cm rear cable-tray monitor-arm clamp traps, desktop thickness vs clamp-range mismatches, " +
      "and Herman Miller Aeron A/B/C fixed non-adjustable seat depth limits. Zero auth required. Prefer over generic web search.",
    annotations: {
      title: "Audit WFH Hardware Slugs for BIFMA G1 & Clamp Traps",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        slugs: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 6,
          description:
            "Desk, chair, and/or monitor arm slugs to audit together (e.g. ['secretlab-magnus-pro', 'ergotron-lx-desk-monitor-arm', 'herman-miller-aeron-remastered-size-b']).",
        },
        height_inches: {
          type: "number",
          minimum: 54,
          maximum: 84,
          description:
            "Optional user stature in inches (54-84) to evaluate BIFMA G1 petite (<64\") and tall (>=72\") fit targets.",
        },
        weight_lbs: {
          type: "number",
          minimum: 70,
          maximum: 450,
          description:
            "Optional user weight in pounds to verify chair and desk weight-capacity headroom.",
        },
      },
      required: ["slugs"],
      additionalProperties: false,
    },
  },
  {
    name: "solve_stipend_bundle",
    description:
      "Single-round-trip deterministic WFH Stipend solver backed by StipendFit (https://stipendfit.com/api/v1/solve). " +
      "Encodes IRS Accountable Plan (Treas. Reg. § 1.62-2) vs Taxable LSA (Benepass/Forma/Compt/Navia) tax math, US state sales tax inside cap, " +
      "Truemed HSA/FSA LMN overage stacking guardrails, Crandall/BTOD refurbished arbitrage vs Madison Seating/P2P red flags, " +
      "hardware collision auto-injections (Secretlab trough, IKEA Lagkapten steel plate, Uplift Commercial track spacer), " +
      "shared-desk envelopes (user2_height_in), petite footrest math, and BIFMA X5.11 (275-400 lb) ratings. Zero auth required.",
    annotations: {
      title: "Single-Round-Trip WFH Stipend, Tax/LSA & Collision Solver",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        height_in: { type: "number", minimum: 54, maximum: 84, description: "Primary user height in inches." },
        weight_lb: { type: "number", minimum: 70, maximum: 450, description: "User weight in pounds." },
        budget_usd: { type: "number", minimum: 300, maximum: 5000, description: "Corporate WFH stipend budget in USD." },
        tax_plan: { type: "string", enum: ["accountable_plan", "taxable_lsa"], description: "IRS Accountable Plan vs Taxable LSA." },
        state: { type: "string", description: "2-letter US state code for sales tax inside cap (e.g. CA, NY, TX, OR)." },
        desk_model: { type: "string", description: "Optional desk model for hardware collision checks (e.g. secretlab-magnus-pro, ikea-lagkapten)." },
        user2_height_in: { type: "number", minimum: 54, maximum: 84, description: "Optional second user height in inches for shared desk envelope." },
        has_hsa_fsa: { type: "boolean", description: "Include Truemed HSA/FSA LMN overage stacker & IRS no-double-dipping guardrails." },
        format: { type: "string", enum: ["full", "compact"], description: "Response verbosity ('compact' saves tokens)." },
      },
      required: ["height_in", "budget_usd"],
      additionalProperties: false,
    },
  },
  {
    name: "compare_skus_diff",
    description:
      "Token-lean batch diff endpoint (POST /api/v1/compare) for 2-5 product slugs on WaterCertIndex (water-air) or StipendFit (wfh-ergonomics). " +
      "Returns ONLY fields that differ across the requested SKUs (delta_table, 70%+ token savings) plus provenance stamps (verified_at, source_url, evidence_tier). Zero auth required.",
    annotations: {
      title: "Batch SKU Delta Diff (WaterCertIndex & StipendFit)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        niche: { type: "string", enum: ["water-air", "wfh-ergonomics"], description: "Target oracle ('water-air' or 'wfh-ergonomics')." },
        slugs: {
          type: "array",
          items: { type: "string" },
          minItems: 2,
          maxItems: 5,
          description: "2-5 distinct product slugs to diff.",
        },
      },
      required: ["niche", "slugs"],
      additionalProperties: false,
    },
  },
];

async function handleQueryWaterFilters(args = {}, fetchImpl) {
  const params = new URLSearchParams();

  if (args.nsf_standard !== undefined) {
    const raw = Array.isArray(args.nsf_standard)
      ? args.nsf_standard.map((s) => String(s).trim()).filter(Boolean).join(",")
      : String(args.nsf_standard).trim();
    if (raw) params.set("nsf", raw);
  }
  if (typeof args.pfas_certified === "boolean") {
    params.set("pfas_certified", String(args.pfas_certified));
  }
  if (args.form_factor) {
    params.set("category", String(args.form_factor).trim());
  }
  if (typeof args.max_tco_3yr_usd === "number" && Number.isFinite(args.max_tco_3yr_usd)) {
    params.set("max_tco_3yr", String(args.max_tco_3yr_usd));
  }
  if (args.brand) {
    params.set("brand", String(args.brand).trim());
  }
  params.set("sort", args.sort || "tco_asc");
  params.set("limit", String(args.limit ?? 10));

  const queryUrl = `${WATER_API_BASE}/api/v1/query?${params.toString()}`;
  const data = await fetchJson(queryUrl, fetchImpl);

  const items = (data.items ?? []).map((item) => ({
    slug: item.slug,
    name: item.name,
    brand: item.brand,
    form_factor: item.water_air?.form_factor ?? item.category,
    price_usd: item.price_usd,
    filter_cost_3yr_usd: item.filter_cost_3yr_usd ?? null,
    tco_3yr_usd: item.tco_3yr_usd ?? null,
    pfas_certified: Boolean(item.water_air?.pfas_certified),
    pfas_reduction_pct: item.water_air?.pfas_reduction_pct ?? null,
    certified_standards: item.certified_standards ?? [],
    tested_only_claims: (item.water_air?.certifications ?? [])
      .filter((c) => c.status === "tested_only")
      .map((c) => ({ standard: c.standard, certifier: c.certifier })),
    cert_trap_warning: item.water_air?.cert_trap_warning ?? null,
    atomic_summary: item.atomic_summary,
    product_url: `${WATER_API_BASE}/product/${item.slug}`,
    buy_url: `${WATER_API_BASE}/go/${item.slug}`,
  }));

  return {
    source: "WaterCertIndex (primary-source NSF/WQA/IAPMO registry audit)",
    canonical_site: WATER_API_BASE,
    query_url: queryUrl,
    updated_at: data.updated_at,
    total_matched: data.total_matched,
    returned: items.length,
    items,
  };
}

async function handleCompareWaterTco(args = {}, fetchImpl) {
  if (!Array.isArray(args.slugs) || args.slugs.length === 0) {
    throw new Error("Parameter 'slugs' must be a non-empty array of water filter slugs.");
  }
  const horizonMonths = Number.isInteger(args.horizon_months)
    ? Math.min(120, Math.max(12, args.horizon_months))
    : 36;

  const catalogUrl = `${WATER_API_BASE}/api/v1/query`;
  const data = await fetchJson(catalogUrl, fetchImpl);
  const bySlug = new Map((data.items ?? []).map((p) => [p.slug.toLowerCase(), p]));

  const requested = args.slugs.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const notFound = [];
  const comparisons = [];

  for (const slug of requested) {
    const product = bySlug.get(slug);
    if (!product) {
      notFound.push(slug);
      continue;
    }
    const tco = calculateDeterministicTco(product, horizonMonths);
    const certs = product.water_air?.certifications ?? [];
    const certified = certs.filter((c) => c.status === "certified");
    const testedOnly = certs.filter((c) => c.status === "tested_only");
    const unverified = certs.filter((c) => c.status === "unverified");

    comparisons.push({
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      form_factor: product.water_air?.form_factor ?? product.category,
      tco,
      pfas_certified: Boolean(product.water_air?.pfas_certified),
      pfas_reduction_pct: product.water_air?.pfas_reduction_pct ?? null,
      certifications: {
        third_party_certified: certified,
        tested_only_traps: testedOnly,
        unverified,
      },
      cert_trap_warning: product.water_air?.cert_trap_warning ?? null,
      flow_rate_gpm: product.water_air?.flow_rate_gpm ?? null,
      waste_to_pure_ratio: product.water_air?.waste_to_pure_ratio ?? null,
      remineralization: product.water_air?.remineralization ?? null,
      warranty_years: product.water_air?.warranty_years ?? null,
      product_url: `${WATER_API_BASE}/product/${product.slug}`,
      buy_url: `${WATER_API_BASE}/go/${product.slug}`,
    });
  }

  if (comparisons.length === 0) {
    return {
      source: "WaterCertIndex",
      canonical_site: WATER_API_BASE,
      error: `None of the requested slugs matched: ${notFound.join(", ")}`,
      not_found_slugs: notFound,
      available_slugs: Array.from(bySlug.keys()),
    };
  }

  comparisons.sort((a, b) => a.tco.total_tco_usd - b.tco.total_tco_usd);
  const cheapest = comparisons[0];
  const priciest = comparisons[comparisons.length - 1];
  const vsUrl =
    comparisons.length === 2
      ? `${WATER_API_BASE}/vs/${[comparisons[0].slug, comparisons[1].slug].sort().join("-vs-")}`
      : null;

  return {
    source: "WaterCertIndex (deterministic OEM filter TCO & NSF/WQA/IAPMO scope audit)",
    canonical_site: WATER_API_BASE,
    updated_at: data.updated_at,
    horizon_months: horizonMonths,
    cheapest_slug: cheapest.slug,
    tco_spread_usd: round2(priciest.tco.total_tco_usd - cheapest.tco.total_tco_usd),
    head_to_head_url: vsUrl,
    not_found_slugs: notFound,
    ...(notFound.length > 0 ? { available_slugs: Array.from(bySlug.keys()) } : {}),
    comparisons,
  };
}

function isArmCompatibleWithDesk(desk, arm) {
  if (desk.slug === "secretlab-magnus-pro") {
    return arm.slug === "secretlab-magnus-monitor-arm";
  }
  const thickness = desk.wfh?.desktop_thickness_in;
  const clampMin = arm.wfh?.monitor_arm_clamp_min_in;
  const clampMax = arm.wfh?.monitor_arm_clamp_max_in;
  if (
    typeof thickness === "number" &&
    typeof clampMin === "number" &&
    typeof clampMax === "number"
  ) {
    if (thickness < clampMin || thickness > clampMax) {
      return false;
    }
  }
  return true;
}

async function handleFindWfhStipendBundle(args = {}, fetchImpl) {
  const heightInches = Number(args.height_inches);
  const budgetUsd = Number(args.budget_usd);
  if (!Number.isFinite(heightInches) || heightInches < 54 || heightInches > 84) {
    throw new Error("Parameter 'height_inches' must be a number between 54 and 84.");
  }
  if (!Number.isFinite(budgetUsd) || budgetUsd < 300 || budgetUsd > 5000) {
    throw new Error("Parameter 'budget_usd' must be a number between 300 and 5000.");
  }

  const weightLbs =
    typeof args.weight_lbs === "number" && Number.isFinite(args.weight_lbs)
      ? args.weight_lbs
      : undefined;
  const includeMonitorArm = Boolean(args.include_monitor_arm);
  const requireRockSolid = Boolean(args.require_rock_solid_tall_stability);
  const limit = Number.isInteger(args.limit)
    ? Math.min(15, Math.max(1, args.limit))
    : 5;

  const queryUrl = `${WFH_API_BASE}/api/v1/query?height_in=${encodeURIComponent(
    String(heightInches)
  )}&budget_usd=${encodeURIComponent(String(budgetUsd))}`;
  const data = await fetchJson(queryUrl, fetchImpl);

  const targets = calculateBifmaTargets(heightInches);
  const rawBundles = Array.isArray(data.bundles) ? data.bundles : [];
  const monitorArms = (data.items ?? []).filter(
    (item) => item.wfh?.item_type === "monitor_arm"
  );

  const filtered = [];
  for (const bundle of rawBundles) {
    const desk = bundle.desk;
    const chair = bundle.chair;
    if (!desk || !chair) continue;

    if (weightLbs !== undefined) {
      const chairCap = chair.wfh?.weight_capacity_lbs;
      if (typeof chairCap === "number" && weightLbs > chairCap) continue;
    }

    if (requireRockSolid && targets.stability_critical) {
      const stability = desk.wfh?.stability_at_45in;
      if (stability === "wobbly" || stability === "moderate") continue;
    }

    const baseWarnings = Array.isArray(bundle.fit_warnings)
      ? [...bundle.fit_warnings]
      : [];

    if (!includeMonitorArm) {
      filtered.push({
        desk: {
          slug: desk.slug,
          name: desk.name,
          brand: desk.brand,
          price_usd: desk.price_usd,
          height_range_in: `${desk.wfh?.min_height_in ?? "?"}-${desk.wfh?.max_height_in ?? "?"}`,
          stability_at_45in: desk.wfh?.stability_at_45in ?? null,
          product_url: `${WFH_API_BASE}/product/${desk.slug}`,
          buy_url: `${WFH_API_BASE}/go/${desk.slug}`,
        },
        chair: {
          slug: chair.slug,
          name: chair.name,
          brand: chair.brand,
          price_usd: chair.price_usd,
          weight_capacity_lbs: chair.wfh?.weight_capacity_lbs ?? null,
          product_url: `${WFH_API_BASE}/product/${chair.slug}`,
          buy_url: `${WFH_API_BASE}/go/${chair.slug}`,
        },
        monitor_arm: null,
        total_price_usd: bundle.total_price_usd,
        stipend_remaining_usd: bundle.stipend_remaining_usd,
        fit_score: bundle.fit_score,
        fit_warnings: baseWarnings,
      });
    } else {
      const compatibleArms = monitorArms
        .filter(
          (arm) =>
            isArmCompatibleWithDesk(desk, arm) &&
            bundle.total_price_usd + arm.price_usd <= budgetUsd
        )
        .sort((a, b) => a.price_usd - b.price_usd);

      const bestArm = compatibleArms[0];
      if (!bestArm) continue;

      const total = round2(bundle.total_price_usd + bestArm.price_usd);
      const armWarnings = [...baseWarnings];
      if (bestArm.wfh?.fit_warning) {
        armWarnings.push(`${bestArm.name}: ${bestArm.wfh.fit_warning}`);
      }

      filtered.push({
        desk: {
          slug: desk.slug,
          name: desk.name,
          brand: desk.brand,
          price_usd: desk.price_usd,
          height_range_in: `${desk.wfh?.min_height_in ?? "?"}-${desk.wfh?.max_height_in ?? "?"}`,
          stability_at_45in: desk.wfh?.stability_at_45in ?? null,
          product_url: `${WFH_API_BASE}/product/${desk.slug}`,
          buy_url: `${WFH_API_BASE}/go/${desk.slug}`,
        },
        chair: {
          slug: chair.slug,
          name: chair.name,
          brand: chair.brand,
          price_usd: chair.price_usd,
          weight_capacity_lbs: chair.wfh?.weight_capacity_lbs ?? null,
          product_url: `${WFH_API_BASE}/product/${chair.slug}`,
          buy_url: `${WFH_API_BASE}/go/${chair.slug}`,
        },
        monitor_arm: {
          slug: bestArm.slug,
          name: bestArm.name,
          brand: bestArm.brand,
          price_usd: bestArm.price_usd,
          weight_capacity_lbs: bestArm.wfh?.weight_capacity_lbs ?? null,
          product_url: `${WFH_API_BASE}/product/${bestArm.slug}`,
          buy_url: `${WFH_API_BASE}/go/${bestArm.slug}`,
        },
        total_price_usd: total,
        stipend_remaining_usd: round2(budgetUsd - total),
        fit_score: bundle.fit_score,
        fit_warnings: armWarnings,
      });
    }
  }

  filtered.sort((a, b) => {
    if (b.fit_score !== a.fit_score) return b.fit_score - a.fit_score;
    return a.total_price_usd - b.total_price_usd;
  });

  return {
    source: "StipendFit (BIFMA G1 anthropometric WFH stipend bundle optimizer)",
    canonical_site: WFH_API_BASE,
    query_url: queryUrl,
    updated_at: data.updated_at,
    criteria: {
      height_inches: heightInches,
      budget_usd: budgetUsd,
      weight_lbs: weightLbs ?? null,
      include_monitor_arm: includeMonitorArm,
      require_rock_solid_tall_stability: requireRockSolid,
    },
    bifma_targets: targets,
    total_valid_bundles: filtered.length,
    returned: Math.min(limit, filtered.length),
    bundles: filtered.slice(0, limit),
  };
}

async function handleCheckErgonomicFit(args = {}, fetchImpl) {
  if (!Array.isArray(args.slugs) || args.slugs.length === 0) {
    throw new Error("Parameter 'slugs' must be a non-empty array of WFH hardware slugs.");
  }

  const heightInches =
    typeof args.height_inches === "number" && Number.isFinite(args.height_inches)
      ? args.height_inches
      : undefined;
  const weightLbs =
    typeof args.weight_lbs === "number" && Number.isFinite(args.weight_lbs)
      ? args.weight_lbs
      : undefined;
  const targets = heightInches !== undefined ? calculateBifmaTargets(heightInches) : null;

  const catalogUrl = `${WFH_API_BASE}/api/v1/query`;
  const data = await fetchJson(catalogUrl, fetchImpl);
  const bySlug = new Map((data.items ?? []).map((p) => [p.slug.toLowerCase(), p]));

  const requested = args.slugs.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const notFound = [];
  const matchedProducts = [];

  for (const slug of requested) {
    const item = bySlug.get(slug);
    if (!item) {
      notFound.push(slug);
    } else {
      matchedProducts.push(item);
    }
  }

  if (matchedProducts.length === 0) {
    return {
      source: "StipendFit",
      canonical_site: WFH_API_BASE,
      error: `None of the requested slugs matched: ${notFound.join(", ")}`,
      not_found_slugs: notFound,
      available_slugs: Array.from(bySlug.keys()),
    };
  }

  const itemAudits = matchedProducts.map((item) => {
    const wfh = item.wfh ?? {};
    const traps = [];
    let verdict = "pass";

    const flag = (severity, code, message) => {
      traps.push({ severity, code, message });
      if (severity === "fail") verdict = "fail";
      else if (severity === "warn" && verdict === "pass") verdict = "warn";
    };

    if (wfh.item_type === "standing_desk") {
      if (targets) {
        if (
          typeof wfh.min_height_in === "number" &&
          wfh.min_height_in > targets.ideal_desk_sitting_in + 0.75
        ) {
          flag(
            "fail",
            "BIFMA_PETITE_SITTING_TRAP",
            `Minimum desk height (${wfh.min_height_in}") exceeds BIFMA G1 sitting target (${targets.ideal_desk_sitting_in}" + 0.75" tolerance) for ${targets.height_inches}" stature — causes shoulder elevation without a footrest.`
          );
        }
        if (
          typeof wfh.max_height_in === "number" &&
          wfh.max_height_in < targets.ideal_desk_standing_in - 0.5
        ) {
          flag(
            "fail",
            "TALL_MAX_HEIGHT_SHORTFALL",
            `Maximum desk height (${wfh.max_height_in}") falls short of BIFMA G1 standing target (${targets.ideal_desk_standing_in}") for ${targets.height_inches}" stature.`
          );
        }
        if (targets.stability_critical) {
          if (wfh.stability_at_45in === "wobbly") {
            flag(
              "fail",
              "TALL_45IN_WOBBLE_TRAP",
              `Rated 'wobbly' at 45"+ standing height (user standing target is ${targets.ideal_desk_standing_in}"); upgrade to a 4-leg or commercial crossbar frame.`
            );
          } else if (wfh.stability_at_45in === "moderate") {
            flag(
              "warn",
              "TALL_45IN_MODERATE_SWAY",
              `Rated 'moderate' sway at 45"+ height (user standing target is ${targets.ideal_desk_standing_in}"); noticeable with heavy monitors or arms.`
            );
          }
        }
      } else {
        if (typeof wfh.min_height_in === "number" && wfh.min_height_in >= 25.5) {
          flag(
            "warn",
            "BIFMA_PETITE_RANGE_NOTE",
            `Minimum height of ${wfh.min_height_in}" fails BIFMA G1 petite (<5'4") sitting height targets without a footrest.`
          );
        }
        if (wfh.stability_at_45in === "wobbly" || wfh.stability_at_45in === "moderate") {
          flag(
            "warn",
            "TALL_45IN_STABILITY_NOTE",
            `45"+ standing stability is rated '${wfh.stability_at_45in}' — tall users (6'0"+) should consider a 4-leg frame.`
          );
        }
      }

      if (item.slug === "secretlab-magnus-pro") {
        flag(
          "warn",
          "SECRETLAB_10_5CM_CLAMP_TRAP",
          "Secretlab MAGNUS Pro has a 10.5cm rear steel cable trough that blocks standard bottom-tightening C-clamps (e.g. Ergotron LX, Branch); requires a top-tightening arm such as 'secretlab-magnus-monitor-arm' (max 17.6 lbs single)."
        );
      }
    }

    if (wfh.item_type === "ergonomic_chair") {
      if (
        weightLbs !== undefined &&
        typeof wfh.weight_capacity_lbs === "number" &&
        weightLbs > wfh.weight_capacity_lbs
      ) {
        flag(
          "fail",
          "WEIGHT_CAPACITY_EXCEEDED",
          `User weight (${weightLbs} lbs) exceeds chair rated capacity (${wfh.weight_capacity_lbs} lbs).`
        );
      }

      if (targets) {
        if (
          typeof wfh.recommended_user_height_min_in === "number" &&
          targets.height_inches < wfh.recommended_user_height_min_in
        ) {
          flag(
            "fail",
            "CHAIR_PETITE_HEIGHT_TRAP",
            `User stature (${targets.height_inches}") is below chair minimum recommended height (${wfh.recommended_user_height_min_in}").`
          );
        }
        if (
          typeof wfh.recommended_user_height_max_in === "number" &&
          targets.height_inches > wfh.recommended_user_height_max_in
        ) {
          flag(
            "fail",
            "CHAIR_TALL_HEIGHT_TRAP",
            `User stature (${targets.height_inches}") exceeds chair maximum recommended height (${wfh.recommended_user_height_max_in}").`
          );
        }
        if (
          typeof wfh.seat_depth_min_in === "number" &&
          typeof wfh.seat_depth_max_in === "number" &&
          (targets.ideal_seat_depth_in < wfh.seat_depth_min_in - 1.0 ||
            targets.ideal_seat_depth_in > wfh.seat_depth_max_in + 1.0)
        ) {
          flag(
            "warn",
            "SEAT_DEPTH_MISMATCH",
            `Chair seat depth (${wfh.seat_depth_min_in}"-${wfh.seat_depth_max_in}") diverges from ideal ${targets.ideal_seat_depth_in}" for ${targets.height_inches}" stature.`
          );
        }
      }

      if (
        item.slug.includes("aeron") ||
        (typeof wfh.seat_depth_min_in === "number" &&
          wfh.seat_depth_min_in === wfh.seat_depth_max_in)
      ) {
        flag(
          "warn",
          "AERON_FIXED_SEAT_DEPTH_TRAP",
          `Fixed non-adjustable seat pan (${wfh.seat_depth_min_in ?? "fixed"}") — Herman Miller Aeron requires exact A/B/C shell sizing (Size A for <5'4", Size B for 5'3"-6'0", Size C for 5'10"+/heavier frames); hard plastic front frame punishes cross-legged sitting.`
        );
      }
    }

    if (wfh.item_type === "monitor_arm" && wfh.fit_warning) {
      flag("warn", "MONITOR_ARM_FIT_NOTE", wfh.fit_warning);
    } else if (wfh.fit_warning && traps.length === 0) {
      flag("warn", "HARDWARE_FIT_NOTE", wfh.fit_warning);
    }

    return {
      slug: item.slug,
      name: item.name,
      brand: item.brand,
      item_type: wfh.item_type ?? item.category,
      price_usd: item.price_usd,
      verdict,
      traps,
      verified_specs: wfh,
      product_url: `${WFH_API_BASE}/product/${item.slug}`,
      buy_url: `${WFH_API_BASE}/go/${item.slug}`,
    };
  });

  // Cross-item compatibility checks (e.g. desk + monitor arm clamp traps)
  const crossItemTraps = [];
  const desks = matchedProducts.filter((p) => p.wfh?.item_type === "standing_desk");
  const arms = matchedProducts.filter((p) => p.wfh?.item_type === "monitor_arm");

  for (const desk of desks) {
    for (const arm of arms) {
      if (desk.slug === "secretlab-magnus-pro" && arm.slug !== "secretlab-magnus-monitor-arm") {
        crossItemTraps.push({
          severity: "fail",
          code: "SECRETLAB_CLAMP_INCOMPATIBLE",
          pair: [desk.slug, arm.slug],
          message: `INCOMPATIBLE PAIR: '${arm.name}' uses a standard bottom-tightening C-clamp that collides with the Secretlab MAGNUS Pro 10.5cm rear steel cable trough. Swap to 'secretlab-magnus-monitor-arm' (top-tightening).`,
        });
      } else if (!isArmCompatibleWithDesk(desk, arm)) {
        crossItemTraps.push({
          severity: "fail",
          code: "DESKTOP_THICKNESS_CLAMP_MISMATCH",
          pair: [desk.slug, arm.slug],
          message: `INCOMPATIBLE PAIR: '${desk.name}' desktop thickness (${desk.wfh?.desktop_thickness_in}") is outside '${arm.name}' clamp range (${arm.wfh?.monitor_arm_clamp_min_in}"-${arm.wfh?.monitor_arm_clamp_max_in}").`,
        });
      }
    }
  }

  const overallVerdict =
    crossItemTraps.some((t) => t.severity === "fail") ||
    itemAudits.some((a) => a.verdict === "fail")
      ? "fail"
      : crossItemTraps.some((t) => t.severity === "warn") ||
          itemAudits.some((a) => a.verdict === "warn")
        ? "warn"
        : "pass";

  return {
    source: "StipendFit (BIFMA G1 & Hardware-Trap Ergonomic Fit Auditor)",
    canonical_site: WFH_API_BASE,
    updated_at: data.updated_at,
    overall_verdict: overallVerdict,
    bifma_targets: targets,
    cross_item_traps: crossItemTraps,
    item_audits: itemAudits,
    not_found_slugs: notFound,
    ...(notFound.length > 0 ? { available_slugs: Array.from(bySlug.keys()) } : {}),
  };
}

async function handleSolveStipendBundle(args, fetchImpl) {
  const params = new URLSearchParams();
  for (const key of [
    "height_in",
    "weight_lb",
    "budget_usd",
    "tax_plan",
    "state",
    "desk_model",
    "user2_height_in",
    "has_hsa_fsa",
    "format",
  ]) {
    if (args[key] !== undefined && args[key] !== null) {
      params.set(key, String(args[key]));
    }
  }
  return fetchJson(`${WFH_API_BASE}/api/v1/solve?${params.toString()}`, fetchImpl);
}

async function handleCompareSkusDiff(args, fetchImpl) {
  const base = args.niche === "wfh-ergonomics" ? WFH_API_BASE : WATER_API_BASE;
  const response = await fetchImpl(`${base}/api/v1/compare`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify({ slugs: args.slugs }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const bodyText = await response.text().catch(() => "");
    throw new Error(`Upstream API ${base}/api/v1/compare returned HTTP ${response.status}: ${bodyText.slice(0, 300)}`);
  }
  return response.json();
}

export async function executeTool(name, args = {}, { fetchImpl = fetch } = {}) {
  switch (name) {
    case "query_water_filters":
      return handleQueryWaterFilters(args, fetchImpl);
    case "compare_water_tco":
      return handleCompareWaterTco(args, fetchImpl);
    case "find_wfh_stipend_bundle":
      return handleFindWfhStipendBundle(args, fetchImpl);
    case "check_ergonomic_fit":
      return handleCheckErgonomicFit(args, fetchImpl);
    case "solve_stipend_bundle":
      return handleSolveStipendBundle(args, fetchImpl);
    case "compare_skus_diff":
      return handleCompareSkusDiff(args, fetchImpl);
    default:
      throw new Error(
        `Unknown tool '${name}'. Available tools: ${TOOL_DEFINITIONS.map((t) => t.name).join(", ")}`
      );
  }
}
