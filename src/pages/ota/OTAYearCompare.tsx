/**
 * OTAYearCompare.tsx — แท็บ "เทียบปี" ใน OTA Dashboard
 * - โหมด: ดูปีเดียว / เทียบปี
 * - ช่วงเวลา: ทั้งปี / เลือกช่วงเดือน (ใช้ช่วงเดือนเดียวกันทั้ง 2 ปี)
 * - ปีให้เลือก 2026–2030
 * - นับตามวันที่ที่เลือกไว้ใน Dashboard (Usage Date / Booking Date)
 */
import { useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend,
} from "recharts";
import { ArrowUp, ArrowDown } from "lucide-react";
import type { OTAOrder } from "@/store/otaStore";

const YEARS = [2026, 2027, 2028, 2029, 2030];
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const C_A = "#7c3aed";
const C_B = "#c4b5fd";

type Range = { from: number; to: number }; // 1–12

interface Stats { revenue: number; orders: number; pax: number; groups: number }

function calc(orders: OTAOrder[]): Stats {
  return {
    revenue: orders.reduce((s, o) => s + (Number(o.revenue) || 0), 0),
    orders: orders.length,
    pax: orders.reduce((s, o) => s + (o.pax || 0), 0),
    groups: new Set(orders.map((o) => o.group_number).filter(Boolean)).size,
  };
}

const fmtMoney = (n: number) =>
  n >= 1_000_000 ? `฿${(n / 1_000_000).toFixed(2)}M` : n >= 1000 ? `฿${(n / 1000).toFixed(1)}k` : `฿${Math.round(n).toLocaleString()}`;

function Delta({ a, b }: { a: number; b: number }) {
  if (!b) return <span className="text-xs text-muted-foreground">ไม่มีข้อมูลปีที่เทียบ</span>;
  const pct = ((a - b) / b) * 100;
  const up = pct >= 0;
  return (
    <span className={`text-xs font-medium inline-flex items-center gap-0.5 ${up ? "text-emerald-600" : "text-red-600"}`}>
      {up ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
      {up ? "+" : ""}{pct.toFixed(1)}%
    </span>
  );
}

const segBtn = (on: boolean) =>
  `px-3 py-1.5 text-xs font-medium transition-colors ${on ? "bg-purple-600 text-white" : "text-muted-foreground hover:text-foreground"}`;

export default function OTAYearCompare({
  orders, dateField,
}: { orders: OTAOrder[]; dateField: "usage_date" | "booking_date" }) {
  const clampY = (y: number) => Math.min(Math.max(y, YEARS[0]), YEARS[YEARS.length - 1]);
  const thisYear = clampY(new Date().getFullYear());
  /** ปีที่เทียบ: ปีก่อนหน้า ถ้าไม่มีในรายการใช้ปีถัดไป */
  const otherYear = (a: number) => (YEARS.includes(a - 1) ? a - 1 : a + 1);
  const [compare, setCompare] = useState(true);
  const [months, setMonths] = useState(false);
  const [yearA, setYearAState] = useState(thisYear);
  const [yearB, setYearB] = useState(otherYear(thisYear));
  const setYearA = (y: number) => { setYearAState(y); if (y === yearB) setYearB(otherYear(y)); };
  const [range, setRange] = useState<Range>({ from: 1, to: 12 });

  const r: Range = months ? { from: Math.min(range.from, range.to), to: Math.max(range.from, range.to) } : { from: 1, to: 12 };

  const pick = (year: number) =>
    orders.filter((o) => {
      const d = (o[dateField] ?? o.usage_date) || "";
      if (!d.startsWith(String(year))) return false;
      const m = Number(d.slice(5, 7));
      return m >= r.from && m <= r.to;
    });

  const ordersA = useMemo(() => pick(yearA), [orders, yearA, r.from, r.to, dateField]); // eslint-disable-line react-hooks/exhaustive-deps
  const ordersB = useMemo(() => (compare ? pick(yearB) : []), [orders, yearB, compare, r.from, r.to, dateField]); // eslint-disable-line react-hooks/exhaustive-deps
  const sA = calc(ordersA);
  const sB = calc(ordersB);

  // ข้อมูลล่าสุดของแต่ละปี — เตือนเมื่อปียังไม่ครบ
  const lastDate = (list: OTAOrder[]) => list.reduce((mx, o) => { const d = o[dateField] ?? o.usage_date; return d > mx ? d : mx; }, "");

  const chartData = useMemo(() => {
    const rows = [];
    for (let m = r.from; m <= r.to; m++) {
      const p = (y: number) => `${y}-${String(m).padStart(2, "0")}`;
      const a = ordersA.filter((o) => (o[dateField] ?? o.usage_date).startsWith(p(yearA)));
      const b = ordersB.filter((o) => (o[dateField] ?? o.usage_date).startsWith(p(yearB)));
      rows.push({
        name: MONTHS[m - 1],
        [String(yearA)]: Math.round(a.reduce((s, o) => s + (Number(o.revenue) || 0), 0)),
        ...(compare ? { [String(yearB)]: Math.round(b.reduce((s, o) => s + (Number(o.revenue) || 0), 0)) } : {}),
        [`o${yearA}`]: a.length,
        ...(compare ? { [`o${yearB}`]: b.length } : {}),
      });
    }
    return rows;
  }, [ordersA, ordersB, yearA, yearB, compare, r.from, r.to, dateField]);

  const rangeLabel = months ? `${MONTHS[r.from - 1]}–${MONTHS[r.to - 1]} ` : "ทั้งปี ";
  const shortcut = (fn: () => void) => () => { fn(); };
  const curMonth = new Date().getMonth() + 1;
  const q = Math.ceil(curMonth / 3);

  const cards: { label: string; a: number; b: number; fmt: (n: number) => string }[] = [
    { label: "Revenue", a: sA.revenue, b: sB.revenue, fmt: fmtMoney },
    { label: "Orders", a: sA.orders, b: sB.orders, fmt: (n) => n.toLocaleString() },
    { label: "ลูกค้า (pax)", a: sA.pax, b: sB.pax, fmt: (n) => n.toLocaleString() },
    { label: "เฉลี่ย / order", a: sA.orders ? sA.revenue / sA.orders : 0, b: sB.orders ? sB.revenue / sB.orders : 0, fmt: fmtMoney },
  ];

  return (
    <div className="space-y-4">
      {/* ── Filter ── */}
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">โหมด</p>
            <div className="inline-flex rounded-lg border overflow-hidden">
              <button className={segBtn(!compare)} onClick={() => setCompare(false)}>ดูปีเดียว</button>
              <button className={segBtn(compare)} onClick={() => setCompare(true)}>เทียบปี</button>
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">ช่วงเวลา</p>
            <div className="inline-flex rounded-lg border overflow-hidden">
              <button className={segBtn(!months)} onClick={() => setMonths(false)}>ทั้งปี</button>
              <button className={segBtn(months)} onClick={() => setMonths(true)}>เลือกช่วงเดือน</button>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block" htmlFor="yc-a">ปีหลัก</label>
            <select id="yc-a" value={yearA} onChange={(e) => setYearA(Number(e.target.value))}
              className="text-sm border rounded-lg px-2 py-1.5 bg-background">
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          {compare && (
            <div>
              <label className="text-xs text-muted-foreground mb-1 block" htmlFor="yc-b">เทียบกับ</label>
              <select id="yc-b" value={yearB} onChange={(e) => setYearB(Number(e.target.value))}
                className="text-sm border rounded-lg px-2 py-1.5 bg-background">
                {YEARS.filter((y) => y !== yearA).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          )}
          {months && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">เดือน</p>
              <div className="flex items-center gap-1.5">
                <select aria-label="เดือนเริ่ม" value={range.from} onChange={(e) => setRange((x) => ({ ...x, from: Number(e.target.value) }))}
                  className="text-sm border rounded-lg px-2 py-1.5 bg-background">
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <span className="text-xs text-muted-foreground">ถึง</span>
                <select aria-label="เดือนสิ้นสุด" value={range.to} onChange={(e) => setRange((x) => ({ ...x, to: Number(e.target.value) }))}
                  className="text-sm border rounded-lg px-2 py-1.5 bg-background">
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Shortcuts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground mr-1">ทางลัด</span>
          {[
            { label: "ปีนี้ vs ปีก่อน", fn: () => { setCompare(true); setMonths(false); setYearAState(thisYear); setYearB(otherYear(thisYear)); } },
            { label: "ไตรมาสนี้ vs ปีก่อน", fn: () => { setCompare(true); setMonths(true); setYearAState(thisYear); setYearB(otherYear(thisYear)); setRange({ from: (q - 1) * 3 + 1, to: q * 3 }); } },
            { label: "เดือนนี้ vs ปีก่อน", fn: () => { setCompare(true); setMonths(true); setYearAState(thisYear); setYearB(otherYear(thisYear)); setRange({ from: curMonth, to: curMonth }); } },
            { label: "High season (พ.ย.–ธ.ค.)", fn: () => { setCompare(true); setMonths(true); setRange({ from: 11, to: 12 }); } },
          ].map((s) => (
            <button key={s.label} onClick={shortcut(s.fn)}
              className="text-xs px-2.5 py-1 rounded-full border hover:bg-muted">{s.label}</button>
          ))}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {compare ? <>กำลังเทียบ: <b className="text-foreground">{rangeLabel}{yearA}</b> กับ <b className="text-foreground">{rangeLabel}{yearB}</b></>
          : <>กำลังดู: <b className="text-foreground">{rangeLabel}{yearA}</b></>}
        <span className="ml-2 text-xs">(นับตาม {dateField === "usage_date" ? "Usage Date" : "Booking Date"})</span>
      </p>

      {/* ── KPI ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-3">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="text-xl font-bold mt-0.5">{c.fmt(c.a)}</p>
            {compare && (
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <Delta a={c.a} b={c.b} />
                <span className="text-xs text-muted-foreground">จาก {c.fmt(c.b)} ({yearB})</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Incomplete-year notice */}
      {(() => {
        const notes: string[] = [];
        const la = lastDate(ordersA), lb = lastDate(ordersB);
        if (ordersA.length === 0) notes.push(`ปี ${yearA} ยังไม่มีข้อมูลในช่วงนี้`);
        else if (la < `${yearA}-${String(r.to).padStart(2, "0")}`) notes.push(`ปี ${yearA} มีข้อมูลถึง ${la} — ยังไม่ครบช่วงที่เลือก`);
        if (compare) {
          if (ordersB.length === 0) notes.push(`ปี ${yearB} ยังไม่มีข้อมูลในช่วงนี้`);
          else if (lb < `${yearB}-${String(r.to).padStart(2, "0")}`) notes.push(`ปี ${yearB} มีข้อมูลถึง ${lb} — ยังไม่ครบช่วงที่เลือก`);
        }
        return notes.length ? (
          <div className="text-xs rounded-lg border border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300 px-3 py-2">
            ⚠️ {notes.join(" · ")}
          </div>
        ) : null;
      })()}

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-semibold mb-2">Revenue รายเดือน</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
              <RTooltip formatter={(v: number) => `฿${v.toLocaleString()}`} />
              <Legend />
              <Bar dataKey={String(yearA)} fill={C_A} radius={[4, 4, 0, 0]} />
              {compare && <Bar dataKey={String(yearB)} fill={C_B} radius={[4, 4, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-semibold mb-2">Orders รายเดือน</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <RTooltip />
              <Legend />
              <Bar dataKey={`o${yearA}`} name={String(yearA)} fill={C_A} radius={[4, 4, 0, 0]} />
              {compare && <Bar dataKey={`o${yearB}`} name={String(yearB)} fill={C_B} radius={[4, 4, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
