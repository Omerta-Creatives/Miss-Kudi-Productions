import { NextRequest, NextResponse } from "next/server";
import {
  guardSameOriginMutation,
  requireAuthenticatedSession,
} from "../../lib/auth-server";
import {
  calculateProductionEstimate,
  computeDefaultSizeBreakdown,
  INITIAL_ORDERS,
  normalizeBranchId,
  parseQuantityBracketToDefaultUnits,
  ProductionOrder,
  SURULERE_BRANCH_ID,
} from "../../lib/production-os";
import {
  executeSqlQuery,
  getDatabaseConnectionString,
  insertProductionOrder,
} from "../../lib/database";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "../../lib/rate-limit";
import { recordAndDispatchNotification } from "../../lib/web-push-server";

// Server-side fallback store for API requests during runtime
const serverOrders: ProductionOrder[] = [...INITIAL_ORDERS];

export async function GET(request: NextRequest) {
  const { blocked, result } = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.inquiryRead
  );
  if (blocked) return blocked;

  const auth = await requireAuthenticatedSession(request, [
    "superadmin",
    "admin",
    "staff",
  ]);
  if (auth.denied) return attachRateLimitHeaders(auth.denied, result);

  if (getDatabaseConnectionString()) {
    try {
      const { rows } = await executeSqlQuery<Record<string, any>>(
        `SELECT * FROM production_orders ORDER BY created_at DESC LIMIT 100`
      );
      if (rows.length > 0) {
        const mapped: ProductionOrder[] = rows.map((r) => ({
          id: r.id,
          jobCode: r.job_code,
          offlineId: r.offline_id,
          branchId: normalizeBranchId(r.branch_id),
          company: r.company,
          email: r.email,
          phone: r.phone || "",
          garmentCategory: r.garment_category,
          quantityBracket: r.quantity_bracket,
          exactQuantity: Number(r.exact_quantity),
          specificationsReady: r.specifications_ready,
          details: r.details || "",
          stage: r.stage,
          sizeBreakdown:
            typeof r.size_breakdown === "string"
              ? JSON.parse(r.size_breakdown)
              : r.size_breakdown,
          estimatedUnitCostNgn: Number(r.estimated_unit_cost_ngn),
          totalQuoteNgn: Number(r.total_quote_ngn),
          estimatedFabricMeters: Number(r.estimated_fabric_meters),
          estimatedLeadWeeks: Number(r.estimated_lead_weeks),
          discountPercent: Number(r.discount_percent),
          promoCode: r.promo_code || undefined,
          assignedPatternDesigner: r.assigned_pattern_designer,
          assignedTailorLead: r.assigned_tailor_lead,
          assignedQcInspector: r.assigned_qc_inspector,
          unitsSewn: Number(r.units_sewn),
          unitsPassedQc: Number(r.units_passed_qc),
          unitsRework: Number(r.units_rework),
          targetDeliveryDate: r.target_delivery_date,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }));
        return attachRateLimitHeaders(
          NextResponse.json({
            ok: true,
            source: "postgresql",
            orders: mapped,
          }),
          result
        );
      }
    } catch {
      // Fall back to in-memory seed orders if table not initialized yet
    }
  }

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      source: "local_hybrid",
      orders: serverOrders,
    }),
    result
  );
}

export async function POST(request: Request) {
  const crossOriginBlocked = guardSameOriginMutation(request);
  if (crossOriginBlocked) return crossOriginBlocked;

  const { blocked, result } = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.inquirySubmit,
    undefined,
    "Too many production quote submissions. Please wait a few minutes before submitting another brief."
  );
  if (blocked) return blocked;

  const contentType = request.headers.get("content-type") || "";
  let payload: Record<string, any> = {};

  try {
    if (contentType.includes("application/json")) {
      payload = await request.json();
    } else {
      const form = await request.formData();
      form.forEach((value, key) => {
        payload[key] = String(value);
      });
    }
  } catch {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, message: "Malformed inquiry request payload." },
        { status: 400 }
      ),
      result
    );
  }

  const required = ["company", "email", "garment", "quantity", "details"];
  const missing = required.filter((key) => !String(payload[key] ?? "").trim());

  if (missing.length) {
    return attachRateLimitHeaders(
      NextResponse.json(
        {
          ok: false,
          message: `Please complete required fields: ${missing.join(", ")}.`,
        },
        { status: 400 }
      ),
      result
    );
  }

  const cleanCompany = String(payload.company).trim().slice(0, 140);
  const cleanEmail = String(payload.email).trim().toLowerCase().slice(0, 160);
  const cleanPhone = String(payload.phone || "").trim().slice(0, 40);
  const cleanGarment = String(payload.garment).trim().slice(0, 80);
  const cleanQuantityBracket = String(payload.quantity).trim().slice(0, 60);
  const cleanDetails = String(payload.details).trim().slice(0, 3000);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, message: "Please enter a valid contact email address." },
        { status: 400 }
      ),
      result
    );
  }

  const offlineId =
    String(payload.offlineId || "")
      .trim()
      .replace(/[^A-Za-z0-9_-]/g, "")
      .slice(0, 80) ||
    `mkp-offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const existing = serverOrders.find((o) => o.offlineId === offlineId);
  if (existing) {
    return attachRateLimitHeaders(
      NextResponse.json({
        ok: true,
        deduplicated: true,
        message: `Production inquiry ${existing.jobCode} already registered.`,
        order: existing,
      }),
      result
    );
  }

  const parsedExact = Number(payload.exactQuantity);
  const exactQuantity =
    Number.isFinite(parsedExact) && parsedExact > 0
      ? Math.min(250000, Math.round(parsedExact))
      : parseQuantityBracketToDefaultUnits(cleanQuantityBracket);

  const specificationsReady = String(
    payload.specifications || "Designs and patterns"
  ).slice(0, 80);

  const estimate = calculateProductionEstimate({
    garmentCategory: cleanGarment,
    exactQuantity,
    specificationsReady,
    promoCode: payload.promoCode
      ? String(payload.promoCode).slice(0, 32)
      : undefined,
  });

  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = String(Math.floor(100 + Math.random() * 900));
  const jobCode = `MKP-${dateStamp}-${suffix}`;

  const rawTargetDate = String(payload.targetDeliveryDate || "").trim();
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawTargetDate)
    ? rawTargetDate
    : new Date(Date.now() + estimate.estimatedLeadWeeks * 7 * 86400000)
        .toISOString()
        .slice(0, 10);

  const sizeBreakdown = computeDefaultSizeBreakdown(exactQuantity);

  const newOrder: ProductionOrder = {
    id: `ord-${Date.now()}`,
    jobCode,
    offlineId,
    branchId: SURULERE_BRANCH_ID,
    company: cleanCompany,
    email: cleanEmail,
    phone: cleanPhone,
    garmentCategory: cleanGarment,
    quantityBracket: cleanQuantityBracket,
    exactQuantity,
    specificationsReady,
    details: cleanDetails,
    stage: "01_brief",
    sizeBreakdown,
    estimatedUnitCostNgn: estimate.estimatedUnitCostNgn,
    totalQuoteNgn: estimate.totalQuoteNgn,
    estimatedFabricMeters: estimate.estimatedFabricMeters,
    estimatedLeadWeeks: estimate.estimatedLeadWeeks,
    discountPercent: estimate.combinedDiscountPercent,
    promoCode: estimate.promoApplied,
    assignedPatternDesigner: estimate.assignedPatternDesigner,
    assignedTailorLead: estimate.assignedTailorLead,
    assignedQcInspector: estimate.assignedQcInspector,
    unitsSewn: 0,
    unitsPassedQc: 0,
    unitsRework: 0,
    targetDeliveryDate: targetDate,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  serverOrders.unshift(newOrder);

  let persisted = false;
  try {
    persisted = await insertProductionOrder(newOrder);
  } catch {
    persisted = false;
  }

  // Push real-time notification to subscribed Plant Admins, Superadmin HQ & Pattern Studio
  await recordAndDispatchNotification({
    title: `New Production Brief · ${newOrder.jobCode}`,
    body: `${newOrder.company} requested ${newOrder.exactQuantity.toLocaleString()} pcs (${newOrder.garmentCategory}) · Est. ₦${newOrder.totalQuoteNgn.toLocaleString()}.`,
    category: "order_intake",
    priority: "high",
    url: `/tracker?job=${encodeURIComponent(newOrder.jobCode)}`,
    jobCode: newOrder.jobCode,
    actorName: newOrder.company,
    targetTiers: ["superadmin", "admin", "staff"],
    targetRoles: ["pattern_designer", "production_manager"],
  }).catch(() => {});

  return attachRateLimitHeaders(
    NextResponse.json(
      {
        ok: true,
        persisted,
        message: `Production Brief ${newOrder.jobCode} logged and assigned to ${newOrder.assignedPatternDesigner} (Pattern Studio).`,
        order: newOrder,
      },
      { status: 201 }
    ),
    result
  );
}
