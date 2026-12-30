/**
 * OTAYearCompare.tsx — แท็บ "เทียบปี" ใน OTA Dashboard (v2)
 *
 * - ปีหลัก vs ปีที่เทียบ (2026–2030) — ค่าเริ่มต้น: ปีปัจจุบัน vs ปีก่อน
 * - ช่วงเวลา 3 แบบ:
 *     "ช่วงที่มีข้อมูลตรงกัน" (ค่าเริ่มต้น) — เทียบเฉพาะเดือนที่ทั้งสองปีมีข้อมูล → % สมเหตุสมผล
 *     "ทั้งปี" / "เลือกเดือน"
 * - ซ่อน % เมื่อข้อมูลไม่พอเทียบ (ปีใดปีหนึ่งไม่ครบช่วง / ไม่มีข้อมูล / เปลี่ยนเกิน ±300%)
 * - นับตาม Usage Date / Booking Date ตามที่เลือกใน Dashboard
 */
import { useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend,
} from "recharts";
import { ArrowUp, ArrowDown, ArrowLeftRight, Info } from "lucide-react";
import type { OTAOrder } from "@/store/otaStore";

const YEARS = [2026, 2027, 2028, 2029, 2030];
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const C_A = "#7c3aed";   // ปีหลัก — ม่วง
const C_B = "#64748b";   // ปีที่เทียบ — เทาเข้ม (แยกสีชัด)
const MAX_SANE_PCT = 300;

type RangeMode = "matched" | "year" | "months";
interface Stats { revenue: number; orders: number; pax: number }

const calc = (list: OTAOrder[]): Stats => ({
  revenue: list.reduce((s, o) => s + (Number(o.revenue) || 0), 0),
  orders: list.length,
  pax: list.reduce((s, o) => s + (o.pax || 0), 0),
});

const fmtMoney = (n: number) =>
  n >= 1_000_000 ? `฿${(n / 1_000_000).toFixed(2)}M` : n >= 1000 ? `฿${(n / 1000).toFixed(1)}k` : `฿${Math.round(n).toLocaleString()}`;

/** "2027-06-30" → "30 มิ.ย. 70" */
const fmtThai = (iso: string) => {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${String(y + 543).slice(-2)}`;
};

const seg = (on: boolean) =>
  `px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${on ? "bg-purple-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`;

export default function OTAYearCompare({
  orders, dateField,
}: { orders: OTAOrder[]; dateField: "usage_date" | "booking_date" }) {
  const nowYear = new Date().getFullYear();
  const clampY = (y: number) => Math.min(Math.max(y, YEARS[0]), YEARS[YEARS.length - 1]);
  const thisYear = clampY(nowYear);
  const prevOf = (a: number) => (YEARS.includes(a - 1) ? a - 1 : null);

  const [compare, setCompare] = useState(prevOf(thisYear) !== null);
  const [rangeMode, setRangeMode] = useState<RangeMode>("matched");
  const [yearA, setYearAState] = useState(thisYear);
  const [yearB, setYearB] = useState(prevOf(thisYear) ?? (YEARS.includes(thisYear + 1) ? thisYear + 1 : thisYear));
  const [mFrom, setMFrom] = useState(1);
  const [mTo, setMTo] = useState(12);

  const setYearA = (y: number) => {
    setYearAState(y);
    if (y === yearB) setYearB(prevOf(y) ?? (y + 1 <= YEARS[YEARS.length - 1] ? y + 1 : y - 1));
  };
  const swap = () => { const a = yearA; setYearAState(yearB); setYearB(a); };

  const dateOf = (o: OTAOrder) => (o[dateField] ?? o.usage_date) || "";
  const byYear = (y: number) => orders.filter((o) => dateOf(o).startsWith(String(y)));
  const allA = useMemo(() => byYear(yearA), [orders, yearA, dateField]); // eslint-disable-line react-hooks/exhaustive-deps
  const allB = useMemo(() => byYear(yearB), [orders, yearB, dateField]); // eslint-disable-line react-hooks/exhaustive-deps

  const monthSpan = (list: OTAOrder[]) => {
    if (!list.length) return null;
    let mn = "9999", mx = "";
    list.forEach((o) => { const d = dateOf(o); if (d < mn) mn = d; if (d > mx) mx = d; });
    return { first: Number(mn.slice(5, 7)), last: Number(mx.slice(5, 7)), lastDate: mx };
  };
  const spanA = monthSpan(allA);
  const spanB = monthSpan(allB);

  // ── ช่วงเดือนที่ใช้จริง ──
  const range = useMemo(() => {
    if (rangeMode === "months") return { from: Math.min(mFrom, mTo), to: Math.max(mFrom, mTo) };
    if (rangeMode === "year") return { from: 1, to: 12 };
    // matched: เดือนที่ทั้งสองปีมีข้อมูล (โหมดปีเดียว = ช่วงที่ปีนั้นมีข้อมูล)
    const spans = [spanA, compare ? spanB : spanA].filter(Boolean) as { first: number; last: number }[];
    if (spans.length < (compare ? 2 : 1)) return { from: 1, to: 12 };
    const from = Math.max(...spans.map((s) => s.first));
    const to = Math.min(...spans.map((s) => s.last));
    return from <= to ? { from, to } : { from: 1, to: 12 };
  }, [rangeMode, mFrom, mTo, spanA, spanB, compare]);

  const inRange = (list: OTAOrder[]) => list.filter((o) => {
    const m = Number(dateOf(o).slice(5, 7));
    return m >= range.from && m <= range.to;
  });
  const ordersA = useMemo(() => inRange(allA), [allA, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const ordersB = useMemo(() => (compare ? inRange(allB) : []), [allB, range, compare]); // eslint-disable-line react-hooks/exhaustive-deps
  const sA = calc(ordersA), sB = calc(ordersB);

  // ปีใดยังไม่ครบช่วงที่เลือก (ข้อมูลสิ้นสุดก่อนเดือนสุดท้ายของช่วง)
  const incomplete = (span: typeof spanA) => !span || span.last < range.to || span.first > range.from;
  const aIncomplete = incomplete(spanA);
  const bIncomplete = compare && incomplete(spanB);
  const comparable = compare && !aIncomplete && !bIncomplete;

  const chartData = useMemo(() => {
    const rows = [];
    for (let m = range.from; m <= range.to; m++) {
      const mm = String(m).padStart(2, "0");
      const a = ordersA.filter((o) => dateOf(o).slice(5, 7) === mm);
      const b = ordersB.filter((o) => dateOf(o).slice(5, 7) === mm);
      rows.push({
        name: MONTHS[m - 1],
        [`r${yearA}`]: Math.round(a.reduce((s, o) => s + (Number(o.revenue) || 0), 0)),
        [`o${yearA}`]: a.length,
        ...(compare ? { [`r${yearB}`]: Math.round(b.reduce((s, o) => s + (Number(o.revenue) || 0), 0)), [`o${yearB}`]: b.length } : {}),
      });
    }
    return rows;
  }, [ordersA, ordersB, range, yearA, yearB, compare]); // eslint-disable-line react-hooks/exhaustive-deps

  const rangeLabel = range.from === 1 && range.to === 12 ? "ทั้งปี" : range.from === range.to ? MONTHS[range.from - 1] : `${MONTHS[range.from - 1]}–${MONTHS[range.to - 1]}`;
  const curMonth = new Date().getMonth() + 1;
  const q = Math.ceil(curMonth / 3);

  const cards: { label: string; a: number; b: number; fmt: (n: number) => string }[] = [
    { label: "Revenue", a: sA.revenue, b: sB.revenue, fmt: fmtMoney },
    { label: "Orders", a: sA.orders, b: sB.orders, fmt: (n) => n.toLocaleString() },
    { label: "ลูกค้า (pax)", a: sA.pax, b: sB.pax, fmt: (n) => n.toLocaleString() },
    { label: "เฉลี่ย / order", a: sA.orders ? sA.revenue / sA.orders : 0, b: sB.orders ? sB.revenue / sB.orders : 0, fmt: fmtMoney },
  ];

  const shortcuts = [
    { label: "ปีนี้ vs ปีก่อน", fn: () => { setCompare(true); setRangeMode("matched"); setYearAState(thisYear); setYearB(prevOf(thisYear) ?? thisYear + 1); } },
    { label: "ไตรมาสนี้ vs ปีก่อน", fn: () => { setCompare(true); setRangeMode("months"); setYearAState(thisYear); setYearB(prevOf(thisYear) ?? thisYear + 1); setMFrom((q - 1) * 3 + 1); setMTo(q * 3); } },
    { label: "เดือนนี้ vs ปีก่อน", fn: () => { setCompare(true); setRangeMode("months"); setYearAState(thisYear); setYearB(prevOf(thisYear) ?? thisYear + 1); setMFrom(curMonth); setMTo(curMonth); } },
    { label: "High season (พ.ย.–ธ.ค.)", fn: () => { setCompare(true); setRangeMode("months"); setMFrom(11); setMTo(12); } },
  ];

  const selCls = "text-sm font-semibold border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-purple-500";

  return (
    <div className="space-y-4">
      {/* ── Filter bar — 3 โซนกระจายเต็มแนวนอน ── */}
      <div className="rounded-xl border bg-card">
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x">
          {/* โซน 1: ปี */}
          <div className="p-4">
            <p className="text-xs text-muted-foreground mb-2">ปีที่ดู</p>
            <div className="flex items-center gap-2 flex-wrap">
              <select aria-label="ปีหลัก" value={yearA} onChange={(e) => setYearA(Number(e.target.value))}
                className={selCls} style={{ color: C_A }}>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              {compare && (
                <>
                  <span className="text-xs text-muted-foreground">เทียบกับ</span>
                  <select aria-label="ปีที่เทียบ" value={yearB} onChange={(e) => setYearB(Number(e.target.value))}
                    className={selCls} style={{ color: C_B }}>
                    {YEARS.filter((y) => y !== yearA).map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <button onClick={swap} title="สลับปี" aria-label="สลับปีหลักกับปีที่เทียบ"
                    className="p-1.5 rounded-lg border hover:bg-muted text-muted-foreground">
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* โซน 2: ช่วงเวลา */}
          <div className="p-4">
            <p className="text-xs text-muted-foreground mb-2">ช่วงเวลา</p>
            <div className="inline-flex rounded-lg border overflow-hidden">
              <button className={seg(rangeMode === "matched")} onClick={() => setRangeMode("matched")}
                title="เทียบเฉพาะเดือนที่ทั้งสองปีมีข้อมูล">ช่วงที่มีข้อมูลตรงกัน</button>
              <button className={seg(rangeMode === "year")} onClick={() => setRangeMode("year")}>ทั้งปี</button>
              <button className={seg(rangeMode === "months")} onClick={() => setRangeMode("months")}>เลือกเดือน</button>
            </div>
            {rangeMode === "months" && (
              <div className="flex items-center gap-1.5 mt-2">
                <select aria-label="เดือนเริ่ม" value={mFrom} onChange={(e) => setMFrom(Number(e.target.value))}
                  className="text-sm border rounded-lg px-2 py-1 bg-background">
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <span className="text-xs text-muted-foreground">ถึง</span>
                <select aria-label="เดือนสิ้นสุด" value={mTo} onChange={(e) => setMTo(Number(e.target.value))}
                  className="text-sm border rounded-lg px-2 py-1 bg-background">
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </div>
            )}
          </div>

          {/* โซน 3: โหมด */}
          <div className="p-4">
            <p className="text-xs text-muted-foreground mb-2">โหมด</p>
            <div className="inline-flex rounded-lg border overflow-hidden">
              <button className={seg(compare)} onClick={() => setCompare(true)}>เทียบ 2 ปี</button>
              <button className={seg(!compare)} onClick={() => setCompare(false)}>ดูปีเดียว</button>
            </div>
          </div>
        </div>

        {/* ทางลัด — แถวล่างเต็มความกว้าง */}
        <div className="border-t px-4 py-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">ทางลัด</span>
          {shortcuts.map((s) => (
            <button key={s.label} onClick={s.fn}
              className="text-xs px-3 py-1 rounded-full border hover:bg-purple-50 hover:border-purple-300 dark:hover:bg-purple-500/10">{s.label}</button>
          ))}
        </div>
      </div>

      {/* ── สรุปสิ่งที่กำลังดู ── */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-muted-foreground">{compare ? "กำลังเทียบ" : "กำลังดู"}</span>
        <span className="font-semibold" style={{ color: C_A }}>{rangeLabel} {yearA}</span>
        {compare && <><span className="text-muted-foreground">กับ</span><span className="font-semibold" style={{ color: C_B }}>{rangeLabel} {yearB}</span></>}
        <span className="text-xs text-muted-foreground">· นับตาม {dateField === "usage_date" ? "Usage Date" : "Booking Date"}</span>
      </div>

      {/* ── คำเตือนข้อมูลไม่ครบ ── */}
      {(aIncomplete || bIncomplete) && (
        <div className="flex items-start gap-2 text-xs rounded-lg border border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300 px-3 py-2">
          <Info className="w-4 h-4 shrink-0 mt-px" />
          <div>
            {[
              aIncomplete && (spanA ? `ปี ${yearA} มีข้อมูลถึง ${fmtThai(spanA.lastDate)}` : `ปี ${yearA} ยังไม่มีข้อมูล`),
              bIncomplete && (spanB ? `ปี ${yearB} มีข้อมูลถึง ${fmtThai(spanB.lastDate)}` : `ปี ${yearB} ยังไม่มีข้อมูล`),
            ].filter(Boolean).join(" · ")}
            {" "}— ข้อมูลยังไม่ครบช่วงที่เลือก จึงไม่แสดง %
            {rangeMode !== "matched" && compare && (
              <button onClick={() => setRangeMode("matched")} className="ml-1 underline font-medium">เทียบเฉพาะช่วงที่มีข้อมูลตรงกัน</button>
            )}
          </div>
        </div>
      )}

      {/* ── KPI ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => {
          const pct = c.b ? ((c.a - c.b) / c.b) * 100 : null;
          const showPct = comparable && pct !== null && Math.abs(pct) <= MAX_SANE_PCT;
          return (
            <div key={c.label} className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="text-2xl font-bold mt-1" style={{ color: C_A }}>{c.fmt(c.a)}</p>
              {compare && (
                <div className="mt-1.5 pt-1.5 border-t text-xs flex items-center justify-between gap-2">
                  <span style={{ color: C_B }}>{yearB}: <b>{c.fmt(c.b)}</b></span>
                  {showPct ? (
                    <span className={`font-semibold inline-flex items-center gap-0.5 ${pct! >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                      {pct! >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                      {pct! >= 0 ? "+" : ""}{pct!.toFixed(1)}%
                    </span>
                  ) : (
                    <span className="text-muted-foreground">ข้อมูลยังไม่พอเทียบ</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: "Revenue รายเดือน", key: "r", money: true },
          { title: "Orders รายเดือน", key: "o", money: false },
        ].map((ch) => (
          <div key={ch.key} className="rounded-xl border bg-card p-4">
            <p className="text-sm font-semibold mb-2">{ch.title}</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false}
                  tickFormatter={(v) => (ch.money && v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <RTooltip formatter={(v: number) => (ch.money ? `฿${v.toLocaleString()}` : v.toLocaleString())} />
                <Legend />
                <Bar dataKey={`${ch.key}${yearA}`} name={String(yearA)} fill={C_A} radius={[4, 4, 0, 0]} />
                {compare && <Bar dataKey={`${ch.key}${yearB}`} name={String(yearB)} fill={C_B} radius={[4, 4, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </div>
  );
}
