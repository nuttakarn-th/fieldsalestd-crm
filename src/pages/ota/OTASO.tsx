/**
 * OTASO.tsx — ติดตามสถานะการส่ง SO (1 SO = 1 รหัส Group)
 * Route: /ota/so
 *
 * ขั้นตอน: OTA ทำ ➜ น้องจิงเซ็นชื่อ ➜ ส่งบัญชี
 *   not_started = ยังไม่เริ่ม (Not Started)
 *   pending     = รอตรวจ (Pending)
 *   confirm     = ส่งบัญชีแล้ว (Confirm)
 *
 * ข้อมูล: ota_so_status (สถานะล่าสุด) + ota_so_history (DB trigger บันทึกทุกการเปลี่ยน: ใคร / เมื่อไหร่)
 * Group ที่ยังไม่เคยเปลี่ยนสถานะ = ยังไม่เริ่ม (ไม่ต้องสร้างแถวล่วงหน้า)
 */
import { useEffect, useMemo, useState, useCallback } from "react";
import { Search, History, ChevronLeft, ChevronRight, X, ArrowRight, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useOTAStore } from "@/store/otaStore";
import { useCurrentUser } from "@/store/authStore";
import { cn } from "@/lib/utils";

type SOStatus = "not_started" | "pending" | "confirm" | "received";

const STATUS: Record<SOStatus, { th: string; en: string; cls: string; dot: string }> = {
  not_started: { th: "ยังไม่เริ่ม",   en: "Not Started", cls: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-white/10 dark:text-gray-300 dark:border-white/10", dot: "bg-gray-400" },
  pending:     { th: "รอตรวจ",       en: "Pending",     cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30", dot: "bg-amber-500" },
  confirm:     { th: "ส่งบัญชีแล้ว", en: "Confirm",     cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30", dot: "bg-blue-500" },
  received:    { th: "บัญชีรับแล้ว", en: "Received",    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30", dot: "bg-emerald-500" },
};
const ORDER: SOStatus[] = ["not_started", "pending", "confirm", "received"];
const NEXT: Record<SOStatus, { to: SOStatus; label: string } | null> = {
  not_started: { to: "pending",  label: "ส่งตรวจ" },
  pending:     { to: "confirm",  label: "เซ็นแล้ว · ส่งบัญชี" },
  confirm:     { to: "received", label: "รับเรื่องแล้ว" },
  received:    null,
};
/** ข้อความเมื่อรอคนอื่นทำขั้นถัดไป */
const WAIT: Partial<Record<SOStatus, string>> = {
  pending: "🔒 รอ Nanthaphak เซ็นอนุมัติ",
  confirm: "⏳ รอบัญชีรับเรื่อง",
};

interface SORow { group_number: string; status: SOStatus; note: string | null; updated_by: string | null; updated_at: string }
interface HistRow { id: number; from_status: SOStatus | null; to_status: SOStatus; note: string | null; changed_by: string | null; changed_at: string }

const fmtDT = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
const fmtD = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

function StatusBadge({ s }: { s: SOStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap", STATUS[s].cls)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", STATUS[s].dot)} />
      {STATUS[s].th} <span className="opacity-60 font-normal">({STATUS[s].en})</span>
    </span>
  );
}

export default function OTASO() {
  const orders = useOTAStore((s) => s.orders);
  const currentUser = useCurrentUser();
  const actor = currentUser?.full_name || currentUser?.username || "ไม่ทราบ";
  const isReadOnly = currentUser?.role === "OTA Viewer";
  const guardWrite = () => { if (isReadOnly) { toast.error("👁 View Only — ไม่สามารถบันทึกได้"); return true; } return false; };

  // ผู้มีสิทธิ์ "ส่งบัญชีแล้ว (Confirm)" — อ่านจาก ota_so_approvers (DB trigger บังคับอีกชั้น)
  const [approvers, setApprovers] = useState<string[]>(["std-024"]);
  useEffect(() => {
    supabase?.from("ota_so_approvers").select("user_id").then(({ data }) => {
      if (data?.length) setApprovers(data.map((r) => (r as { user_id: string }).user_id));
    });
  }, []);
  const [receivers, setReceivers] = useState<string[]>(["std-028"]);
  useEffect(() => {
    supabase?.from("ota_so_receivers").select("user_id").then(({ data }) => {
      if (data?.length) setReceivers(data.map((r) => (r as { user_id: string }).user_id));
    });
  }, []);
  const canConfirm = !!currentUser && approvers.includes(currentUser.user_id);
  const canReceive = !!currentUser && receivers.includes(currentUser.user_id);
  /** สิทธิ์เปลี่ยนสถานะ — ตรงกับ DB trigger ota_so_guard_confirm */
  const allowed = (from: SOStatus, to: SOStatus) => {
    if (from === to) return true;
    // ฝ่ายบัญชี: จัดการได้เฉพาะ SO ที่ส่งมาถึงบัญชีแล้ว (รับเรื่อง / ตีกลับ)
    if (currentUser?.role === "Accounting" && from !== "confirm" && from !== "received") return false;
    if (to === "received") return from === "confirm" && canReceive;
    if (from === "received") return canReceive;
    if (to === "confirm") return canConfirm;
    if (from === "confirm") return canConfirm || (canReceive && to === "pending");
    return true;
  };

  const [month, setMonth] = useState(() => ym(new Date()));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SOStatus | "all">("all");
  const [soMap, setSoMap] = useState<Record<string, SORow>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [histGroup, setHistGroup] = useState<string | null>(null);
  const [hist, setHist] = useState<HistRow[]>([]);
  const [saving, setSaving] = useState(false);

  // ── โหลดสถานะ + realtime ──
  const loadSO = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("ota_so_status").select("*");
    if (error) { console.warn("[ota_so_status]", error.message); return; }
    const m: Record<string, SORow> = {};
    (data ?? []).forEach((r) => { m[(r as SORow).group_number] = r as SORow; });
    setSoMap(m);
  }, []);
  useEffect(() => {
    loadSO();
    if (!supabase) return;
    const ch = supabase.channel("ota_so_status_rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "ota_so_status" }, () => loadSO())
      .subscribe();
    return () => { supabase?.removeChannel(ch); };
  }, [loadSO]);

  // ── รวม orders ตามรหัส Group (เดือนตาม Usage Date) ──
  const groups = useMemo(() => {
    const map = new Map<string, { group: string; usage: string; platforms: Set<string>; packages: Set<string>; orders: string[]; pax: number; revenue: number }>();
    orders.forEach((o) => {
      if (!o.usage_date?.startsWith(month)) return;
      const g = (o.group_number || "").trim() || `(ไม่มี Group) ${o.order_number}`;
      const cur = map.get(g) ?? { group: g, usage: o.usage_date, platforms: new Set(), packages: new Set(), orders: [], pax: 0, revenue: 0 };
      if (o.usage_date < cur.usage) cur.usage = o.usage_date;
      cur.platforms.add(o.platform);
      if (o.package_details || o.package_id) cur.packages.add(o.package_details || o.package_id);
      cur.orders.push(o.order_number);
      cur.pax += o.pax || 0;
      cur.revenue += Number(o.revenue) || 0;
      map.set(g, cur);
    });
    return [...map.values()].sort((a, b) => a.usage.localeCompare(b.usage) || a.group.localeCompare(b.group));
  }, [orders, month]);

  const statusOf = (g: string): SOStatus => soMap[g]?.status ?? "not_started";

  const counts = useMemo(() => {
    const c: Record<SOStatus, number> = { not_started: 0, pending: 0, confirm: 0, received: 0 };
    groups.forEach((g) => { c[statusOf(g.group)]++; });
    return c;
  }, [groups, soMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g) =>
      (filter === "all" || statusOf(g.group) === filter) &&
      (!q || g.group.toLowerCase().includes(q) || g.orders.some((o) => o.toLowerCase().includes(q)) ||
        [...g.packages].some((p) => p.toLowerCase().includes(q)) || [...g.platforms].some((p) => p.toLowerCase().includes(q))));
  }, [groups, filter, query, soMap]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── เปลี่ยนสถานะ ──
  async function setStatus(groupList: string[], to: SOStatus) {
    if (guardWrite() || !supabase || groupList.length === 0) return;
    if (groupList.some((g) => !allowed(statusOf(g), to))) {
      toast.error("คุณไม่มีสิทธิ์เปลี่ยนสถานะนี้ (ส่งบัญชี = Nanthaphak · รับเรื่อง/ตีกลับ = ฝ่ายบัญชี)");
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const rows = groupList.map((g) => ({ group_number: g, status: to, note: soMap[g]?.note ?? null, updated_by: actor, updated_at: now }));
    const { error } = await supabase.from("ota_so_status").upsert(rows, { onConflict: "group_number" });
    setSaving(false);
    if (error) { toast.error(error.message.replace(/^SO_\w+:\s*/, "")); return; }
    setSoMap((m) => { const n = { ...m }; rows.forEach((r) => { n[r.group_number] = r as SORow; }); return n; });
    setSelected(new Set());
    toast.success(`${groupList.length} Group → ${STATUS[to].th} (${STATUS[to].en})`);
  }

  /** บัญชีตีกลับ: confirm → pending พร้อมเหตุผล (บันทึกในหมายเหตุ + ประวัติ) */
  async function rejectToPending(g: string) {
    if (guardWrite() || !supabase) return;
    const reason = window.prompt(`ตีกลับ ${g} ให้ทีม OTA แก้ไข\nระบุเหตุผล (เช่น เอกสารไม่ครบ, ยอดไม่ตรง):`);
    if (reason === null) return;
    if (!reason.trim()) { toast.error("กรุณาระบุเหตุผลการตีกลับ"); return; }
    setSaving(true);
    const row = { group_number: g, status: "pending" as SOStatus, note: `↩ บัญชีตีกลับ: ${reason.trim()}`, updated_by: actor, updated_at: new Date().toISOString() };
    const { error } = await supabase.from("ota_so_status").upsert(row, { onConflict: "group_number" });
    setSaving(false);
    if (error) { toast.error(error.message.replace(/^SO_\w+:\s*/, "")); return; }
    setSoMap((m) => ({ ...m, [g]: row as SORow }));
    toast.success(`ตีกลับ ${g} → รอตรวจ แล้ว`);
  }

  async function saveNote(g: string, note: string) {
    if (guardWrite() || !supabase) return;
    const clean = note.trim() || null;
    if ((soMap[g]?.note ?? null) === clean) return;
    const row = { group_number: g, status: statusOf(g), note: clean, updated_by: actor, updated_at: new Date().toISOString() };
    const { error } = await supabase.from("ota_so_status").upsert(row, { onConflict: "group_number" });
    if (error) { toast.error("บันทึกโน้ตไม่สำเร็จ"); return; }
    setSoMap((m) => ({ ...m, [g]: row as SORow }));
    toast.success("บันทึกโน้ตแล้ว");
  }

  async function openHistory(g: string) {
    setHistGroup(g); setHist([]);
    if (!supabase) return;
    const { data } = await supabase.from("ota_so_history").select("*").eq("group_number", g).order("changed_at", { ascending: false });
    setHist((data ?? []) as HistRow[]);
  }

  const shiftMonth = (d: number) => {
    const [y, m] = month.split("-").map(Number);
    setMonth(ym(new Date(y, m - 1 + d, 1)));
    setSelected(new Set());
  };
  const monthLabel = new Date(month + "-01T00:00:00").toLocaleDateString("th-TH", { month: "long", year: "numeric" });

  const toggle = (g: string) => setSelected((s) => { const n = new Set(s); n.has(g) ? n.delete(g) : n.add(g); return n; });
  const allVisibleSelected = visible.length > 0 && visible.every((v) => selected.has(v.group));

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><FileCheck2 className="w-6 h-6 text-purple-600" /> SO Tracking</h1>
          <p className="text-sm text-muted-foreground">
            ติดตามการส่ง SO รายรหัส Group: <b>OTA ทำ</b> ➜ <b>Nanthaphak เซ็นอนุมัติ</b> ➜ <b>ส่งบัญชี</b> ➜ <b>บัญชีรับเรื่อง</b>
          </p>
        </div>
        <div className="flex items-center gap-1 bg-card border rounded-lg px-1 py-1">
          <button onClick={() => shiftMonth(-1)} className="p-1.5 rounded hover:bg-muted"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm font-semibold min-w-[130px] text-center">{monthLabel}</span>
          <button onClick={() => shiftMonth(1)} className="p-1.5 rounded hover:bg-muted"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Status summary / filter */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {(["all", ...ORDER] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)}
            className={cn("text-left rounded-xl border px-4 py-3 transition-colors",
              filter === k ? "border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/50 dark:bg-purple-500/10" : "bg-card hover:bg-muted/50")}>
            <p className="text-xs text-muted-foreground">{k === "all" ? "ทั้งหมด" : `${STATUS[k].th} (${STATUS[k].en})`}</p>
            <p className="text-2xl font-bold mt-0.5">{k === "all" ? groups.length : counts[k]}</p>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหารหัส Group / Order # / Package / Platform"
            className="w-full pl-9 pr-3 py-2 text-sm bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
        </div>
        {selected.size > 0 && (
          <div className="flex items-center gap-2 bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 rounded-lg px-3 py-1.5">
            <span className="text-sm font-medium">เลือก {selected.size} Group</span>
            {ORDER.filter((s) => (s !== "confirm" || canConfirm) && (s !== "received" || canReceive)).map((s) => (
              <button key={s} disabled={saving} onClick={() => setStatus([...selected], s)}
                className={cn("text-xs px-2 py-1 rounded-md border font-semibold disabled:opacity-50", STATUS[s].cls)}>
                → {STATUS[s].th}
              </button>
            ))}
            <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b text-xs text-muted-foreground">
              <th className="px-3 py-2.5 w-8">
                <input type="checkbox" checked={allVisibleSelected} disabled={isReadOnly}
                  onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((v) => v.group)))} />
              </th>
              <th className="text-left px-3 py-2.5 font-medium">Usage Date</th>
              <th className="text-left px-3 py-2.5 font-medium">Group #</th>
              <th className="text-left px-3 py-2.5 font-medium">Platform</th>
              <th className="text-left px-3 py-2.5 font-medium">Package</th>
              <th className="text-center px-3 py-2.5 font-medium">Orders / คน</th>
              <th className="text-right px-3 py-2.5 font-medium">Revenue</th>
              <th className="text-left px-3 py-2.5 font-medium">สถานะ SO</th>
              <th className="text-left px-3 py-2.5 font-medium">อัปเดตล่าสุด</th>
              <th className="text-left px-3 py-2.5 font-medium min-w-[160px]">หมายเหตุ</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr><td colSpan={11} className="text-center py-12 text-muted-foreground">ไม่มี Group ในเดือนนี้</td></tr>
            )}
            {visible.map((g) => {
              const st = statusOf(g.group);
              const so = soMap[g.group];
              const next = NEXT[st];
              return (
                <tr key={g.group} className={cn("border-b last:border-0 hover:bg-muted/30", selected.has(g.group) && "bg-purple-50/50 dark:bg-purple-500/5")}>
                  <td className="px-3 py-2.5 text-center">
                    <input type="checkbox" checked={selected.has(g.group)} disabled={isReadOnly} onChange={() => toggle(g.group)} />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-medium">{fmtD(g.usage)}</td>
                  <td className="px-3 py-2.5 font-mono text-xs font-semibold">{g.group}</td>
                  <td className="px-3 py-2.5 text-xs">{[...g.platforms].join(", ")}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground max-w-[180px] truncate" title={[...g.packages].join(", ")}>{[...g.packages].join(", ") || "-"}</td>
                  <td className="px-3 py-2.5 text-center text-xs" title={g.orders.join(", ")}>{g.orders.length} / {g.pax}</td>
                  <td className="px-3 py-2.5 text-right text-xs tabular-nums">{g.revenue.toLocaleString()}</td>
                  <td className="px-3 py-2.5">
                    <select value={st} disabled={isReadOnly || saving || ORDER.every((s) => s === st || !allowed(st, s))}
                      title={ORDER.every((s) => s === st || !allowed(st, s)) ? "คุณไม่มีสิทธิ์เปลี่ยนสถานะนี้" : undefined}
                      onChange={(e) => setStatus([g.group], e.target.value as SOStatus)}
                      className={cn("text-xs font-semibold rounded-full border px-2 py-1 cursor-pointer focus:outline-none disabled:cursor-not-allowed", STATUS[st].cls)}>
                      {ORDER.map((s) => (
                        <option key={s} value={s} disabled={!allowed(st, s)}>
                          {STATUS[s].th} ({STATUS[s].en}){!allowed(st, s) ? " 🔒" : ""}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                    {so ? (
                      <div>
                        <div className="font-medium">{so.updated_by ?? "ไม่ทราบ"}</div>
                        <div className="text-muted-foreground">{fmtDT(so.updated_at)}</div>
                      </div>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <input defaultValue={so?.note ?? ""} key={so?.updated_at ?? "n"}
                      disabled={isReadOnly || (currentUser?.role === "Accounting" && st !== "confirm" && st !== "received")}
                      onBlur={(e) => saveNote(g.group, e.target.value)}
                      placeholder="เพิ่มหมายเหตุ…"
                      className="w-full text-xs bg-transparent border-b border-transparent hover:border-border focus:border-purple-500 focus:outline-none py-0.5" />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1 justify-end">
                      {next && !isReadOnly && allowed(st, next.to) && (
                        <button disabled={saving} onClick={() => setStatus([g.group], next.to)}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50">
                          {next.label} <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      {next && !isReadOnly && !allowed(st, next.to) && WAIT[st] && (
                        <span className="text-[11px] text-muted-foreground px-2">{WAIT[st]}</span>
                      )}
                      {st === "confirm" && canReceive && !isReadOnly && (
                        <button disabled={saving} onClick={() => rejectToPending(g.group)}
                          title="เอกสารไม่ครบ — ส่งกลับให้ทีม OTA แก้"
                          className="text-xs font-semibold px-2.5 py-1 rounded-md border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:hover:bg-red-500/10 disabled:opacity-50">
                          ตีกลับ
                        </button>
                      )}
                      <button onClick={() => openHistory(g.group)} title="ประวัติการเปลี่ยนสถานะ"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground"><History className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* History panel */}
      {histGroup && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setHistGroup(null)}>
          <div className="bg-card rounded-2xl border shadow-2xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div>
                <h2 className="font-semibold">ประวัติสถานะ SO</h2>
                <p className="text-xs text-muted-foreground font-mono">{histGroup}</p>
              </div>
              <button onClick={() => setHistGroup(null)} className="p-1 rounded hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-y-auto p-5 space-y-3">
              {hist.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">ยังไม่มีการเปลี่ยนสถานะ (ยังไม่เริ่ม)</p>}
              {hist.map((h) => (
                <div key={h.id} className="flex gap-3">
                  <div className={cn("w-2 h-2 rounded-full mt-1.5 shrink-0", STATUS[h.to_status].dot)} />
                  <div className="text-sm">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {h.from_status && h.from_status !== h.to_status
                        ? <>{STATUS[h.from_status].th} <ArrowRight className="w-3 h-3" /> <StatusBadge s={h.to_status} /></>
                        : h.from_status === h.to_status ? <span>แก้หมายเหตุ</span> : <StatusBadge s={h.to_status} />}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{h.changed_by ?? "ไม่ทราบ"} · {fmtDT(h.changed_at)}</div>
                    {h.note && <div className="text-xs mt-1 bg-muted/50 rounded px-2 py-1">📝 {h.note}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
