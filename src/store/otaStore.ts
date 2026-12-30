/**
 * otaStore.ts
 * Zustand store สำหรับ OTA Module
 * v2: Full Supabase sync — ota_orders, ota_packages
 *     localStorage เป็น fallback/cache ผ่าน persist middleware
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { supabase, SUPABASE_ENABLED } from "@/lib/supabase";
import { toast } from "sonner";
import { fetchAllRows } from "@/lib/fetchAll";

// ─── Types ────────────────────────────────────────────────────────────────────

export type OTAPlatform = "Trip.com" | "KKday" | "Agent Offline" | "GetYourGuide" | "Viator" | "Airbnb";

export interface OTAPlatformConfig {
  id: string;
  platform: string;        // platform name (OTAPlatform or custom)
  commission_pct: number;  // e.g. 20 for 20%
  notes: string;
  created_at: string;
}

export const OTA_PLATFORMS: OTAPlatform[] = [
  "Trip.com",
  "KKday",
  "Agent Offline",
  "GetYourGuide",
  "Viator",
  "Airbnb",
];

export interface OTAOrder {
  id: string;              // uuid
  booking_date: string;    // ISO date YYYY-MM-DD
  usage_date: string;      // ISO date YYYY-MM-DD
  order_number: string;
  group_number: string;
  pax: number;
  platform: OTAPlatform;
  package_id: string;      // FK → OTAPackage.id
  package_details?: string;
  nationality?: string;
  guide_name?: string;
  pickup_hotel?: string;
  gross_price: number;
  commission_pct: number;
  discount: number;
  revenue: number;         // Net Revenue
  created_at: string;
  created_by?: string;
}

export interface PlatformPrice {
  platform: string;
  price: number;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export type OTAAuditAction =
  | "import"
  | "add_order" | "update_order" | "delete_order"
  | "add_package" | "update_package" | "delete_package"
  | "format_data";

export interface OTAAuditEntry {
  id: string;
  action: OTAAuditAction;
  actor: string;
  timestamp: string;     // ISO string
  detail: string;        // human-readable description
  read: boolean;
  order_id?: string | null;  // ชี้กลับไปที่ order ที่เกี่ยวข้อง
}

export interface OTAPackage {
  id: string;
  code: string;
  name: string;
  platform_prices: PlatformPrice[];
  created_at: string;
}

export interface OTAVehicleJoinGroup {
  id: string;
  group_name: string;
  package_codes: string[];
  note: string;
  created_at: string;
}

export interface OTAGroupCost {
  id: string;
  group_code: string;
  month: string;        // "YYYY-MM"
  attraction: number;
  meals: number;
  car: number;
  guide_fee: number;
  tip_driver: number;
  other_fee: number;
  note: string;
  created_at: string;
}

// ─── Store interface ──────────────────────────────────────────────────────────

interface OTAState {
  orders: OTAOrder[];
  packages: OTAPackage[];
  platformConfigs: OTAPlatformConfig[];
  vehicleJoinGroups: OTAVehicleJoinGroup[];
  groupCosts: OTAGroupCost[];
  loaded: boolean; // ป้องกัน seed ทับข้อมูลจาก DB
  auditLog: OTAAuditEntry[];

  // Supabase loaders
  loadFromSupabase: () => Promise<void>;
  seedDefaultPackages: () => Promise<void>; // เพิ่ม packages เริ่มต้นด้วยมือ

  // Audit log
  pushAudit: (e: Omit<OTAAuditEntry, "id" | "timestamp" | "read">) => void;
  markAllAuditRead: () => void;
  deleteAuditEntry: (id: string) => void;
  clearAuditLog: () => void;

  // Row highlight (notification click → scroll to row)
  highlightedOrderId: string | null;
  setHighlightedOrderId: (id: string | null) => void;

  // Orders
  addOrder: (o: Omit<OTAOrder, "id" | "created_at">) => Promise<string>;
  updateOrder: (id: string, patch: Partial<OTAOrder>, actor?: string) => Promise<void>;
  deleteOrder: (id: string, actor?: string) => Promise<void>;

  // Packages
  addPackage: (p: Omit<OTAPackage, "id" | "created_at">, actor?: string) => Promise<string | null>;
  updatePackage: (id: string, patch: Partial<OTAPackage>, actor?: string) => Promise<boolean>;
  deletePackage: (id: string, actor?: string) => Promise<void>;

  // Platform Configs
  addPlatformConfig: (p: Omit<OTAPlatformConfig, "id" | "created_at">) => Promise<string>;
  updatePlatformConfig: (id: string, patch: Partial<OTAPlatformConfig>) => Promise<void>;
  deletePlatformConfig: (id: string) => Promise<void>;

  // Vehicle Join Groups
  addVehicleJoinGroup: (g: Omit<OTAVehicleJoinGroup, "id" | "created_at">) => Promise<string>;
  updateVehicleJoinGroup: (id: string, patch: Partial<OTAVehicleJoinGroup>) => Promise<void>;
  deleteVehicleJoinGroup: (id: string) => Promise<void>;

  // Group Costs (P&L)
  upsertGroupCost: (gc: Omit<OTAGroupCost, "id" | "created_at">) => Promise<void>;
  loadGroupCostsByMonth: (month: string) => Promise<void>;

  // Bulk import (upsert by order_number)
  importOrders: (rows: Omit<OTAOrder, "id" | "created_at">[]) => Promise<{ inserted: number; updated: number; errors: number; errorMessage?: string }>;

  // Format — ลบ orders ทั้งหมด (Supabase + localStorage)
  clearAllOrders: (actor?: string) => Promise<void>;

  // Format — ลบ orders เฉพาะเดือน (YYYY-MM)
  clearOrdersByMonth: (yearMonth: string, actor?: string) => Promise<{ deleted: number }>;

  // Deduplicate — ลบ rows ที่ order_number ซ้ำ เก็บ created_at ล่าสุดไว้
  // yearMonth = "YYYY-MM" → dedup เฉพาะเดือนนั้น | null/undefined → dedup ทั้งหมด
  deduplicateOrders: (yearMonth?: string | null, actor?: string) => Promise<{ removed: number }>;

  // Helpers
  getOrdersByMonth: (year: number, month: number) => OTAOrder[];
  getPackageByCode: (code: string) => OTAPackage | undefined;
  getPlatformConfig: (platform: string) => OTAPlatformConfig | undefined;
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

// ─── Seed packages (used only when DB is empty) ───────────────────────────────

const SEED_PACKAGES: OTAPackage[] = [
  {
    id: "pkg-cmb",
    code: "CMB",
    name: "Buatong Waterfall + Elely Cafe",
    platform_prices: [
      { platform: "KKday", price: 653 },
      { platform: "Trip.com", price: 437.5 },
      { platform: "Viator", price: 0 },
    ],
    created_at: new Date(0).toISOString(),
  },
  {
    id: "pkg-cmc",
    code: "CMC",
    name: "Buatong Waterfall + Tiger Kingdom + Elephant Poopoo Paper Park",
    platform_prices: [
      { platform: "KKday", price: 812 },
      { platform: "Trip.com", price: 0 },
      { platform: "Viator", price: 0 },
      { platform: "GetYourGuide", price: 0 },
    ],
    created_at: new Date(1).toISOString(),
  },
  {
    id: "pkg-cmd",
    code: "CMD",
    name: "Baan Kang Wat + Wat Pha Lat + Wat Doi Suthep Half Day Tour",
    platform_prices: [
      { platform: "KKday", price: 844 },
      { platform: "Agent Offline", price: 850 },
      { platform: "Viator", price: 0 },
      { platform: "GetYourGuide", price: 0 },
    ],
    created_at: new Date(2).toISOString(),
  },
  {
    id: "pkg-cme",
    code: "CME",
    name: "Maetang Elephant Camp + Buatong Waterfall",
    platform_prices: [
      { platform: "KKday", price: 1532 },
      { platform: "Agent Offline", price: 1530 },
    ],
    created_at: new Date(3).toISOString(),
  },
  {
    id: "pkg-cmi",
    code: "CMI",
    name: "CMI - Inthanon Nation Park",
    platform_prices: [
      { platform: "KKday", price: 1294 },
      { platform: "Viator", price: 0 },
      { platform: "GetYourGuide", price: 0 },
    ],
    created_at: new Date(4).toISOString(),
  },
];

// ─── Realtime dedup: track IDs mutated locally so we don't double-audit ──────

const localMutations      = new Set<string>(); // order IDs added/updated/deleted by THIS browser
const localAuditMutations = new Set<string>(); // audit IDs pushed by THIS browser (suppress Realtime echo)
let _realtimeSubscribed      = false;          // guard: ota_orders channel
let _auditRealtimeSubscribed = false;          // guard: ota_audit_logs channel

// ─── Helper: map Supabase row → OTAOrder ─────────────────────────────────────

function rowToOrder(r: Record<string, unknown>): OTAOrder {
  return {
    id:              String(r.id),
    booking_date:    String(r.booking_date ?? "").slice(0, 10),
    usage_date:      String(r.usage_date ?? "").slice(0, 10),
    order_number:    String(r.order_number ?? ""),
    group_number:    String(r.group_number ?? ""),
    pax:             Number(r.pax ?? 1),
    platform:        String(r.platform ?? "") as OTAPlatform,
    package_id:      String(r.package_id ?? ""),
    package_details: String(r.package_details ?? ""),
    nationality:     String(r.nationality ?? ""),
    guide_name:      String(r.guide_name ?? ""),
    pickup_hotel:    String(r.pickup_hotel ?? ""),
    gross_price:     Number(r.gross_price ?? 0),
    commission_pct:  Number(r.commission_pct ?? 0),
    discount:        Number(r.discount ?? 0),
    revenue:         Number(r.revenue ?? 0),
    created_at:      String(r.created_at ?? new Date().toISOString()),
    created_by:      String(r.created_by ?? ""),
  };
}

function rowToPlatformConfig(r: Record<string, unknown>): OTAPlatformConfig {
  return {
    id:             String(r.id),
    platform:       String(r.platform ?? ""),
    commission_pct: Number(r.commission_pct ?? 0),
    notes:          String(r.notes ?? ""),
    created_at:     String(r.created_at ?? new Date().toISOString()),
  };
}

function rowToPackage(r: Record<string, unknown>): OTAPackage {
  let pp: PlatformPrice[] = [];
  try {
    pp = Array.isArray(r.platform_prices)
      ? (r.platform_prices as PlatformPrice[])
      : JSON.parse(String(r.platform_prices ?? "[]"));
  } catch { pp = []; }
  return {
    id:              String(r.id),
    code:            String(r.code ?? ""),
    name:            String(r.name ?? ""),
    platform_prices: pp,
    created_at:      String(r.created_at ?? new Date().toISOString()),
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useOTAStore = create<OTAState>()(
  persist(
    (set, get) => ({
      orders:             [],
      packages:           SEED_PACKAGES,
      platformConfigs:    [],
      vehicleJoinGroups:  [],
      groupCosts:         [],
      loaded:             false,
      auditLog:           [],
      highlightedOrderId: null,

      // ── Audit helpers ──────────────────────────────────────────────────────

      pushAudit: (e) => {
        const entry: OTAAuditEntry = {
          ...e,
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          read: false,
        };
        // Update local state immediately (responsive UI)
        set((s) => ({
          auditLog: [entry, ...s.auditLog].slice(0, 100),
        }));
        // Persist to Supabase so ALL users (OTA + Marketing) see it
        if (SUPABASE_ENABLED && supabase) {
          localAuditMutations.add(entry.id); // suppress own Realtime echo
          supabase.from("ota_audit_logs").insert({
            id:        entry.id,
            action:    entry.action,
            actor:     entry.actor,
            detail:    entry.detail,
            order_id:  entry.order_id ?? null,
            created_at: entry.timestamp,
          }).then(({ error }) => {
            if (error) {
              console.error("[ota] pushAudit INSERT error:", error.message);
              localAuditMutations.delete(entry.id); // undo suppression on error
            }
          });
        }
      },

      markAllAuditRead: () =>
        set((s) => ({ auditLog: s.auditLog.map((e) => ({ ...e, read: true })) })),

      deleteAuditEntry: (id) =>
        set((s) => ({ auditLog: s.auditLog.filter((e) => e.id !== id) })),

      clearAuditLog: () => set({ auditLog: [] }),

      setHighlightedOrderId: (id) => set({ highlightedOrderId: id }),

      // ── Load from Supabase ─────────────────────────────────────────────────

      loadFromSupabase: async () => {
        if (!SUPABASE_ENABLED || !supabase) return;

        // Packages
        const { data: pkgData, error: pkgErr } = await supabase
          .from("ota_packages")
          .select("*")
          .order("created_at", { ascending: true });

        if (pkgErr) {
          console.error("[ota] load packages error:", pkgErr);
        } else {
          const pkgs = (pkgData ?? []).map(rowToPackage);
          set({ packages: pkgs });
        }

        // Orders — Supabase is the single source of truth; always pull fresh
        // ดึงครบทุกแถว (Supabase ส่งได้ครั้งละ 1,000 — เดิมข้อมูลเก่าเกิน 1,000 แถวหายจากหน้าเว็บ)
        // order ด้วย id ด้วยเพื่อให้แบ่งหน้าแน่นอน ไม่ซ้ำ/ไม่ตกหล่น
        const { data: ordData, error: ordErr } = await fetchAllRows(
          supabase
            .from("ota_orders")
            .select("*")
            .order("usage_date", { ascending: false })
            .order("id", { ascending: true })
        );

        if (ordErr) {
          console.error("[ota] load orders error:", ordErr);
        } else {
          set({ orders: (ordData ?? []).map(rowToOrder), loaded: true });
        }

        // Platform Configs
        const { data: cfgData, error: cfgErr } = await supabase
          .from("ota_platform_configs")
          .select("*")
          .order("platform", { ascending: true });

        if (cfgErr) {
          console.error("[ota] load platform configs error:", cfgErr);
        } else {
          set({ platformConfigs: (cfgData ?? []).map(rowToPlatformConfig) });
        }

        // Vehicle Join Groups
        const { data: vjgData, error: vjgErr } = await supabase
          .from("ota_vehicle_join_groups")
          .select("*")
          .order("created_at", { ascending: true });

        if (vjgErr) {
          console.error("[ota] load vehicle join groups error:", vjgErr);
        } else {
          set({
            vehicleJoinGroups: (vjgData ?? []).map((r) => ({
              id:            String(r.id),
              group_name:    String(r.group_name ?? ""),
              package_codes: Array.isArray(r.package_codes) ? r.package_codes as string[] : [],
              note:          String(r.note ?? ""),
              created_at:    String(r.created_at ?? new Date().toISOString()),
            })),
          });
        }

        // ── Load audit logs from Supabase (shared across all roles) ──────────
        const { data: auditData } = await supabase
          .from("ota_audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100);

        if (auditData) {
          const loaded: OTAAuditEntry[] = auditData.map((r) => ({
            id:        String(r.id),
            action:    String(r.action) as OTAAuditEntry["action"],
            actor:     String(r.actor ?? ""),
            detail:    String(r.detail ?? ""),
            order_id:  r.order_id ? String(r.order_id) : null,
            timestamp: String(r.created_at),
            read:      false, // reset on load (per-session UI state)
          }));
          set({ auditLog: loaded });
        }

        // ── Realtime subscription — ota_audit_logs (new entries from any user) ─
        if (!_auditRealtimeSubscribed) {
          _auditRealtimeSubscribed = true;

          supabase!
            .channel("ota_audit_logs_realtime")
            .on(
              "postgres_changes",
              { event: "INSERT", schema: "public", table: "ota_audit_logs" },
              (payload) => {
                const r = payload.new as Record<string, unknown>;
                const id = String(r.id ?? "");
                if (localAuditMutations.has(id)) { localAuditMutations.delete(id); return; }
                const entry: OTAAuditEntry = {
                  id,
                  action:    String(r.action) as OTAAuditEntry["action"],
                  actor:     String(r.actor ?? ""),
                  detail:    String(r.detail ?? ""),
                  order_id:  r.order_id ? String(r.order_id) : null,
                  timestamp: String(r.created_at ?? new Date().toISOString()),
                  read:      false,
                };
                set((s) => ({ auditLog: [entry, ...s.auditLog].slice(0, 100) }));
              }
            )
            .subscribe((status) => {
              if (status === "CHANNEL_ERROR") {
                console.error("[ota] Audit Realtime channel error");
                _auditRealtimeSubscribed = false;
              }
            });
        }

        // ── Realtime subscription — ota_orders (cross-device notifications) ──
        if (!_realtimeSubscribed) {
          _realtimeSubscribed = true;

          supabase!
            .channel("ota_orders_realtime")
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "ota_orders" },
              (payload) => {
                const { eventType } = payload;
                const newRow = payload.new as Record<string, unknown>;
                const oldRow = payload.old as Record<string, unknown>;

                if (eventType === "INSERT") {
                  const id = String(newRow.id ?? "");
                  if (localMutations.has(id)) { localMutations.delete(id); return; }
                  const order = rowToOrder(newRow);
                  set((s) => ({
                    orders: [order, ...s.orders.filter((o) => o.id !== order.id)],
                  }));
                  toast.info(`มี Order ใหม่: #${order.order_number} (${order.platform})`);

                } else if (eventType === "UPDATE") {
                  const id = String(newRow.id ?? "");
                  if (localMutations.has(id)) { localMutations.delete(id); return; }
                  const updated = rowToOrder(newRow);
                  set((s) => ({
                    orders: s.orders.map((o) => (o.id === updated.id ? updated : o)),
                  }));

                } else if (eventType === "DELETE") {
                  const id = String(oldRow.id ?? "");
                  if (localMutations.has(id)) { localMutations.delete(id); return; }
                  const orderNum = String(oldRow.order_number ?? id);
                  const platform = String(oldRow.platform ?? "");
                  set((s) => ({ orders: s.orders.filter((o) => o.id !== id) }));
                }
              }
            )
            .subscribe((status) => {
              if (status === "SUBSCRIBED") {
                console.log("[ota] Realtime subscribed to ota_orders");
              } else if (status === "CHANNEL_ERROR") {
                console.error("[ota] Realtime channel error — retrying disabled");
                _realtimeSubscribed = false; // allow retry on next loadFromSupabase call
              }
            });
        }
      },

      // ── Seed default packages manually ────────────────────────────────────

      seedDefaultPackages: async () => {
        await seedPackages();
        if (SUPABASE_ENABLED && supabase) {
          const { data } = await supabase.from("ota_packages").select("*").order("created_at");
          if (data) set({ packages: data.map(rowToPackage) });
        } else {
          set({ packages: SEED_PACKAGES });
        }
      },

      // ── Orders ──────────────────────────────────────────────────────────────

      addOrder: async (o) => {
        const id = uid();
        const order: OTAOrder = {
          gross_price: 0,
          commission_pct: 0,
          discount: 0,
          ...o,
          id,
          created_at: new Date().toISOString(),
        };

        if (SUPABASE_ENABLED && supabase) {
          localMutations.add(id); // prevent Realtime self-echo
          const { error } = await supabase.from("ota_orders").insert({
            id:              order.id,
            booking_date:    order.booking_date,
            usage_date:      order.usage_date,
            order_number:    order.order_number,
            group_number:    order.group_number,
            pax:             order.pax,
            platform:        order.platform,
            package_id:      order.package_id || null,
            package_details: order.package_details ?? "",
            nationality:     order.nationality ?? "",
            guide_name:      order.guide_name ?? "",
            pickup_hotel:    order.pickup_hotel ?? "",
            gross_price:     order.gross_price,
            commission_pct:  order.commission_pct,
            discount:        order.discount,
            revenue:         order.revenue,
            created_by:      order.created_by ?? "",
          });
          if (error) {
            localMutations.delete(id);
            console.error("[ota] addOrder error:", error);
            toast.error(`บันทึก Order ไม่สำเร็จ — ${error.message}`);
            return id;
          }
        }

        set((s) => ({ orders: [order, ...s.orders] }));
        get().pushAudit({
          action: "add_order",
          actor: o.created_by ?? "ระบบ",
          detail: `เพิ่ม Order #${o.order_number} · ${o.platform} · ${o.pax} คน`,
          order_id: id,
        });
        return id;
      },

      updateOrder: async (id, patch, actor = "ระบบ") => {
        if (SUPABASE_ENABLED && supabase) {
          localMutations.add(id); // prevent Realtime self-echo
          const { error } = await supabase.from("ota_orders").update(patch).eq("id", id);
          if (error) {
            localMutations.delete(id);
            console.error("[ota] updateOrder error:", error);
            toast.error(`แก้ไข Order ไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        const existing = get().orders.find((o) => o.id === id);
        set((s) => ({
          orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        }));
        get().pushAudit({
          action: "update_order",
          actor,
          detail: `แก้ไข Order #${existing?.order_number ?? id}`,
          order_id: id,
        });
      },

      deleteOrder: async (id, actor = "ระบบ") => {
        const existing = get().orders.find((o) => o.id === id);
        if (SUPABASE_ENABLED && supabase) {
          localMutations.add(id); // prevent Realtime self-echo
          const { error } = await supabase.from("ota_orders").delete().eq("id", id);
          if (error) {
            localMutations.delete(id);
            console.error("[ota] deleteOrder error:", error);
            toast.error(`ลบ Order ไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        set((s) => ({ orders: s.orders.filter((o) => o.id !== id) }));
        get().pushAudit({
          action: "delete_order",
          actor,
          detail: `ลบ Order #${existing?.order_number ?? id} · ${existing?.platform ?? ""}`,
          order_id: id,
        });
      },

      // ── Packages ──────────────────────────────────────────────────────────

      addPackage: async (p, actor = "ระบบ") => {
        const id = uid();
        const pkg: OTAPackage = { ...p, id, created_at: new Date().toISOString() };

        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_packages").insert({
            id:              pkg.id,
            code:            pkg.code,
            name:            pkg.name,
            platform_prices: pkg.platform_prices,
          });
          if (error) {
            console.error("[ota] addPackage error:", error);
            toast.error(`บันทึก Package ไม่สำเร็จ — ${error.message}`);
            return null;
          }
        }

        set((s) => ({ packages: [...s.packages, pkg] }));
        get().pushAudit({
          action: "add_package",
          actor,
          detail: `เพิ่ม Package [${p.code}] ${p.name}`,
          order_id: null,
        });
        return id;
      },

      updatePackage: async (id, patch, actor = "ระบบ") => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_packages").update(patch).eq("id", id);
          if (error) {
            console.error("[ota] updatePackage error:", error);
            toast.error(`แก้ไข Package ไม่สำเร็จ — ${error.message}`);
            return false;
          }
        }
        const existing = get().packages.find((p) => p.id === id);
        set((s) => ({
          packages: s.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
        get().pushAudit({
          action: "update_package",
          actor,
          detail: `แก้ไข Package [${existing?.code ?? id}] ${existing?.name ?? ""}`,
          order_id: null,
        });
        return true;
      },

      deletePackage: async (id, actor = "ระบบ") => {
        const existing = get().packages.find((p) => p.id === id);
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_packages").delete().eq("id", id);
          if (error) {
            console.error("[ota] deletePackage error:", error);
            toast.error(`ลบ Package ไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        set((s) => ({ packages: s.packages.filter((p) => p.id !== id) }));
        get().pushAudit({
          action: "delete_package",
          actor,
          detail: `ลบ Package [${existing?.code ?? id}] ${existing?.name ?? ""}`,
          order_id: null,
        });
      },

      // ── Platform Configs ──────────────────────────────────────────────────

      addPlatformConfig: async (p) => {
        const id = uid();
        const cfg: OTAPlatformConfig = { ...p, id, created_at: new Date().toISOString() };

        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_platform_configs").insert({
            id:             cfg.id,
            platform:       cfg.platform,
            commission_pct: cfg.commission_pct,
            notes:          cfg.notes ?? "",
          });
          if (error) {
            console.error("[ota] addPlatformConfig error:", error);
            toast.error(`บันทึก Platform ไม่สำเร็จ — ${error.message}`);
            return id;
          }
        }

        set((s) => ({ platformConfigs: [...s.platformConfigs, cfg] }));
        return id;
      },

      updatePlatformConfig: async (id, patch) => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_platform_configs").update(patch).eq("id", id);
          if (error) {
            console.error("[ota] updatePlatformConfig error:", error);
            toast.error(`แก้ไข Platform ไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        set((s) => ({
          platformConfigs: s.platformConfigs.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
      },

      deletePlatformConfig: async (id) => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_platform_configs").delete().eq("id", id);
          if (error) {
            console.error("[ota] deletePlatformConfig error:", error);
            toast.error(`ลบ Platform ไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        set((s) => ({ platformConfigs: s.platformConfigs.filter((c) => c.id !== id) }));
      },

      // ── Vehicle Join Groups ────────────────────────────────────────────────────

      addVehicleJoinGroup: async (g) => {
        const id = uid();
        const entry: OTAVehicleJoinGroup = { ...g, id, created_at: new Date().toISOString() };
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_vehicle_join_groups").insert({
            id, group_name: g.group_name, package_codes: g.package_codes, note: g.note,
          });
          if (error) { toast.error(`บันทึก Join Group ไม่สำเร็จ — ${error.message}`); return id; }
        }
        set((s) => ({ vehicleJoinGroups: [...s.vehicleJoinGroups, entry] }));
        return id;
      },

      updateVehicleJoinGroup: async (id, patch) => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_vehicle_join_groups").update(patch).eq("id", id);
          if (error) { toast.error(`อัพเดต Join Group ไม่สำเร็จ — ${error.message}`); return; }
        }
        set((s) => ({
          vehicleJoinGroups: s.vehicleJoinGroups.map((g) => g.id === id ? { ...g, ...patch } : g),
        }));
      },

      deleteVehicleJoinGroup: async (id) => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase.from("ota_vehicle_join_groups").delete().eq("id", id);
          if (error) { toast.error(`ลบ Join Group ไม่สำเร็จ — ${error.message}`); return; }
        }
        set((s) => ({ vehicleJoinGroups: s.vehicleJoinGroups.filter((g) => g.id !== id) }));
      },

      // ── Group Costs (P&L) ─────────────────────────────────────────────────────

      upsertGroupCost: async (gc) => {
        if (SUPABASE_ENABLED && supabase) {
          const { error } = await supabase
            .from("ota_group_costs")
            .upsert({
              group_code: gc.group_code,
              month:      gc.month,
              attraction: gc.attraction,
              meals:      gc.meals,
              car:        gc.car,
              guide_fee:  gc.guide_fee,
              tip_driver: gc.tip_driver,
              other_fee:  gc.other_fee,
              note:       gc.note,
            }, { onConflict: "group_code,month" });
          if (error) { toast.error(`บันทึกต้นทุนไม่สำเร็จ — ${error.message}`); return; }
        }
        set((s) => {
          const existing = s.groupCosts.find(
            (c) => c.group_code === gc.group_code && c.month === gc.month
          );
          if (existing) {
            return {
              groupCosts: s.groupCosts.map((c) =>
                c.group_code === gc.group_code && c.month === gc.month
                  ? { ...c, ...gc }
                  : c
              ),
            };
          }
          return {
            groupCosts: [
              ...s.groupCosts,
              { ...gc, id: uid(), created_at: new Date().toISOString() },
            ],
          };
        });
      },

      loadGroupCostsByMonth: async (month) => {
        if (!SUPABASE_ENABLED || !supabase) return;
        const { data, error } = await supabase
          .from("ota_group_costs")
          .select("*")
          .eq("month", month);
        if (error) { console.error("[ota] loadGroupCosts error:", error); return; }
        const loaded = (data ?? []).map((r) => ({
          id:         String(r.id),
          group_code: String(r.group_code),
          month:      String(r.month),
          attraction: Number(r.attraction ?? 0),
          meals:      Number(r.meals ?? 0),
          car:        Number(r.car ?? 0),
          guide_fee:  Number(r.guide_fee ?? 0),
          tip_driver: Number(r.tip_driver ?? 0),
          other_fee:  Number(r.other_fee ?? 0),
          note:       String(r.note ?? ""),
          created_at: String(r.created_at ?? new Date().toISOString()),
        }));
        // Merge: replace existing records for this month, keep other months
        set((s) => ({
          groupCosts: [
            ...s.groupCosts.filter((c) => c.month !== month),
            ...loaded,
          ],
        }));
      },

      // ── Bulk Import (insert all rows — order_number ไม่ unique แล้ว) ─────────

      importOrders: async (rows) => {
        let inserted = 0;
        let updated = 0;
        let errors = 0;

        if (SUPABASE_ENABLED && supabase) {
          // Build insert payload — แต่ละแถวได้ id ใหม่เสมอ
          const records = rows.map((row) => ({
            id:              uid(),
            booking_date:    row.booking_date,
            usage_date:      row.usage_date,
            order_number:    row.order_number,
            group_number:    row.group_number,
            pax:             row.pax,
            platform:        row.platform,
            package_id:      row.package_id || null,
            package_details: row.package_details ?? "",
            nationality:     row.nationality ?? "",
            guide_name:      row.guide_name ?? "",
            pickup_hotel:    row.pickup_hotel ?? "",
            gross_price:     row.gross_price,
            commission_pct:  row.commission_pct,
            discount:        row.discount,
            revenue:         row.revenue,
            created_by:      row.created_by ?? "",
          }));
          inserted = records.length;
          records.forEach((r) => localMutations.add(r.id)); // suppress Realtime self-echoes

          const { error } = await supabase
            .from("ota_orders")
            .insert(records);

          if (error) {
            records.forEach((r) => localMutations.delete(r.id));
            const errMsg = [error.message, error.details, error.hint].filter(Boolean).join(" | ");
            console.error("[ota] importOrders error:", errMsg);
            toast.error(`Import ล้มเหลว: ${error.message}`, { duration: 8000 });
            return { inserted: 0, updated: 0, errors: rows.length, errorMessage: errMsg };
          }

          // Reload from DB เพื่อให้ state sync
          const { data } = await fetchAllRows(
            supabase
              .from("ota_orders")
              .select("*")
              .order("usage_date", { ascending: false })
              .order("id", { ascending: true })
          );
          if (data) set({ orders: data.map(rowToOrder) });

        } else {
          // Local fallback — insert all as new rows
          rows.forEach((row) => {
            const id = uid();
            const order: OTAOrder = { ...row, id, created_at: new Date().toISOString() };
            set((s) => ({ orders: [order, ...s.orders] }));
            inserted++;
          });
        }

        const actor = rows[0]?.created_by ?? "ระบบ";
        get().pushAudit({
          action: "import",
          actor,
          detail: `Import ${rows.length} orders (ใหม่ ${inserted}, อัปเดต ${updated}${errors > 0 ? `, error ${errors}` : ""})`,
        });
        return { inserted, updated, errors };
      },

      // ── Clear All Orders ─────────────────────────────────────────────────────

      clearAllOrders: async (actor = "ระบบ") => {
        const count = get().orders.length;
        if (SUPABASE_ENABLED && supabase) {
          // Mark all current IDs so Realtime DELETE echoes are suppressed for this browser
          get().orders.forEach((o) => localMutations.add(o.id));
          const { error } = await supabase
            .from("ota_orders")
            .delete()
            .neq("id", "___never___"); // delete all rows — neq with impossible value = all rows
          if (error) {
            get().orders.forEach((o) => localMutations.delete(o.id));
            console.error("[ota] clearAllOrders error:", error);
            toast.error(`ล้างข้อมูลไม่สำเร็จ — ${error.message}`);
            return;
          }
        }
        set({ orders: [], loaded: true });
        get().pushAudit({
          action: "format_data",
          actor,
          detail: `Format ข้อมูล — ลบ Orders ทั้งหมด ${count} รายการ`,
          order_id: null,
        });
        toast.success(`ล้างข้อมูลสำเร็จ — ${count} orders ถูกลบแล้ว`);
      },

      // ── Clear Orders by Month ─────────────────────────────────────────────────

      clearOrdersByMonth: async (yearMonth, actor = "ระบบ") => {
        const targets = get().orders.filter((o) => o.usage_date.startsWith(yearMonth));
        const count = targets.length;
        if (count === 0) { toast.info("ไม่มี orders ในเดือนนี้"); return { deleted: 0 }; }

        if (SUPABASE_ENABLED && supabase) {
          targets.forEach((o) => localMutations.add(o.id));
          // usage_date is a DATE column — use range filter instead of LIKE
          const [y, m] = yearMonth.split("-").map(Number);
          const startDate = `${yearMonth}-01`;
          const nextMonth = m === 12
            ? `${y + 1}-01-01`
            : `${y}-${String(m + 1).padStart(2, "0")}-01`;
          const { error } = await supabase
            .from("ota_orders")
            .delete()
            .gte("usage_date", startDate)
            .lt("usage_date", nextMonth);
          if (error) {
            targets.forEach((o) => localMutations.delete(o.id));
            console.error("[ota] clearOrdersByMonth error:", error);
            toast.error(`ลบข้อมูลเดือน ${yearMonth} ไม่สำเร็จ — ${error.message}`);
            return { deleted: 0 };
          }
        }
        set((s) => ({ orders: s.orders.filter((o) => !o.usage_date.startsWith(yearMonth)) }));
        get().pushAudit({
          action: "format_data",
          actor,
          detail: `Format เดือน ${yearMonth} — ลบ ${count} orders`,
          order_id: null,
        });
        toast.success(`ลบข้อมูลเดือน ${yearMonth} สำเร็จ — ${count} orders`);
        return { deleted: count };
      },

      // ── Deduplicate Orders ────────────────────────────────────────────────────

      deduplicateOrders: async (yearMonth = null, actor = "ระบบ") => {
        const allOrders = get().orders;
        // กรองเฉพาะเดือนถ้ามี scope
        const scope = yearMonth
          ? allOrders.filter((o) => o.usage_date.startsWith(yearMonth))
          : allOrders;

        // จัดกลุ่มด้วย order_number ภายใน scope
        const byOrderNum = new Map<string, OTAOrder[]>();
        scope.forEach((o) => {
          const list = byOrderNum.get(o.order_number) ?? [];
          list.push(o);
          byOrderNum.set(o.order_number, list);
        });

        // หา IDs ที่จะลบ (เก็บ created_at ล่าสุดไว้ 1 row ต่อ order_number)
        const toDelete: string[] = [];
        byOrderNum.forEach((group) => {
          if (group.length <= 1) return;
          const sorted = [...group].sort((a, b) =>
            b.created_at.localeCompare(a.created_at) // ล่าสุดก่อน
          );
          sorted.slice(1).forEach((o) => toDelete.push(o.id));
        });

        if (toDelete.length === 0) { toast.info("ไม่พบข้อมูลซ้ำ"); return { removed: 0 }; }

        if (SUPABASE_ENABLED && supabase) {
          toDelete.forEach((id) => localMutations.add(id));
          const { error } = await supabase
            .from("ota_orders")
            .delete()
            .in("id", toDelete);
          if (error) {
            toDelete.forEach((id) => localMutations.delete(id));
            console.error("[ota] deduplicateOrders error:", error);
            toast.error(`ลบ Duplicates ไม่สำเร็จ — ${error.message}`);
            return { removed: 0 };
          }
        }
        set((s) => ({ orders: s.orders.filter((o) => !toDelete.includes(o.id)) }));
        const scopeLabel = yearMonth ?? "ทั้งหมด";
        get().pushAudit({
          action: "format_data",
          actor,
          detail: `ลบ Duplicate Orders (${scopeLabel}) — ลบ ${toDelete.length} rows ซ้ำ`,
          order_id: null,
        });
        toast.success(`ลบ Duplicates สำเร็จ — ลบไป ${toDelete.length} rows`);
        return { removed: toDelete.length };
      },

      // ── Helpers ──────────────────────────────────────────────────────────────

      getOrdersByMonth: (year, month) => {
        const prefix = `${year}-${String(month).padStart(2, "0")}`;
        return get().orders.filter((o) => o.usage_date.startsWith(prefix));
      },

      getPackageByCode: (code) =>
        get().packages.find((p) => p.code.toUpperCase() === code.toUpperCase()),

      getPlatformConfig: (platform) =>
        get().platformConfigs.find((c) => c.platform === platform),
    }),
    {
      name: "ota-store-v5",
      // version 5 → auditLog ย้ายไป Supabase (ota_audit_logs) เพื่อให้ทุก role เห็นของทีม
      // ไม่ persist auditLog ใน localStorage อีกต่อไป — โหลดจาก Supabase แทน
      version: 5,
      migrate: (state: unknown) => {
        const s = (state ?? {}) as Record<string, unknown>;
        return {
          orders:            Array.isArray(s.orders)           ? s.orders           : [],
          packages:          Array.isArray(s.packages)         ? s.packages         : [],
          platformConfigs:   Array.isArray(s.platformConfigs)  ? s.platformConfigs  : [],
          vehicleJoinGroups: Array.isArray(s.vehicleJoinGroups)? s.vehicleJoinGroups: [],
          groupCosts:        Array.isArray(s.groupCosts)       ? s.groupCosts       : [],
          loaded:            Boolean(s.loaded),
          auditLog:          [], // โหลดจาก Supabase ใน loadFromSupabase แทน
        };
      },
    }
  )
);

// ─── Seed helper (run once when DB packages table is empty) ──────────────────

async function seedPackages() {
  if (!supabase) return;
  const { error } = await supabase.from("ota_packages").upsert(
    SEED_PACKAGES.map((p) => ({
      id:              p.id,
      code:            p.code,
      name:            p.name,
      platform_prices: p.platform_prices,
    })),
    { onConflict: "id" }
  );
  if (error) console.error("[ota] seed packages error:", error);
}
