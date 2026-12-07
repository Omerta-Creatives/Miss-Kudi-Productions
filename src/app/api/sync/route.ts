import { NextRequest, NextResponse } from "next/server";
import {
  guardSameOriginMutation,
  resolveRequestSession,
} from "../../lib/auth-server";
import {
  executeSqlQuery,
  getDatabaseConnectionString,
  insertProductionOrder,
} from "../../lib/database";
import { SyncOutboxRecord } from "../../lib/offline-db";
import {
  ArtisanStaff,
  AuditLogEntry,
  BrandClientCrm,
  ClientInvoice,
  FabricInventoryItem,
  FactoryBranch,
  FactoryExpense,
  INITIAL_ARTISANS,
  INITIAL_BRANCHES,
  normalizeArtisanRecord,
  normalizeBranchesList,
  normalizeBranchId,
  PaymentReceipt,
  ProductionOrder,
  STAGE_METADATA,
  SupplierPurchaseOrder,
} from "../../lib/production-os";
import {
  attachRateLimitHeaders,
  enforceRequestRateLimit,
  RATE_LIMIT_PROFILES,
} from "../../lib/rate-limit";
import {
  ensurePushAndSyncTables,
  listRecentServerNotifications,
  recordAndDispatchNotification,
} from "../../lib/web-push-server";

interface HybridSyncMemory {
  orders: Map<string, ProductionOrder>;
  artisans: Map<string, ArtisanStaff>;
  branches: Map<string, FactoryBranch>;
  inventory: Map<string, FabricInventoryItem>;
  purchaseOrders: Map<string, SupplierPurchaseOrder>;
  clients: Map<string, BrandClientCrm>;
  expenses: Map<string, FactoryExpense>;
  invoices: Map<string, ClientInvoice>;
  receipts: Map<string, PaymentReceipt>;
  auditLogs: AuditLogEntry[];
}

const globalSync = globalThis as unknown as {
  __mkpHybridSyncMemory?: HybridSyncMemory;
};

function getHybridMemory(): HybridSyncMemory {
  if (!globalSync.__mkpHybridSyncMemory) {
    const artisans = new Map<string, ArtisanStaff>();
    for (const a of INITIAL_ARTISANS) artisans.set(a.id, a);
    const branches = new Map<string, FactoryBranch>();
    for (const b of INITIAL_BRANCHES) branches.set(b.id, b);

    globalSync.__mkpHybridSyncMemory = {
      orders: new Map(),
      artisans,
      branches,
      inventory: new Map(),
      purchaseOrders: new Map(),
      clients: new Map(),
      expenses: new Map(),
      invoices: new Map(),
      receipts: new Map(),
      auditLogs: [],
    };
  }
  return globalSync.__mkpHybridSyncMemory;
}

export async function GET(request: NextRequest) {
  const { blocked, result } = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.syncRead
  );
  if (blocked) return blocked;

  const session = await resolveRequestSession(request);
  if (!session) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, error: "Staff or Admin authentication required." },
        { status: 401 }
      ),
      result
    );
  }

  const since = request.nextUrl.searchParams.get("since") || undefined;
  const mem = getHybridMemory();

  if (getDatabaseConnectionString()) {
    try {
      await ensurePushAndSyncTables();
      const [ordRes, invRes, poRes, expRes, cInvRes, rcpRes] =
        await Promise.all([
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM production_orders ORDER BY updated_at DESC LIMIT 120`
          ).catch(() => ({ rows: [] })),
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM fabric_inventory ORDER BY updated_at DESC LIMIT 120`
          ).catch(() => ({ rows: [] })),
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM supplier_purchase_orders ORDER BY created_at DESC LIMIT 80`
          ).catch(() => ({ rows: [] })),
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM factory_expenses ORDER BY created_at DESC LIMIT 120`
          ).catch(() => ({ rows: [] })),
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM client_invoices ORDER BY updated_at DESC LIMIT 120`
          ).catch(() => ({ rows: [] })),
          executeSqlQuery<Record<string, any>>(
            `SELECT * FROM payment_receipts ORDER BY paid_at DESC LIMIT 120`
          ).catch(() => ({ rows: [] })),
        ]);

      for (const r of ordRes.rows) {
        const ord: ProductionOrder = {
          id: String(r.id),
          jobCode: String(r.job_code),
          offlineId: String(r.offline_id),
          branchId: normalizeBranchId(r.branch_id),
          company: String(r.company),
          email: String(r.email),
          phone: String(r.phone || ""),
          garmentCategory: String(r.garment_category),
          quantityBracket: String(r.quantity_bracket),
          exactQuantity: Number(r.exact_quantity),
          specificationsReady: String(r.specifications_ready),
          details: String(r.details || ""),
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
          assignedPatternDesigner: String(r.assigned_pattern_designer),
          assignedTailorLead: String(r.assigned_tailor_lead),
          assignedQcInspector: String(r.assigned_qc_inspector),
          unitsSewn: Number(r.units_sewn),
          unitsPassedQc: Number(r.units_passed_qc),
          unitsRework: Number(r.units_rework),
          targetDeliveryDate: String(r.target_delivery_date),
          createdAt: String(r.created_at),
          updatedAt: String(r.updated_at),
        };
        mem.orders.set(ord.jobCode, ord);
      }

      for (const r of invRes.rows) {
        const item: FabricInventoryItem = {
          id: String(r.id),
          sku: String(r.sku),
          name: String(r.name),
          category: r.category,
          unit: r.unit,
          stockLevel: Number(r.stock_level),
          reorderThreshold: Number(r.reorder_threshold),
          dailyBurnRate: Number(r.daily_burn_rate),
          costPerUnitNgn: Number(r.cost_per_unit_ngn),
          supplierName: String(r.supplier_name),
          batchLot: String(r.batch_lot),
          updatedAt: String(r.updated_at),
        };
        mem.inventory.set(item.sku, item);
      }

      for (const r of poRes.rows) {
        const po: SupplierPurchaseOrder = {
          id: String(r.id),
          poNumber: String(r.po_number),
          supplierName: String(r.supplier_name),
          materialSku: String(r.material_sku),
          materialName: String(r.material_name),
          quantityOrdered: Number(r.quantity_ordered),
          unit: r.unit,
          unitCostNgn: Number(r.unit_cost_ngn),
          totalCostNgn: Number(r.total_cost_ngn),
          status: r.status,
          createdAt: String(r.created_at),
          receivedAt: r.received_at ? String(r.received_at) : undefined,
        };
        mem.purchaseOrders.set(po.poNumber, po);
      }

      for (const r of expRes.rows) {
        const exp: FactoryExpense = {
          id: String(r.id),
          category: r.category,
          description: String(r.description),
          amountNgn: Number(r.amount_ngn),
          recordedBy: String(r.recorded_by),
          createdAt: String(r.created_at),
        };
        mem.expenses.set(exp.id, exp);
      }

      for (const r of cInvRes.rows) {
        const parsed =
          typeof r.payload === "string" ? JSON.parse(r.payload) : r.payload;
        if (parsed?.id) mem.invoices.set(parsed.id, parsed as ClientInvoice);
      }

      for (const r of rcpRes.rows) {
        const parsed =
          typeof r.payload === "string" ? JSON.parse(r.payload) : r.payload;
        if (parsed?.id) mem.receipts.set(parsed.id, parsed as PaymentReceipt);
      }
    } catch {
      // Serve from hybrid memory when DB is offline
    }
  }

  const notifications = await listRecentServerNotifications({
    accessTier: session.accessTier,
    artisanRole: session.role,
    since,
  });

  const canSeeFinancials =
    session.accessTier === "superadmin" || session.accessTier === "admin";

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      serverTimestamp: new Date().toISOString(),
      orders: Array.from(mem.orders.values()),
      branches: normalizeBranchesList(Array.from(mem.branches.values())),
      artisans: Array.from(mem.artisans.values()).map((a) =>
        normalizeArtisanRecord(a)
      ),
      inventory: Array.from(mem.inventory.values()),
      purchaseOrders: canSeeFinancials
        ? Array.from(mem.purchaseOrders.values())
        : [],
      expenses: canSeeFinancials ? Array.from(mem.expenses.values()) : [],
      invoices: canSeeFinancials ? Array.from(mem.invoices.values()) : [],
      receipts: canSeeFinancials ? Array.from(mem.receipts.values()) : [],
      notifications,
    }),
    result
  );
}

export async function POST(request: NextRequest) {
  const originBlocked = guardSameOriginMutation(request);
  if (originBlocked) return originBlocked;

  const { blocked, result } = enforceRequestRateLimit(
    request,
    RATE_LIMIT_PROFILES.syncMutation
  );
  if (blocked) return blocked;

  const session = await resolveRequestSession(request);
  if (!session) {
    return attachRateLimitHeaders(
      NextResponse.json(
        { ok: false, error: "Staff or Admin authentication required." },
        { status: 401 }
      ),
      result
    );
  }

  const body = await request.json().catch(() => ({}));
  const mutations: SyncOutboxRecord[] = Array.isArray(body?.mutations)
    ? body.mutations.slice(0, 50)
    : [];

  const mem = getHybridMemory();
  const dbEnabled = Boolean(getDatabaseConnectionString());
  if (dbEnabled) {
    await ensurePushAndSyncTables();
  }

  const isManager =
    session.accessTier === "superadmin" || session.accessTier === "admin";
  const acceptedIds: string[] = [];

  for (const mut of mutations) {
    if (!mut || !mut.id || !mut.entityType) continue;

    try {
      switch (mut.entityType) {
        case "order": {
          const ord = mut.payload as ProductionOrder;
          if (!ord?.jobCode) break;
          const prev = mem.orders.get(ord.jobCode);
          mem.orders.set(ord.jobCode, {
            ...ord,
            branchId: normalizeBranchId(ord.branchId),
          });

          if (dbEnabled) {
            await insertProductionOrder(ord).catch(async () => {
              await executeSqlQuery(
                `UPDATE production_orders
                 SET stage = $1,
                     units_sewn = $2,
                     units_passed_qc = $3,
                     units_rework = $4,
                     assigned_pattern_designer = $5,
                     assigned_tailor_lead = $6,
                     assigned_qc_inspector = $7,
                     updated_at = NOW()
                 WHERE job_code = $8`,
                [
                  ord.stage,
                  ord.unitsSewn || 0,
                  ord.unitsPassedQc || 0,
                  ord.unitsRework || 0,
                  ord.assignedPatternDesigner,
                  ord.assignedTailorLead,
                  ord.assignedQcInspector,
                  ord.jobCode,
                ]
              ).catch(() => {});
            });
          }

          // Dispatch Web Push to other stations when stage advances or QC completes
          if (prev && prev.stage !== ord.stage) {
            const meta =
              STAGE_METADATA[ord.stage] || STAGE_METADATA["01_brief"];
            const roleMap: Record<string, string[]> = {
              "02_quotation": ["pattern_designer", "production_manager"],
              "03_approved": ["cutting_master", "production_manager"],
              "04_production_qc": [
                "tailor",
                "quality_control",
                "production_manager",
              ],
              "05_dispatch": ["quality_control", "production_manager"],
            };
            await recordAndDispatchNotification({
              title: `${ord.jobCode} · ${meta.shortLabel}`,
              body: `${session.name} advanced ${ord.company} (${ord.exactQuantity.toLocaleString()} pcs) to ${meta.label}.`,
              category: "stage_handoff",
              priority: ord.stage === "05_dispatch" ? "high" : "normal",
              url: `/tracker?job=${encodeURIComponent(ord.jobCode)}`,
              jobCode: ord.jobCode,
              actorName: session.name,
              excludeEmail: session.email,
              targetTiers: ["superadmin", "admin", "staff"],
              targetRoles: roleMap[ord.stage] || [],
            });
          }
          break;
        }

        case "artisan": {
          const art = normalizeArtisanRecord(mut.payload as ArtisanStaff);
          if (!art?.id) break;
          // Staff may only update their own shift/station record
          if (
            !isManager &&
            art.email.toLowerCase() !== session.email.toLowerCase()
          ) {
            break;
          }
          const existingArt = mem.artisans.get(art.id);
          // Prevent privilege tier tampering via sync mutations
          const safeTier =
            existingArt?.accessTier ||
            (session.accessTier === "superadmin"
              ? art.accessTier
              : art.accessTier === "superadmin"
              ? "staff"
              : isManager
              ? art.accessTier
              : "staff");
          mem.artisans.set(art.id, { ...art, accessTier: safeTier });
          if (dbEnabled) {
            await executeSqlQuery(
              `UPDATE staff_users
               SET shift_status = $1,
                   floor_status = $2,
                   active_runs = $3,
                   units_completed_month = $4,
                   qc_pass_rate = $5
               WHERE id = $6 OR LOWER(email) = LOWER($7)`,
              [
                art.shiftStatus,
                art.status,
                art.activeRuns || 0,
                art.unitsCompletedMonth || 0,
                art.qcPassRate || 100,
                art.id,
                art.email,
              ]
            ).catch(() => {});
          }
          break;
        }

        case "inventory": {
          const item = mut.payload as FabricInventoryItem;
          if (!item?.sku) break;
          const prev = mem.inventory.get(item.sku);
          mem.inventory.set(item.sku, item);

          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO fabric_inventory (
                id, sku, name, category, unit, stock_level, reorder_threshold, daily_burn_rate, cost_per_unit_ngn, supplier_name, batch_lot, updated_at
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
              ON CONFLICT (sku) DO UPDATE SET
                stock_level = EXCLUDED.stock_level,
                reorder_threshold = EXCLUDED.reorder_threshold,
                daily_burn_rate = EXCLUDED.daily_burn_rate,
                cost_per_unit_ngn = EXCLUDED.cost_per_unit_ngn,
                updated_at = NOW()`,
              [
                item.id,
                item.sku,
                item.name,
                item.category,
                item.unit,
                item.stockLevel,
                item.reorderThreshold,
                item.dailyBurnRate,
                item.costPerUnitNgn,
                item.supplierName,
                item.batchLot,
              ]
            ).catch(() => {});
          }

          if (
            item.stockLevel <= item.reorderThreshold &&
            (!prev || prev.stockLevel > prev.reorderThreshold)
          ) {
            await recordAndDispatchNotification({
              title: `Low Stock · ${item.sku}`,
              body: `${item.name} dropped to ${item.stockLevel.toLocaleString()} ${item.unit} (reorder at ${item.reorderThreshold.toLocaleString()}).`,
              category: "inventory_alert",
              priority: "high",
              url: "/workspace?tab=inventory",
              actorName: session.name,
              excludeEmail: session.email,
              targetTiers: ["superadmin", "admin"],
            });
          }
          break;
        }

        case "purchase_order": {
          if (!isManager) break;
          const po = mut.payload as SupplierPurchaseOrder;
          if (!po?.poNumber) break;
          mem.purchaseOrders.set(po.poNumber, po);
          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO supplier_purchase_orders (
                id, po_number, supplier_name, material_sku, material_name, quantity_ordered, unit, unit_cost_ngn, total_cost_ngn, status, received_at
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
              ON CONFLICT (po_number) DO UPDATE SET
                status = EXCLUDED.status,
                received_at = EXCLUDED.received_at`,
              [
                po.id,
                po.poNumber,
                po.supplierName,
                po.materialSku,
                po.materialName,
                po.quantityOrdered,
                po.unit,
                po.unitCostNgn,
                po.totalCostNgn,
                po.status,
                po.receivedAt || null,
              ]
            ).catch(() => {});
          }
          break;
        }

        case "client": {
          if (!isManager) break;
          const client = mut.payload as BrandClientCrm;
          if (client?.id) mem.clients.set(client.id, client);
          break;
        }

        case "expense": {
          if (!isManager) break;
          const exp = mut.payload as FactoryExpense;
          if (!exp?.id) break;
          mem.expenses.set(exp.id, exp);
          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO factory_expenses (id, category, description, amount_ngn, recorded_by, created_at)
               VALUES ($1,$2,$3,$4,$5,$6)
               ON CONFLICT (id) DO NOTHING`,
              [
                exp.id,
                exp.category,
                exp.description,
                exp.amountNgn,
                exp.recordedBy,
                exp.createdAt,
              ]
            ).catch(() => {});
          }
          break;
        }

        case "invoice": {
          if (!isManager) break;
          const inv = mut.payload as ClientInvoice;
          if (!inv?.id) break;
          const isNew = !mem.invoices.has(inv.id);
          mem.invoices.set(inv.id, inv);
          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO client_invoices (id, invoice_number, job_code, branch_id, payload, updated_at)
               VALUES ($1,$2,$3,$4,$5::jsonb,NOW())
               ON CONFLICT (id) DO UPDATE SET
                 payload = EXCLUDED.payload,
                 updated_at = NOW()`,
              [
                inv.id,
                inv.invoiceNumber,
                inv.jobCode || null,
                inv.branchId || null,
                JSON.stringify(inv),
              ]
            ).catch(() => {});
          }
          if (isNew) {
            await recordAndDispatchNotification({
              title: `Invoice Issued · ${inv.invoiceNumber}`,
              body: `₦${inv.totalAmountNgn.toLocaleString()} issued for ${inv.clientName} by ${session.name}.`,
              category: "billing_settlement",
              priority: "normal",
              url: "/workspace?tab=invoicing",
              jobCode: inv.jobCode,
              actorName: session.name,
              excludeEmail: session.email,
              targetTiers: ["superadmin", "admin"],
            });
          }
          break;
        }

        case "receipt": {
          if (!isManager) break;
          const rcp = mut.payload as PaymentReceipt;
          if (!rcp?.id) break;
          const isNew = !mem.receipts.has(rcp.id);
          mem.receipts.set(rcp.id, rcp);
          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO payment_receipts (id, receipt_number, invoice_id, payload, paid_at)
               VALUES ($1,$2,$3,$4::jsonb,$5)
               ON CONFLICT (id) DO NOTHING`,
              [
                rcp.id,
                rcp.receiptNumber,
                rcp.invoiceId,
                JSON.stringify(rcp),
                rcp.paidAt,
              ]
            ).catch(() => {});
          }
          if (isNew) {
            await recordAndDispatchNotification({
              title: `Payment Received · ₦${rcp.amountPaidNgn.toLocaleString()}`,
              body: `Official receipt ${rcp.receiptNumber} recorded for ${rcp.clientName} (${rcp.invoiceNumber}).`,
              category: "billing_settlement",
              priority: "high",
              url: "/workspace?tab=invoicing",
              jobCode: rcp.jobCode,
              actorName: session.name,
              excludeEmail: session.email,
              targetTiers: ["superadmin", "admin"],
            });
          }
          break;
        }

        case "branch": {
          if (session.accessTier !== "superadmin") break;
          const br = mut.payload as FactoryBranch;
          if (br?.id) mem.branches.set(br.id, br);
          break;
        }

        case "audit_log": {
          const rawLog = mut.payload as AuditLogEntry;
          if (!rawLog?.id) break;
          const log: AuditLogEntry = {
            ...rawLog,
            actor: session.name,
            role: session.accessTier.toUpperCase(),
          };
          if (!mem.auditLogs.some((a) => a.id === log.id)) {
            mem.auditLogs.unshift(log);
            if (mem.auditLogs.length > 250) mem.auditLogs.length = 250;
          }
          if (dbEnabled) {
            await executeSqlQuery(
              `INSERT INTO factory_audit_logs (id, action, actor, role, target_ref, summary, created_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7)
               ON CONFLICT (id) DO NOTHING`,
              [
                log.id,
                log.action,
                log.actor,
                log.role,
                log.targetRef,
                log.summary,
                log.createdAt,
              ]
            ).catch(() => {});
          }
          break;
        }
      }

      acceptedIds.push(mut.id);
    } catch {
      // Skip malformed individual item without failing entire batch
      acceptedIds.push(mut.id);
    }
  }

  const notifications = await listRecentServerNotifications({
    accessTier: session.accessTier,
    artisanRole: session.role,
  });

  return attachRateLimitHeaders(
    NextResponse.json({
      ok: true,
      acceptedIds,
      serverTimestamp: new Date().toISOString(),
      notifications: notifications.slice(0, 15),
    }),
    result
  );
}
