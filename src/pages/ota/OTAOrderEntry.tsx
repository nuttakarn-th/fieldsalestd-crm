/**
 * OTAOrderEntry.tsx — บันทึก OTA Orders รายวัน
 * Mirror: Standard Daycation Database → Order Entry page
 * v2: + Export XLSX + Import XLSX
 */
import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { Plus, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X, Check, Download, Upload, AlertCircle, SlidersHorizontal, ChevronDown } from "lucide-react";
import { useOTAStore, OTAPlatform, OTA_PLATFORMS, OTAOrder } from "@/store/otaStore";
import { AlertTriangle } from "lucide-react";
import { useCurrentUser } from "@/store/authStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import PickupHotelCombobox from "./PickupHotelCombobox";

// ── Nationality data ──────────────────────────────────────────────────────────
const TOP_NATIONALITIES = [
  "China","United States","United Kingdom","Germany","France",
  "Japan","South Korea","Singapore","Australia","India",
];
const MORE_NATIONALITIES = [
  "Thailand","Russia","UAE","Taiwan","Hong Kong","Malaysia","Indonesia",
  "Philippines","Vietnam","Brazil","Canada","Italy","Spain","Netherlands",
  "Sweden","Norway","Denmark","Switzerland","Austria","Poland",
  "New Zealand","South Africa","Mexico","Argentina","Turkey","Israel",
  "Egypt","Saudi Arabia","Belgium","Portugal","Greece",
];

// ── Guide options ─────────────────────────────────────────────────────────────
const GUIDE_OPTIONS = ["Chinese Guide", "English Guide", "No Guide"];

// ── SearchCombobox ────────────────────────────────────────────────────────────
interface ComboOption { value: string; label: string; sublabel?: string; group?: string }

function SearchCombobox({
  value, onChange, options, placeholder = "Select...", searchPlaceholder = "Search...",
  allowFreeText = false,
}: {
  value: string;
  onChange: (v: string) => void;
  options: ComboOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  allowFreeText?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query
    ? options.filter((o) =>
        o.label.toLowerCase().includes(query.toLowerCase()) ||
        (o.sublabel?.toLowerCase().includes(query.toLowerCase()))
      )
    : options;

  // Group by opt.group
  const groupOrder: string[] = [];
  const groups: Record<string, ComboOption[]> = {};
  filtered.forEach((o) => {
    const g = o.group ?? "";
    if (!groupOrder.includes(g)) groupOrder.push(g);
    if (!groups[g]) groups[g] = [];
    groups[g].push(o);
  });

  const selected = options.find((o) => o.value === value);
  const displayValue = selected ? selected.label : (value || null);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); setQuery(""); }}
        className="w-full flex items-center justify-between px-3 py-2 text-sm bg-background border border-border rounded-lg hover:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500 text-left transition-colors"
      >
        <span className={displayValue ? "text-foreground" : "text-muted-foreground"}>
          {displayValue ? (
            <span>
              <span className="font-medium">{displayValue}</span>
              {selected?.sublabel && <span className="ml-1 text-muted-foreground font-normal">{selected.sublabel}</span>}
            </span>
          ) : placeholder}
        </span>
        <Search className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>

      {open && (
        <div className="absolute z-[60] top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button onClick={() => setQuery("")} className="text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {/* Options list */}
          <div className="max-h-56 overflow-y-auto py-1">
            {groupOrder.map((g) => (
              <div key={g}>
                {g && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{g}</div>
                )}
                {groups[g].map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => { onChange(opt.value); setOpen(false); }}
                      className={`w-full text-left px-3 py-2 text-sm transition-colors ${isSelected ? "bg-pink-500 text-white" : "hover:bg-muted"}`}
                    >
                      <div className="font-medium leading-tight">{opt.label}</div>
                      {opt.sublabel && (
                        <div className={`text-xs leading-tight ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
                          {opt.sublabel}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
            {filtered.length === 0 && !allowFreeText && (
              <div className="px-3 py-4 text-sm text-center text-muted-foreground">ไม่พบรายการ</div>
            )}
            {filtered.length === 0 && allowFreeText && query.trim() && (
              <button
                type="button"
                onClick={() => { onChange(query.trim()); setOpen(false); setQuery(""); }}
                className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted transition-colors flex items-center gap-2"
              >
                <span className="text-purple-500 font-semibold shrink-0">+ ใช้</span>
                <span className="font-medium">"{query.trim()}"</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const PLATFORM_COLORS: Record<OTAPlatform, string> = {
  "Trip.com":     "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  "KKday":        "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  "Agent Offline":"bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
  "GetYourGuide": "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  "Viator":       "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  "Airbnb":       "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
};

// ── Sort config ───────────────────────────────────────────────────────────────
type SortKey = "booking_date" | "usage_date" | "gross_price" | "commission_pct" | "commAmt" | "discount" | "revenue";

const SORT_COLS: Array<{ label: string; key: SortKey | null; align?: "left" | "center" | "right" }> = [
  { label: "Booking Date",    key: "booking_date"   },
  { label: "Usage Date",      key: "usage_date"     },
  { label: "Order #",         key: null             },
  { label: "Group #",         key: null             },
  { label: "People",          key: null,             align: "center" },
  { label: "Platform",        key: null             },
  { label: "Package Code",    key: null             },
  { label: "Package Details", key: null             },
  { label: "Nationality",     key: null             },
  { label: "Guide",           key: null             },
  { label: "Pickup Hotel",    key: null             },
  { label: "Gross Price",     key: "gross_price",    align: "right"  },
  { label: "Comm %",          key: "commission_pct", align: "center" },
  { label: "Comm Amount",     key: "commAmt",        align: "right"  },
  { label: "Discount",        key: "discount",       align: "right"  },
  { label: "Net Revenue",     key: "revenue",        align: "right"  },
  { label: "",                key: null             },
];

const today = new Date();
const EMPTY_FORM = {
  booking_date: today.toISOString().slice(0, 10),
  usage_date: today.toISOString().slice(0, 10),
  order_number: "",
  group_number: "",
  pax: 2,
  platform: "Trip.com" as OTAPlatform,
  package_id: "",
  package_details: "",
  nationality: "",
  guide_name: "",
  pickup_hotel: "",
  gross_price: 0,
  commission_pct: 0,
  discount: 0,
  revenue: 0,
};

// Export column headers (match import template)
const EXPORT_HEADERS = [
  "Booking Date", "Usage Date", "Order #", "Group #", "People",
  "Platform", "Package Code", "Package Details", "Nationality", "Guide",
  "Pickup Hotel", "Gross Price", "Commission %", "Commission Amount", "Discount", "Net Revenue (THB)",
];

interface ImportError { row: number; message: string }

// ── MultiSelectDropdown ───────────────────────────────────────────────────────
function MultiSelectDropdown({
  label, options, selected, onChange, renderOption,
}: {
  label: string;
  options: string[];
  selected: Set<string>;
  onChange: (s: Set<string>) => void;
  renderOption?: (v: string) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const toggle = (v: string) => { const n = new Set(selected); n.has(v) ? n.delete(v) : n.add(v); onChange(n); };
  const count = selected.size;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(v => !v)}
        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-colors whitespace-nowrap",
          count > 0 ? "bg-purple-50 border-purple-300 text-purple-700 dark:bg-purple-900/30 dark:border-purple-600 dark:text-purple-300"
                    : "bg-muted border-border text-foreground hover:bg-muted/80")}>
        {label}
        {count > 0 && <span className="bg-purple-600 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold leading-none">{count}</span>}
        <ChevronDown className="w-3.5 h-3.5 opacity-50" />
      </button>
      {open && (
        <div className="absolute top-full mt-1 left-0 z-50 bg-white dark:bg-zinc-900 border border-border rounded-xl shadow-xl min-w-[180px] max-h-60 overflow-y-auto py-1">
          {options.length === 0
            ? <div className="px-3 py-2 text-xs text-muted-foreground">ไม่มีข้อมูล</div>
            : options.map(opt => (
                <button key={opt} onClick={() => toggle(opt)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted transition-colors text-left">
                  <div className={cn("w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                    selected.has(opt) ? "bg-purple-600 border-purple-600" : "border-border")}>
                    {selected.has(opt) && <Check className="w-3 h-3 text-white" />}
                  </div>
                  {renderOption ? renderOption(opt) : opt}
                </button>
              ))
          }
          {count > 0 && (
            <div className="border-t border-border mt-1 pt-1 px-3 pb-1">
              <button onClick={() => onChange(new Set())} className="text-xs text-muted-foreground hover:text-red-500 transition-colors">ล้างทั้งหมด</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function OTAOrderEntry() {
  const { orders, packages, platformConfigs, addOrder, updateOrder, deleteOrder, importOrders, clearAllOrders, clearOrdersByMonth, deduplicateOrders, getPackageByCode, highlightedOrderId, setHighlightedOrderId } = useOTAStore();
  const currentUser = useCurrentUser();
  const isReadOnly = currentUser?.role === "OTA Viewer" || currentUser?.role === "Accounting";
  const guardWrite = () => { if (isReadOnly) { toast.error("👁 View Only — ไม่สามารถบันทึกได้"); return true; } return false; };
  const importRef = useRef<HTMLInputElement>(null);

  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [importErrors, setImportErrors] = useState<ImportError[]>([]);
  const [showImportResult, setShowImportResult] = useState(false);
  const [importStats, setImportStats] = useState({ inserted: 0, updated: 0, failed: 0 });
  const [importBatchError, setImportBatchError] = useState<string | null>(null);

  // Import preview state (before confirm)
  interface ImportPreviewData {
    newRows: Omit<OTAOrder, "id" | "created_at">[];
    updateRows: { id: string; data: Omit<OTAOrder, "id" | "created_at"> }[];
    errorRows: ImportError[];
    totalRows: number;
    dupRows: Omit<OTAOrder, "id" | "created_at">[];  // 2nd+ occurrences of same order# in file
    wrongMonthRows: { original: string; rowNum: number; data: Omit<OTAOrder, "id" | "created_at"> }[]; // usage_date ≠ targetYm
    unknownPlatformRows: { rawPlatform: string; data: Omit<OTAOrder, "id" | "created_at"> }[]; // platform ไม่อยู่ใน list
    targetYm: string; // "YYYY-MM" เดือนที่ lock ไว้ตอน import
  }
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [showImportPreview, setShowImportPreview] = useState(false);
  const [autoCorrectApplied, setAutoCorrectApplied] = useState(false);
  // Platform mappings: rawName → { confirmedName, accept }
  const [platformMappings, setPlatformMappings] = useState<Record<string, { name: string; accept: boolean }>>({});
  // Commission input mode: "pct" = กรอก % แล้วคำนวณยอด | "amt" = กรอกยอดแล้วคำนวณ %
  const [commissionMode, setCommissionMode] = useState<"pct" | "amt">("pct");
  const [commissionAmtDirect, setCommissionAmtDirect] = useState<number>(0);
  const [sortKey, setSortKey] = useState<SortKey>("usage_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [sheetOrder, setSheetOrder] = useState<OTAOrder | null>(null);

  // ── Filter state ──────────────────────────────────────────────────────────
  const [filterPlatforms, setFilterPlatforms] = useState<Set<string>>(new Set());
  const [filterNats, setFilterNats] = useState<Set<string>>(new Set());
  const [filterGuide, setFilterGuide] = useState("all");
  const [filterPkgCodes, setFilterPkgCodes] = useState<Set<string>>(new Set());
  const [filterPaxMin, setFilterPaxMin] = useState("");
  const [filterPaxMax, setFilterPaxMax] = useState("");
  const [filterPriceMin, setFilterPriceMin] = useState("");
  const [filterPriceMax, setFilterPriceMax] = useState("");
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [showGroupSuggest, setShowGroupSuggest] = useState(false);
  const [previewTab, setPreviewTab] = useState<"new" | "update" | "dup" | "unknown">("new");
  const [selectedDupRows, setSelectedDupRows] = useState<Set<number>>(new Set());

  // ── Format (Clear Orders) state ────────────────────────────────────────────
  // scope: "all" = ลบทั้งหมด | "month" = ลบเฉพาะเดือนที่เลือก
  const [formatScope, setFormatScope] = useState<"all" | "month">("all");
  // Layer 1: scope picker + impact warning + checkbox
  const [showFormatL1, setShowFormatL1] = useState(false);
  const [formatL1Checked, setFormatL1Checked] = useState(false);
  // Layer 2: type-to-confirm
  const [showFormatL2, setShowFormatL2] = useState(false);
  const [formatTypeInput, setFormatTypeInput] = useState("");
  // Layer 3: hold-to-confirm
  const [showFormatL3, setShowFormatL3] = useState(false);
  const [formatHoldProgress, setFormatHoldProgress] = useState(0); // 0–100
  const formatHoldRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isFormatting, setIsFormatting] = useState(false);

  // ── Deduplicate state ───────────────────────────────────────────────────────
  const [showDedupDialog, setShowDedupDialog] = useState(false);
  const [isDeduplying, setIsDeduping] = useState(false);
  // "all" = ทั้งหมด | "YYYY-MM" = เดือนที่เลือก
  const [dedupScope, setDedupScope] = useState<"all" | string>("all");
  const [showDupPreview, setShowDupPreview] = useState(false);

  const CONFIRM_WORD = "ล้างข้อมูล";
  const HOLD_DURATION_MS = 3000;

  const resetFormatState = useCallback(() => {
    setShowFormatL1(false);
    setShowFormatL2(false);
    setShowFormatL3(false);
    setFormatL1Checked(false);
    setFormatTypeInput("");
    setFormatHoldProgress(0);
    setFormatScope("all");
    if (formatHoldRef.current) clearInterval(formatHoldRef.current);
  }, []);

  const startHold = () => {
    if (formatHoldRef.current) return;
    const startTime = Date.now();
    formatHoldRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min((elapsed / HOLD_DURATION_MS) * 100, 100);
      setFormatHoldProgress(pct);
      if (pct >= 100) {
        if (formatHoldRef.current) clearInterval(formatHoldRef.current);
        formatHoldRef.current = null;
        handleFormatConfirm();
      }
    }, 30);
  };

  const stopHold = () => {
    if (formatHoldRef.current) { clearInterval(formatHoldRef.current); formatHoldRef.current = null; }
    setFormatHoldProgress(0);
  };

  const handleFormatConfirm = async () => {
    setIsFormatting(true);
    const actor = currentUser?.full_name ?? "ระบบ";
    if (formatScope === "month") {
      const ym = `${year}-${String(month).padStart(2, "0")}`;
      await clearOrdersByMonth(ym, actor);
    } else {
      await clearAllOrders(actor);
    }
    setIsFormatting(false);
    resetFormatState();
  };

  const handleDedup = async () => {
    setIsDeduping(true);
    const ym = dedupScope === "all" ? null : dedupScope;
    await deduplicateOrders(ym, currentUser?.full_name ?? "ระบบ");
    setIsDeduping(false);
    setShowDedupDialog(false);
    setDedupScope("all");
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  // ── Notification highlight — scroll to row + flash orange ─────────────────
  useEffect(() => {
    if (!highlightedOrderId) return;
    // ถ้า order อยู่เดือนอื่น ให้เปลี่ยน month/year ไปก่อน
    const targetOrder = orders.find((o) => o.id === highlightedOrderId);
    if (targetOrder) {
      const d = new Date(targetOrder.usage_date);
      setMonth(d.getMonth() + 1);
      setYear(d.getFullYear());
    }
    // รอ React re-render หลังเปลี่ยนเดือน แล้วค่อย scroll (450ms เผื่อ Suspense/lazy)
    const scrollTimer = setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-order-id="${highlightedOrderId}"]`);
      if (row) {
        row.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 450);
    // ล้าง highlight หลัง 4s (ครบ 5 รอบ × 0.7s = 3.5s + เผื่อ)
    const clearTimer = setTimeout(() => setHighlightedOrderId(null), 4000);
    return () => { clearTimeout(scrollTimer); clearTimeout(clearTimer); };
  }, [highlightedOrderId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Option lists (derived from month's orders) ────────────────────────────
  const monthOrders = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return orders.filter(o => o.usage_date.startsWith(prefix));
  }, [orders, month, year]);
  const availPlatforms = useMemo(() => [...new Set(monthOrders.map(o => o.platform))].sort(), [monthOrders]);

  // Group numbers from orders whose window booking_date <= today <= usage_date
  const todayISO = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;
  const futureGroupNums = useMemo(() =>
    [...new Set(
      orders
        .filter(o => o.group_number && o.usage_date >= todayISO)
        .map(o => o.group_number!)
    )].sort(),
    [orders, todayISO]
  );
  const availNats      = useMemo(() => [...new Set(monthOrders.map(o => o.nationality ?? "").filter(Boolean))].sort(), [monthOrders]);
  const availGuides    = useMemo(() => [...new Set(monthOrders.map(o => o.guide_name ?? "").filter(Boolean))].sort(), [monthOrders]);
  const availPkgCodes  = useMemo(() => [...new Set(monthOrders.map(o => packages.find(p => p.id === o.package_id)?.code ?? "").filter(Boolean))].sort(), [monthOrders, packages]);

  const activeFilterCount = filterPlatforms.size + filterNats.size + (filterGuide !== "all" ? 1 : 0) + filterPkgCodes.size + (filterPaxMin || filterPaxMax ? 1 : 0) + (filterPriceMin || filterPriceMax ? 1 : 0);
  const clearAllFilters = () => { setFilterPlatforms(new Set()); setFilterNats(new Set()); setFilterGuide("all"); setFilterPkgCodes(new Set()); setFilterPaxMin(""); setFilterPaxMax(""); setFilterPriceMin(""); setFilterPriceMax(""); };

  // ── Filtered orders ───────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return orders
      .filter((o) => o.usage_date.startsWith(prefix))
      .filter((o) => {
        if (!search) return true;
        const q = search.toLowerCase();
        const pkg = packages.find((p) => p.id === o.package_id);
        return (
          o.order_number.toLowerCase().includes(q) ||
          o.group_number?.toLowerCase().includes(q) ||
          o.platform.toLowerCase().includes(q) ||
          o.nationality?.toLowerCase().includes(q) ||
          o.guide_name?.toLowerCase().includes(q) ||
          o.pickup_hotel?.toLowerCase().includes(q) ||
          o.package_details?.toLowerCase().includes(q) ||
          pkg?.code.toLowerCase().includes(q) ||
          pkg?.name.toLowerCase().includes(q)
        );
      })
      .filter(o => filterPlatforms.size === 0 || filterPlatforms.has(o.platform))
      .filter(o => filterNats.size === 0 || filterNats.has(o.nationality ?? ""))
      .filter(o => filterGuide === "all" || o.guide_name === filterGuide)
      .filter(o => filterPkgCodes.size === 0 || filterPkgCodes.has(packages.find(p => p.id === o.package_id)?.code ?? ""))
      .filter(o => !filterPaxMin || o.pax >= parseInt(filterPaxMin))
      .filter(o => !filterPaxMax || o.pax <= parseInt(filterPaxMax))
      .filter(o => !filterPriceMin || o.gross_price >= parseFloat(filterPriceMin))
      .filter(o => !filterPriceMax || o.gross_price <= parseFloat(filterPriceMax))
      .sort((a, b) => {
        const getVal = (o: OTAOrder): number | string => {
          if (sortKey === "commAmt") return o.gross_price * o.commission_pct / 100;
          const v = o[sortKey as keyof OTAOrder];
          return (v ?? "") as number | string;
        };
        const va = getVal(a);
        const vb = getVal(b);
        const cmp = typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [orders, packages, month, year, search, sortKey, sortDir,
      filterPlatforms, filterNats, filterGuide, filterPkgCodes,
      filterPaxMin, filterPaxMax, filterPriceMin, filterPriceMax]);

  const totalPax = filtered.reduce((s, o) => s + o.pax, 0);
  const totalRevenue = filtered.reduce((s, o) => s + o.revenue, 0);
  const monthName = new Date(year, month - 1, 1).toLocaleString("en", { month: "long" });

  const prevMonth = () => { if (month === 1) { setMonth(12); setYear((y) => y - 1); } else setMonth((m) => m - 1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear((y) => y + 1); } else setMonth((m) => m + 1); };

  // ── Form helpers ──────────────────────────────────────────────────────────
  const openAdd = () => {
    const defaultPlatform = EMPTY_FORM.platform;
    const cfg = platformConfigs.find((c) => c.platform === defaultPlatform);
    setForm({ ...EMPTY_FORM, commission_pct: cfg?.commission_pct ?? 0 });
    setEditId(null);
    setCommissionMode("pct");
    setCommissionAmtDirect(0);
    setShowForm(true);
  };
  const openEdit = (o: OTAOrder) => {
    const gross = o.gross_price ?? 0;
    const disc  = o.discount ?? 0;
    const rev   = o.revenue ?? 0;
    // คำนวณ commission_pct ย้อนกลับจาก revenue ที่เก็บไว้ (full precision ไม่ตัดทศนิยม)
    // เพื่อให้คำนวณ Net Revenue ใน modal ได้ตรงกับค่าที่ถูกบันทึกไว้
    const exactPct = gross > 0 && rev > 0
      ? (gross - rev - disc) / gross * 100
      : (o.commission_pct ?? 0);
    setForm({
      booking_date: o.booking_date, usage_date: o.usage_date,
      order_number: o.order_number, group_number: o.group_number,
      pax: o.pax, platform: o.platform,
      package_id: o.package_id, package_details: o.package_details ?? "",
      nationality: o.nationality ?? "", guide_name: o.guide_name ?? "",
      pickup_hotel: o.pickup_hotel ?? "",
      gross_price: gross,
      commission_pct: exactPct,
      discount: disc,
      revenue: rev,
    });
    setCommissionMode("pct");
    setCommissionAmtDirect(+(gross * exactPct / 100).toFixed(2));
    setEditId(o.id); setShowForm(true);
  };
  const computeNet = (g: number, pct: number, disc: number) => +(g - g * pct / 100 - disc).toFixed(2);
  const handleSubmit = async () => {
    if (guardWrite()) return;
    if (!form.usage_date || !form.order_number || !form.package_id) { toast.error("กรุณากรอก Usage Date, Order # และ Package"); return; }
    const pkg = packages.find((p) => p.id === form.package_id);
    const net = computeNet(form.gross_price, form.commission_pct, form.discount);
    const payload = { ...form, package_details: pkg?.name ?? form.package_details, revenue: net, created_by: currentUser?.full_name ?? "" };
    if (editId) { await updateOrder(editId, payload, currentUser?.full_name ?? "ระบบ"); toast.success("แก้ไข Order สำเร็จ"); }
    else { await addOrder(payload); toast.success("เพิ่ม Order สำเร็จ"); }
    setShowForm(false);
  };
  const handleDelete = async (id: string) => { if (guardWrite()) return; if (confirm("ลบ Order นี้?")) { await deleteOrder(id, currentUser?.full_name ?? "ระบบ"); toast.success("ลบ Order แล้ว"); } };

  // ── Export helpers ────────────────────────────────────────────────────────
  const buildRows = (list: typeof orders) =>
    list.map((o) => {
      const pkg = packages.find((p) => p.id === o.package_id);
      const commAmt = +(o.gross_price * o.commission_pct / 100).toFixed(2);
      return [
        o.booking_date, o.usage_date, o.order_number, o.group_number,
        o.pax, o.platform, pkg?.code ?? "", o.package_details ?? "",
        o.nationality ?? "", o.guide_name ?? "", o.pickup_hotel ?? "",
        o.gross_price, o.commission_pct, commAmt, o.discount, o.revenue,
      ];
    });

  // Export เดือนปัจจุบัน (filtered)
  const handleExport = () => {
    const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, ...buildRows(filtered)]);
    ws["!cols"] = [12,12,14,12,8,16,12,30,14,14,16,12,10,14,10,14].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.writeFile(wb, `OTA_Orders_${monthName}_${year}.xlsx`);
    toast.success(`Export ${filtered.length} orders สำเร็จ`);
  };

  // Export ทั้งหมด (ทุกเดือน เรียงตาม usage_date)
  const handleExportAll = () => {
    const allSorted = [...orders].sort((a, b) => a.usage_date.localeCompare(b.usage_date));
    const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, ...buildRows(allSorted)]);
    ws["!cols"] = [12,12,14,12,8,16,12,30,14,14,16,12,10,14,10,14].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "All Orders");
    XLSX.writeFile(wb, `OTA_Orders_ALL_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Export ทั้งหมด ${allSorted.length} orders สำเร็จ`);
  };

  // ── Download Template ─────────────────────────────────────────────────────
  const handleDownloadTemplate = () => {
    const exampleRow = [
      // 0:Booking  1:Usage     2:Order#      3:Group#   4:PAX  5:Platform
      "01/09/2026", "04/09/2026", "TP-123456", "G-001",   2,    "Trip.com",
      // 6:PkgCode  7:PkgDetails                          8:Nationality  9:Guide
      "CMP",       "Buatong Waterfall+Elephant Cafe",    "Chinese",    "John Guide",
      // 10:PickupHotel       11:GrossPrice  12:Comm%  13:CommAmt(auto)  14:Discount  15:NetRevenue(auto)
      "MAYA Hotel Chiang Mai",  2012.50,       20,       "",               0,           "",
    ];
    const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, exampleRow]);
    ws["!cols"] = [12,12,18,12,7,16,12,35,13,14,22,12,10,13,10,16].map((w) => ({ wch: w }));

    // Reference sheet — Platform list + Package codes
    const knownPlatforms = platformConfigs.length > 0
      ? platformConfigs.map((c) => c.platform)
      : [...OTA_PLATFORMS];
    const refRows: (string | number)[][] = [
      ["=== PLATFORM ที่ใช้ได้ ===", ""],
      ["Platform", "หมายเหตุ"],
      ...knownPlatforms.map((p) => [p, ""]),
      ["", ""],
      ["=== PACKAGE CODE ===", ""],
      ["Code", "ชื่อ Package"],
      ...packages.map((p) => [p.code, p.name]),
      ["", ""],
      ["=== FORMAT วันที่ ===", ""],
      ["ใช้ format", "DD/MM/YYYY หรือ YYYY-MM-DD เท่านั้น"],
      ["ตัวอย่าง", "01/09/2026 หรือ 2026-09-01"],
    ];
    const wsRef = XLSX.utils.aoa_to_sheet(refRows);
    wsRef["!cols"] = [{ wch: 20 }, { wch: 50 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.utils.book_append_sheet(wb, wsRef, "Reference");
    XLSX.writeFile(wb, "OTA_Orders_Template.xlsx");
  };

  // ── Import XLSX — Phase 1: Parse only, show preview ─────────────────────
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (guardWrite()) { e.target.value = ""; return; }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target?.result, { type: "binary", cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
        const dataRows = rows.slice(1).filter((r) => (r as unknown[]).some((c) => c !== ""));
        const errors: ImportError[] = [];
        const newRows: Omit<OTAOrder, "id" | "created_at">[] = [];
        const updateRows: { id: string; data: Omit<OTAOrder, "id" | "created_at"> }[] = [];
        const dupRows: Omit<OTAOrder, "id" | "created_at">[] = [];
        const wrongMonthRows: { original: string; rowNum: number; data: Omit<OTAOrder, "id" | "created_at"> }[] = [];
        const unknownPlatformRows: { rawPlatform: string; data: Omit<OTAOrder, "id" | "created_at"> }[] = [];

        // Month lock: import targets the currently-selected month in the UI
        const targetYm = `${year}-${String(month).padStart(2, "0")}`;

        // Existing order numbers for duplicate detection
        const existingOrderNums = new Set(orders.map((o) => o.order_number.trim().toLowerCase()));
        // Track order numbers seen within THIS file (to catch file-internal duplicates)
        const seenInFile = new Set<string>();

        // แปลงค่าจาก Excel → ISO date string "YYYY-MM-DD"
        // cellDates:false → XLSX คืน serial number (ทศนิยม) แทน Date object
        // ใช้ Math.floor() เอาเฉพาะส่วนวัน (integer) ตัดเวลาทิ้ง → ไม่มีปัญหา timezone
        const toDate = (v: unknown): string => {
          if (!v && v !== 0) return "";
          // 1. Fallback: JavaScript Date object (ถ้า XLSX คืน Date object ในบางกรณี)
          if (v instanceof Date) {
            if (isNaN(v.getTime())) return "";
            // ใช้ local date methods — ไม่ใช้ toISOString (timezone +7 ทำให้ shift วันได้)
            const y = v.getFullYear();
            const m = String(v.getMonth() + 1).padStart(2, "0");
            const d = String(v.getDate()).padStart(2, "0");
            return `${y}-${m}-${d}`;
          }
          // 2. Excel serial number (เลขทศนิยม > 40000 → ประมาณปี 2009+)
          // ใช้ Math.round() เพราะ Excel เก็บ "midnight Bangkok" เป็น serial+0.7083
          // (= 17:00 UTC วันก่อน). Math.round() ปัดขึ้นมาให้ตรงกับวันปฏิทินที่ถูกต้อง
          const num = Number(v);
          if (!isNaN(num) && num > 40000 && num < 60000) {
            const daySerial = Math.round(num); // round → วันปฏิทิน ถูกต้องทั้ง midnight UTC และ midnight Bangkok
            const utcMs = (daySerial - 25569) * 86400000;
            const d = new Date(utcMs);
            if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
          }
          // 3. String: try YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY
          const str = String(v).trim();
          // YYYY-MM-DD หรือ YYYY/MM/DD
          if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(str)) {
            const d = new Date(str.replace(/\//g, "-"));
            if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
          }
          // DD/MM/YYYY หรือ D/M/YYYY (ไทย/ยุโรป)
          const dmy = str.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
          if (dmy) {
            const [, dd, mm, yyyy] = dmy;
            const d = new Date(`${yyyy}-${mm.padStart(2,"0")}-${dd.padStart(2,"0")}`);
            if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
          }
          return ""; // invalid
        };

        // Known platforms — trim + lowercase for comparison
        const knownPlatforms = (platformConfigs.length > 0
          ? platformConfigs.map((c) => c.platform)
          : [...OTA_PLATFORMS]);
        const knownPlatformsLower = knownPlatforms.map((p) => p.trim().toLowerCase());

        dataRows.forEach((row, i) => {
          const rowNum = i + 2;
          const [
            bookingDate, usageDate, orderNum, groupNum, pax, platformRaw,
            pkgCode, pkgDetails, nationality, guide, pickupHotel,
            grossRaw, commRaw, , discountRaw, revenueRaw,
          ] = row as unknown[];

          if (!usageDate || !orderNum) {
            errors.push({ row: rowNum, message: "Usage Date และ Order # ห้ามว่าง" });
            return;
          }

          // Platform: trim + case-insensitive match
          const platformTrimmed = String(platformRaw ?? "").trim();
          const platformIdx = knownPlatformsLower.indexOf(platformTrimmed.toLowerCase());
          const isUnknownPlatform = platformIdx === -1;
          const platform = isUnknownPlatform ? platformTrimmed : knownPlatforms[platformIdx]; // canonical or raw

          const orderNumStr = String(orderNum).trim();

          // Validate dates ก่อน — ถ้า invalid → error ทันที
          const parsedUsageDate   = toDate(usageDate);
          const parsedBookingDate = toDate(bookingDate) || parsedUsageDate; // booking_date optional → fallback
          if (!parsedUsageDate) {
            errors.push({ row: rowNum, message: `Usage Date "${String(usageDate)}" ไม่ถูกต้อง — ใช้ format DD/MM/YYYY หรือ YYYY-MM-DD` });
            return;
          }

          const pkg = getPackageByCode(String(pkgCode ?? "").trim());
          // ตรวจ package_id — ถ้าเป็น seed ID เก่า (ขึ้นต้นด้วย "pkg-") หรือไม่ตรงกับ UUID ใน DB → ใช้ null
          const rawPkgId = pkg?.id ?? "";
          const safePackageId = rawPkgId && !rawPkgId.startsWith("pkg-") ? rawPkgId : "";

          // Strip currency symbols / commas before parseFloat
          // รองรับ: 2012.5 (number) / "฿2,012.50" / "$1,006.25" / "20.00%" / "0.20"
          const parseNum = (v: unknown): number => {
            if (typeof v === "number") return isNaN(v) ? 0 : v;
            const str = String(v ?? "").replace(/[฿$€£¥,\s]/g, "").trim();
            return parseFloat(str) || 0;
          };

          const grossPrice = parseNum(grossRaw);
          const commRawNum = parseNum(commRaw);
          const commPct    = commRawNum > 0 && commRawNum <= 1 ? commRawNum * 100 : commRawNum;
          const discount   = parseNum(discountRaw);
          // ใช้ค่า Net Revenue จาก column P ถ้ามี — ถ้าไม่มีค่อยคำนวณจาก formula
          const revFromFile = parseNum(revenueRaw);
          const revenue     = revFromFile > 0
            ? +revFromFile.toFixed(2)
            : +(grossPrice - (grossPrice * commPct / 100) - discount).toFixed(2);
          // คำนวณ commission_pct ย้อนกลับจาก revenue (full precision) เพื่อให้ recalculate ใน modal ได้ตรง
          const exactCommPct = revFromFile > 0 && grossPrice > 0
            ? (grossPrice - revFromFile - discount) / grossPrice * 100
            : commPct;

          const orderData: Omit<OTAOrder, "id" | "created_at"> = {
            booking_date:    parsedBookingDate,
            usage_date:      parsedUsageDate,
            order_number:    orderNumStr,
            group_number:    String(groupNum ?? "").trim(),
            pax:             parseInt(String(pax)) || 1,
            platform:        platform as OTAPlatform,
            package_id:      safePackageId,
            package_details: String(pkgDetails ?? pkg?.name ?? ""),
            nationality:     String(nationality ?? ""),
            guide_name:      String(guide ?? ""),
            pickup_hotel:    String(pickupHotel ?? ""),
            gross_price:     grossPrice,
            commission_pct:  exactCommPct,
            discount:        discount,
            revenue:         revenue,
            created_by:      currentUser?.full_name ?? "Import",
          };

          // Unknown platform → collect separately, user will name/confirm in dialog
          if (isUnknownPlatform) {
            unknownPlatformRows.push({ rawPlatform: platformTrimmed, data: orderData });
            return;
          }

          // Month lock: rows with usage_date outside targetYm → wrongMonthRows (shown with banner)
          if (parsedUsageDate.slice(0, 7) !== targetYm) {
            wrongMonthRows.push({ original: parsedUsageDate, rowNum, data: orderData });
            return; // skip normal routing; user can auto-correct later
          }

          // File-internal duplicate → goes to dupRows (2nd+ occurrence)
          const orderNumLower = orderNumStr.toLowerCase();
          if (seenInFile.has(orderNumLower)) {
            dupRows.push(orderData);
          } else {
            seenInFile.add(orderNumLower);
            // DB duplicate → update if SAME month, or dupRows if DIFFERENT month (avoid overwriting other months)
            if (existingOrderNums.has(orderNumLower)) {
              const existing = orders.find((o) => o.order_number.trim().toLowerCase() === orderNumLower);
              if (existing) {
                const existingYm = existing.usage_date.slice(0, 7); // "YYYY-MM"
                const fileYm     = (orderData.usage_date ?? "").slice(0, 7);
                if (existingYm !== fileYm) {
                  // Cross-month match → insert as new (pre-selected dup), don't overwrite other month
                  dupRows.push(orderData);
                } else {
                  // Same month → intentional update of existing record
                  updateRows.push({ id: existing.id, data: orderData });
                }
              }
            } else {
              newRows.push(orderData);
            }
          }
        });

        setImportPreview({ newRows, updateRows, errorRows: errors, totalRows: dataRows.length, dupRows, wrongMonthRows, unknownPlatformRows, targetYm });
        // Pre-select ALL dup rows by default (OTA data legitimately has same order# across multiple pax/dates)
        setSelectedDupRows(new Set(dupRows.map((_, i) => i)));
        // Initialize platform mappings: each unique unknown platform → { name: rawName, accept: true }
        const uniqueUnknown = [...new Set(unknownPlatformRows.map((r) => r.rawPlatform))];
        const initialMappings: Record<string, { name: string; accept: boolean }> = {};
        uniqueUnknown.forEach((n) => { initialMappings[n] = { name: n, accept: true }; });
        setPlatformMappings(initialMappings);
        setAutoCorrectApplied(false);
        setShowImportPreview(true);
      } catch {
        toast.error("ไม่สามารถอ่านไฟล์ได้ กรุณาตรวจสอบ format");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  // ── Import — Auto-correct wrong-month rows ────────────────────────────────
  const handleAutoCorrect = () => {
    if (!importPreview || importPreview.wrongMonthRows.length === 0) return;
    const { targetYm, wrongMonthRows } = importPreview;
    const [ty, tm] = targetYm.split("-");

    // Rebuild seenInFile from already-routed rows
    const seenOrders = new Set<string>([
      ...importPreview.newRows.map((r) => r.order_number.toLowerCase()),
      ...importPreview.updateRows.map((r) => r.data.order_number.toLowerCase()),
      ...importPreview.dupRows.map((r) => r.order_number.toLowerCase()),
    ]);

    const newNewRows    = [...importPreview.newRows];
    const newUpdateRows = [...importPreview.updateRows];
    const newDupRows    = [...importPreview.dupRows];

    wrongMonthRows.forEach(({ data, rowNum: _rn }) => {
      // Fix usage_date: keep DD + YYYY, replace month with target
      const day = data.usage_date.slice(8, 10); // "YYYY-MM-DD"
      const candidate = `${ty}-${tm}-${day}`;
      // Validate using UTC to avoid timezone-shift false positives.
      // Date.UTC(year, month0, day) overflows gracefully: Feb 31 → March 3.
      // If the resulting UTC month differs from the target month, the day was invalid → clamp.
      const numY = Number(ty);
      const numM = Number(tm); // 1-indexed
      const numD = Number(day);
      const testUtc = new Date(Date.UTC(numY, numM - 1, numD));
      const correctedDate =
        testUtc.getUTCMonth() + 1 !== numM
          ? new Date(Date.UTC(numY, numM, 0)).toISOString().slice(0, 10) // last valid day of target month
          : candidate;
      const corrected = { ...data, usage_date: correctedDate };
      const onLower = corrected.order_number.toLowerCase();

      if (seenOrders.has(onLower)) {
        newDupRows.push(corrected);
      } else {
        seenOrders.add(onLower);
        const existing = orders.find((o) => o.order_number.trim().toLowerCase() === onLower);
        if (existing) {
          const existingYm = existing.usage_date.slice(0, 7);
          if (existingYm !== targetYm) {
            newDupRows.push(corrected);
          } else {
            newUpdateRows.push({ id: existing.id, data: corrected });
          }
        } else {
          newNewRows.push(corrected);
        }
      }
    });

    setImportPreview({ ...importPreview, newRows: newNewRows, updateRows: newUpdateRows, dupRows: newDupRows, wrongMonthRows: [], unknownPlatformRows: importPreview.unknownPlatformRows });
    setSelectedDupRows(new Set(newDupRows.map((_, i) => i)));
    setAutoCorrectApplied(true);
  };

  // ── Import — Resolve unknown-platform rows into newRows/updateRows/dupRows ─
  const handleResolvePlatforms = () => {
    if (!importPreview || importPreview.unknownPlatformRows.length === 0) return;
    const { targetYm, unknownPlatformRows } = importPreview;

    const newNewRows    = [...importPreview.newRows];
    const newUpdateRows = [...importPreview.updateRows];
    const newDupRows    = [...importPreview.dupRows];
    const seenOrders = new Set<string>([
      ...importPreview.newRows.map((r) => r.order_number.toLowerCase()),
      ...importPreview.updateRows.map((r) => r.data.order_number.toLowerCase()),
      ...importPreview.dupRows.map((r) => r.order_number.toLowerCase()),
    ]);
    const remainingUnknown: typeof unknownPlatformRows = [];

    unknownPlatformRows.forEach(({ rawPlatform, data }) => {
      const mapping = platformMappings[rawPlatform];
      if (!mapping?.accept) {
        // User rejected → leave in unknownPlatformRows (will be skipped on confirm)
        remainingUnknown.push({ rawPlatform, data });
        return;
      }
      const confirmedName = mapping.name.trim() || rawPlatform;
      const corrected = { ...data, platform: confirmedName as OTAPlatform };
      const onLower = corrected.order_number.toLowerCase();

      if (seenOrders.has(onLower)) {
        newDupRows.push(corrected);
      } else {
        seenOrders.add(onLower);
        const existing = orders.find((o) => o.order_number.trim().toLowerCase() === onLower);
        if (existing) {
          const existingYm = existing.usage_date.slice(0, 7);
          if (existingYm !== targetYm) {
            newDupRows.push(corrected);
          } else {
            newUpdateRows.push({ id: existing.id, data: corrected });
          }
        } else {
          newNewRows.push(corrected);
        }
      }
    });

    setImportPreview({ ...importPreview, newRows: newNewRows, updateRows: newUpdateRows, dupRows: newDupRows, unknownPlatformRows: remainingUnknown });
    setSelectedDupRows(new Set(newDupRows.map((_, i) => i)));
    setPreviewTab("new");
  };

  // ── Import — Phase 2: Confirm insert new + update existing ───────────────
  const handleImportConfirm = async () => {
    if (!importPreview) return;
    setShowImportPreview(false);
    const { newRows, updateRows, errorRows, dupRows } = importPreview;

    // Combine regular new rows + user-selected dup rows for insertion
    const selectedDups = dupRows.filter((_, i) => selectedDupRows.has(i));
    const allInsertRows = [...newRows, ...selectedDups];

    let inserted = 0;
    let updated = 0;
    let batchErrors = 0;

    setImportBatchError(null);
    if (allInsertRows.length > 0) {
      const result = await importOrders(allInsertRows);
      inserted    = result.inserted;
      batchErrors = result.errors;
      if (result.errorMessage) setImportBatchError(result.errorMessage);
    }

    for (const { id, data } of updateRows) {
      try {
        await updateOrder(id, data, currentUser?.full_name ?? "Import");
        updated++;
      } catch {
        batchErrors++;
      }
    }

    const totalFailed = errorRows.length + batchErrors;
    setImportStats({ inserted, updated, failed: totalFailed });
    setImportErrors(errorRows);
    setImportPreview(null);
    setSelectedDupRows(new Set());
    setShowImportResult(true);
    if (inserted > 0) toast.success(`Import สำเร็จ: เพิ่ม ${inserted} orders`);
    if (updated  > 0) toast.success(`อัพเดต ${updated} orders สำเร็จ`);
    if (totalFailed > 0) toast.error(`${totalFailed} rows มีข้อผิดพลาด`);
  };

  const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const fmtCurrency = (n: number) => n.toLocaleString("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 2 });

  return (
    <div className="p-4 w-full">
      {/* Flash animation keyframe */}
      <style>{`
        @keyframes row-flash {
          0%,100% { background-color: transparent; box-shadow: none; outline: none; }
          20%,55%  {
            background-color: rgb(254 240 138 / 0.85);
            outline: 2px solid rgb(234 179 8);
            outline-offset: -1px;
            box-shadow: 0 0 0 4px rgb(234 179 8 / 0.35);
          }
          80% {
            background-color: rgb(254 240 138 / 0.35);
            outline: 2px solid rgb(234 179 8 / 0.5);
            box-shadow: 0 0 0 2px rgb(234 179 8 / 0.15);
          }
        }
        .row-flash-anim { animation: row-flash 0.7s ease-in-out 5; }
      `}</style>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Order Entry</h1>
          <p className="text-muted-foreground text-sm hidden sm:block">บันทึก OTA orders รายวัน</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Import */}
          <div className="relative">
            <input ref={importRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleImportFile} />
            <button onClick={() => importRef.current?.click()}
              className="flex items-center gap-1.5 border border-border hover:bg-muted px-3 py-2 rounded-lg text-sm font-medium transition-colors">
              <Upload className="w-4 h-4" /><span className="hidden sm:inline">Import</span>
            </button>
          </div>
          {/* Export — dropdown มี 2 ตัวเลือก */}
          <div className="relative group">
            <button className="flex items-center gap-1.5 border border-border hover:bg-muted px-3 py-2 rounded-lg text-sm font-medium transition-colors">
              <Download className="w-4 h-4" /><span className="hidden sm:inline">Export</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>
            <div className="absolute right-0 top-full mt-1 w-52 bg-popover border border-border rounded-lg shadow-lg z-50 hidden group-hover:block">
              <button onClick={handleExport}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted transition-colors rounded-t-lg">
                <div className="font-medium">Export เดือนนี้</div>
                <div className="text-xs text-muted-foreground">{filtered.length} orders · {monthName} {year}</div>
              </button>
              <div className="h-px bg-border mx-2" />
              <button onClick={handleExportAll}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted transition-colors rounded-b-lg">
                <div className="font-medium">Export ทั้งหมด</div>
                <div className="text-xs text-muted-foreground">{orders.length} orders · ทุกเดือน</div>
              </button>
            </div>
          </div>
          {/* Add Order */}
          <button onClick={openAdd}
            className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> Add Order
          </button>
        </div>
      </div>

      {/* ── Controls / Filter Bar ── */}
      <div className="flex flex-col gap-2 mb-4">

        {/* Row 1: Month + Search + Quick Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month dropdown */}
          <div className="relative shrink-0">
            <select
              value={`${year}-${String(month).padStart(2, "0")}`}
              onChange={(e) => {
                const [y, m] = e.target.value.split("-").map(Number);
                setYear(y); setMonth(m);
              }}
              className="appearance-none bg-muted rounded-lg pl-3 pr-8 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer border border-transparent hover:border-purple-400 transition-colors"
            >
              {Array.from({ length: 19 }, (_, i) => {
                const d = new Date(today.getFullYear(), today.getMonth() - 12 + i, 1);
                const y = d.getFullYear();
                const m = d.getMonth() + 1;
                const val = `${y}-${String(m).padStart(2, "0")}`;
                return (
                  <option key={val} value={val}>
                    {d.toLocaleString("en", { month: "long" })} {y}
                  </option>
                );
              })}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="ค้นหา order#, group#, guide, hotel, package..."
              className="w-full pl-9 pr-8 py-1.5 text-sm bg-muted rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-purple-500" />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Platform */}
          <MultiSelectDropdown label="Platform" options={availPlatforms} selected={filterPlatforms} onChange={setFilterPlatforms}
            renderOption={v => <span className={cn("px-2 py-0.5 rounded-full text-xs font-medium", PLATFORM_COLORS[v as OTAPlatform] ?? "bg-gray-100 text-gray-700")}>{v}</span>} />

          {/* Nationality */}
          <MultiSelectDropdown label="Nationality" options={availNats} selected={filterNats} onChange={setFilterNats} />

          {/* Guide */}
          <select value={filterGuide} onChange={e => setFilterGuide(e.target.value)}
            className={cn("px-3 py-1.5 rounded-lg text-sm border transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500",
              filterGuide !== "all" ? "bg-purple-50 border-purple-300 text-purple-700 dark:bg-purple-900/30 dark:border-purple-600 dark:text-purple-300"
                                    : "bg-muted border-border")}>
            <option value="all">Guide: ทั้งหมด</option>
            {availGuides.map(g => <option key={g} value={g}>{g}</option>)}
          </select>

          {/* Advanced toggle */}
          <button onClick={() => setShowAdvFilters(v => !v)}
            className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-colors",
              showAdvFilters || activeFilterCount > 0
                ? "bg-purple-50 border-purple-300 text-purple-700 dark:bg-purple-900/30 dark:border-purple-600 dark:text-purple-300"
                : "bg-muted border-border text-foreground hover:bg-muted/80")}>
            <SlidersHorizontal className="w-3.5 h-3.5" />
            เพิ่มเติม
            {activeFilterCount > 0 && <span className="bg-purple-600 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold leading-none">{activeFilterCount}</span>}
          </button>
        </div>

        {/* Row 2: Advanced Filters */}
        {showAdvFilters && (
          <div className="bg-muted/50 border border-border rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Package Code */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5 font-medium">Package Code</p>
              <MultiSelectDropdown label="เลือก Code" options={availPkgCodes} selected={filterPkgCodes} onChange={setFilterPkgCodes}
                renderOption={v => <span className="font-mono text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded">{v}</span>} />
            </div>
            {/* Pax range */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5 font-medium">จำนวน Pax</p>
              <div className="flex items-center gap-1.5">
                <input type="number" min={1} placeholder="min" value={filterPaxMin} onChange={e => setFilterPaxMin(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
                <span className="text-muted-foreground text-xs">–</span>
                <input type="number" min={1} placeholder="max" value={filterPaxMax} onChange={e => setFilterPaxMax(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>
            </div>
            {/* Price range */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5 font-medium">Gross Price (฿)</p>
              <div className="flex items-center gap-1.5">
                <input type="number" min={0} placeholder="min" value={filterPriceMin} onChange={e => setFilterPriceMin(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
                <span className="text-muted-foreground text-xs">–</span>
                <input type="number" min={0} placeholder="max" value={filterPriceMax} onChange={e => setFilterPriceMax(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" />
              </div>
            </div>
            {/* Clear */}
            <div className="flex items-end">
              <button onClick={clearAllFilters} className="text-xs text-red-500 hover:text-red-700 transition-colors underline underline-offset-2">
                ล้าง Filter ทั้งหมด
              </button>
            </div>
          </div>
        )}

        {/* Row 3: Active chips + Summary */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[...filterPlatforms].map(p => (
            <span key={p} className="flex items-center gap-1 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs px-2 py-0.5 rounded-full">
              {p}<button onClick={() => { const s = new Set(filterPlatforms); s.delete(p); setFilterPlatforms(s); }}><X className="w-3 h-3" /></button>
            </span>
          ))}
          {[...filterNats].map(n => (
            <span key={n} className="flex items-center gap-1 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full">
              {n}<button onClick={() => { const s = new Set(filterNats); s.delete(n); setFilterNats(s); }}><X className="w-3 h-3" /></button>
            </span>
          ))}
          {filterGuide !== "all" && (
            <span className="flex items-center gap-1 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 text-xs px-2 py-0.5 rounded-full">
              {filterGuide}<button onClick={() => setFilterGuide("all")}><X className="w-3 h-3" /></button>
            </span>
          )}
          {[...filterPkgCodes].map(c => (
            <span key={c} className="flex items-center gap-1 bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 text-xs px-2 py-0.5 rounded-full font-mono">
              {c}<button onClick={() => { const s = new Set(filterPkgCodes); s.delete(c); setFilterPkgCodes(s); }}><X className="w-3 h-3" /></button>
            </span>
          ))}
          {(filterPaxMin || filterPaxMax) && (
            <span className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs px-2 py-0.5 rounded-full">
              Pax {filterPaxMin || "1"}–{filterPaxMax || "∞"}
              <button onClick={() => { setFilterPaxMin(""); setFilterPaxMax(""); }}><X className="w-3 h-3" /></button>
            </span>
          )}
          {(filterPriceMin || filterPriceMax) && (
            <span className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs px-2 py-0.5 rounded-full">
              ฿{filterPriceMin || "0"}–{filterPriceMax || "∞"}
              <button onClick={() => { setFilterPriceMin(""); setFilterPriceMax(""); }}><X className="w-3 h-3" /></button>
            </span>
          )}
          {activeFilterCount > 0 && (
            <button onClick={clearAllFilters} className="text-xs text-muted-foreground hover:text-red-500 transition-colors">ล้างทั้งหมด</button>
          )}
          <span className="ml-auto text-sm text-muted-foreground flex gap-3">
            <span><span className="font-semibold text-foreground">{filtered.length}</span> orders</span>
            <span><span className="font-semibold text-foreground">{totalPax}</span> pax</span>
            <span className="font-semibold text-purple-600">{fmtCurrency(totalRevenue)}</span>
          </span>
        </div>
      </div>

      {/* Template hint + Format button */}
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <button onClick={handleDownloadTemplate} className="text-purple-600 hover:underline flex items-center gap-1">
          <Download className="w-3 h-3" /> ดาวน์โหลด Import Template
        </button>
        <span>· รองรับ .xlsx / .xls / .csv</span>
        <span className="ml-auto">
          <button
            onClick={() => { if (guardWrite()) return; setShowFormatL1(true); setFormatL1Checked(false); setFormatScope("all"); }}
            className="text-red-400 hover:text-red-600 text-[11px] transition-colors"
          >
            Format ข้อมูล
          </button>
          <span className="text-border mx-1">·</span>
          <button
            onClick={() => { if (guardWrite()) return; setShowDedupDialog(true); }}
            className="text-amber-500 hover:text-amber-700 text-[11px] transition-colors"
          >
            ลบซ้ำ
          </button>
        </span>
      </div>

      {/* ── Mobile Card List (compact 2-line, tap to open Bottom Sheet) ─────── */}
      <div className="md:hidden space-y-2 mb-4">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">ยังไม่มี Order ในเดือนนี้</div>
        ) : (
          filtered.map((o) => {
            const pkg = packages.find((p) => p.id === o.package_id);
            return (
              <button
                key={o.id}
                data-order-id={o.id}
                onClick={() => setSheetOrder(o)}
                className={cn(
                  "w-full text-left bg-card border border-border rounded-xl px-4 py-3 shadow-sm active:scale-[0.98] transition-transform",
                  highlightedOrderId === o.id && "row-flash-anim ring-2 ring-yellow-400 ring-offset-1"
                )}
              >
                {/* Line 1: date · platform · pax */}
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold">{fmtDate(o.usage_date)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PLATFORM_COLORS[o.platform] ?? "bg-purple-100 text-purple-800"}`}>{o.platform}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{o.pax} pax</span>
                </div>
                {/* Line 2: order # · net revenue */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                    {o.order_number}
                    {pkg?.code ? <span className="ml-2 font-mono bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-1 py-0.5 rounded text-[10px]">{pkg.code}</span> : null}
                  </span>
                  <span className="text-sm font-bold text-purple-600 dark:text-purple-400 shrink-0">{fmtCurrency(o.revenue)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* ── Bottom Sheet (order detail) ───────────────────────────────────────── */}
      {sheetOrder && (() => {
        const o = sheetOrder;
        const pkg = packages.find((p) => p.id === o.package_id);
        const commAmt = +(o.gross_price * o.commission_pct / 100).toFixed(2);
        return (
          <div className="md:hidden fixed inset-0 z-[60] flex flex-col justify-end">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50" onClick={() => setSheetOrder(null)} />
            {/* Sheet */}
            <div className="relative bg-card rounded-t-2xl shadow-2xl max-h-[85vh] flex flex-col">
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
              </div>
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-border">
                <div>
                  <p className="font-bold text-base">{fmtDate(o.usage_date)}</p>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PLATFORM_COLORS[o.platform] ?? "bg-purple-100 text-purple-800"}`}>{o.platform}</span>
                </div>
                <button onClick={() => setSheetOrder(null)} className="p-2 hover:bg-muted rounded-lg transition-colors"><X className="w-4 h-4" /></button>
              </div>
              {/* Body — scrollable */}
              <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
                {/* Order info */}
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-xs text-muted-foreground">Booking Date</p><p className="text-sm font-medium">{fmtDate(o.booking_date)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Usage Date</p><p className="text-sm font-medium">{fmtDate(o.usage_date)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Order #</p><p className="text-sm font-medium break-all">{o.order_number}</p></div>
                  {o.group_number && <div><p className="text-xs text-muted-foreground">Group #</p><p className="text-sm font-medium">{o.group_number}</p></div>}
                </div>
                {/* Package */}
                <div className="bg-muted/40 rounded-lg px-3 py-2">
                  <p className="text-xs text-muted-foreground mb-1">Package</p>
                  <div className="flex items-start gap-2">
                    {pkg?.code && <span className="font-mono text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded shrink-0">{pkg.code}</span>}
                    <p className="text-sm">{o.package_details}</p>
                  </div>
                </div>
                {/* People */}
                <div className="grid grid-cols-3 gap-3">
                  <div><p className="text-xs text-muted-foreground">Pax</p><p className="text-sm font-semibold">{o.pax}</p></div>
                  {o.nationality && <div><p className="text-xs text-muted-foreground">Nationality</p><p className="text-sm">{o.nationality}</p></div>}
                  {o.guide_name && <div><p className="text-xs text-muted-foreground">Guide</p><p className="text-sm">{o.guide_name}</p></div>}
                </div>
                {o.pickup_hotel && <div><p className="text-xs text-muted-foreground">Pickup Hotel</p><p className="text-sm">{o.pickup_hotel}</p></div>}
                {/* Financials */}
                <div className="bg-muted/40 rounded-lg px-3 py-3 grid grid-cols-2 gap-3">
                  <div><p className="text-xs text-muted-foreground">Gross Price</p><p className="text-sm font-medium">{o.gross_price > 0 ? fmtCurrency(o.gross_price) : "-"}</p></div>
                  <div><p className="text-xs text-muted-foreground">Commission {o.commission_pct > 0 ? `(${+((+o.commission_pct).toFixed(1))}%)` : ""}</p><p className="text-sm text-muted-foreground">{commAmt > 0 ? fmtCurrency(commAmt) : "-"}</p></div>
                  {o.discount > 0 && <div><p className="text-xs text-muted-foreground">Discount</p><p className="text-sm text-muted-foreground">{fmtCurrency(o.discount)}</p></div>}
                  <div className="col-span-2 border-t border-border pt-2 mt-1">
                    <p className="text-xs text-muted-foreground">Net Revenue</p>
                    <p className="text-lg font-bold text-purple-600 dark:text-purple-400">{fmtCurrency(o.revenue)}</p>
                  </div>
                </div>
              </div>
              {/* Footer actions — ซ่อนสำหรับ OTA Viewer */}
              <div className="flex gap-3 px-5 pt-4 pb-6 border-t border-border">
                <button
                  onClick={() => { setSheetOrder(null); handleDelete(o.id); }}
                  className="flex-1 flex items-center justify-center gap-2 border border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 py-2.5 rounded-xl text-sm font-medium transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> ลบ
                </button>
                <button
                  onClick={() => { setSheetOrder(null); openEdit(o); }}
                  className="flex-1 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors"
                >
                  <Pencil className="w-4 h-4" /> แก้ไข
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Desktop Table ─────────────────────────────────────────────────────── */}
      <div className="hidden md:block rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto overflow-y-auto" style={{ maxHeight: "calc(100vh - 220px)" }}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-card text-muted-foreground border-b border-border">
                {SORT_COLS.map((col) => (
                  <th
                    key={col.label || "actions"}
                    onClick={() => col.key && handleSort(col.key)}
                    className={cn(
                      "px-3 py-2.5 font-medium whitespace-nowrap",
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                      col.key && "cursor-pointer select-none hover:text-foreground transition-colors"
                    )}
                  >
                    {col.key ? (
                      <span className="inline-flex items-center gap-0.5">
                        {col.label}
                        <span className="text-[10px] leading-none opacity-60">
                          {sortKey === col.key ? (sortDir === "asc" ? " ▲" : " ▼") : " ⇅"}
                        </span>
                      </span>
                    ) : col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={17} className="text-center py-12 text-muted-foreground">ยังไม่มี Order ในเดือนนี้</td></tr>
              ) : (
                filtered.map((o) => {
                  const pkg = packages.find((p) => p.id === o.package_id);
                  const commAmt = +(o.gross_price * o.commission_pct / 100).toFixed(2);
                  return (
                    <tr
                      key={o.id}
                      data-order-id={o.id}
                      className={cn(
                        "border-t border-border hover:bg-muted/30 transition-colors",
                        highlightedOrderId === o.id && "row-flash-anim"
                      )}
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap text-sm">{fmtDate(o.booking_date)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-sm">{fmtDate(o.usage_date)}</td>
                      <td className="px-3 py-2.5 text-sm">{o.order_number}</td>
                      <td className="px-3 py-2.5 text-sm">{o.group_number}</td>
                      <td className="px-3 py-2.5 text-center font-semibold">{o.pax}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PLATFORM_COLORS[o.platform] ?? "bg-purple-100 text-purple-800"}`}>{o.platform}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-mono text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded">{pkg?.code ?? "-"}</span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground max-w-[160px] truncate">{o.package_details}</td>
                      <td className="px-3 py-2.5 text-sm">{o.nationality}</td>
                      <td className="px-3 py-2.5 text-sm whitespace-nowrap">{o.guide_name}</td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground max-w-[140px] truncate">{o.pickup_hotel ?? "-"}</td>
                      <td className="px-3 py-2.5 text-right text-sm">{o.gross_price > 0 ? fmtCurrency(o.gross_price) : "-"}</td>
                      <td className="px-3 py-2.5 text-center text-sm text-muted-foreground">{o.commission_pct > 0 ? `${+((+o.commission_pct).toFixed(1))}%` : "-"}</td>
                      <td className="px-3 py-2.5 text-right text-sm text-muted-foreground">{commAmt > 0 ? fmtCurrency(commAmt) : "-"}</td>
                      <td className="px-3 py-2.5 text-right text-sm text-muted-foreground">{o.discount > 0 ? fmtCurrency(o.discount) : "-"}</td>
                      <td className="px-3 py-2.5 font-semibold text-right text-purple-600 dark:text-purple-400">{fmtCurrency(o.revenue)}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(o)} className="p-1.5 hover:bg-muted rounded transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDelete(o.id)} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* end desktop table */}

      {/* ── Add/Edit Modal ───────────────────────────────────────────────────── */}
      {showForm && (() => {
        const commissionAmt = +(form.gross_price * form.commission_pct / 100).toFixed(2);
        const netRevenue    = +(form.gross_price - commissionAmt - form.discount).toFixed(2);
        const selectedPkg   = packages.find((p) => p.id === form.package_id);
        const inputCls = "w-full px-3 py-2 text-sm bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500";
        const labelCls = "block text-xs font-medium text-foreground/70 mb-1";
        return (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-xl shadow-2xl max-h-[95vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card z-10">
                <div>
                  <h2 className="font-bold text-lg">{editId ? "Edit Order" : "Add New Order"}</h2>
                  <p className="text-xs text-muted-foreground">Fill in the details to {editId ? "update" : "create"} a new order.</p>
                </div>
                <button onClick={() => setShowForm(false)} className="p-2 hover:bg-muted rounded-lg transition-colors"><X className="w-4 h-4" /></button>
              </div>

              <div className="px-6 py-5 space-y-4">
                {/* Row 1: Booking Date | Usage Date */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Booking Date</label>
                    <input type="date" value={form.booking_date} onChange={(e) => setForm((f) => ({ ...f, booking_date: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Usage Date</label>
                    <input type="date" value={form.usage_date} onChange={(e) => setForm((f) => ({ ...f, usage_date: e.target.value }))} className={inputCls} />
                  </div>
                </div>

                {/* Row 2: Order # | Group # */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Order Number <span className="text-red-500">*</span></label>
                    <input value={form.order_number} onChange={(e) => setForm((f) => ({ ...f, order_number: e.target.value }))} placeholder="ORD-001" className={inputCls} />
                  </div>
                  <div className="relative">
                    <label className={labelCls}>Group Number</label>
                    <input
                      value={form.group_number}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, group_number: e.target.value }));
                        setShowGroupSuggest(true);
                      }}
                      onFocus={() => setShowGroupSuggest(true)}
                      onBlur={() => setTimeout(() => setShowGroupSuggest(false), 150)}
                      placeholder="Optional"
                      className={inputCls}
                      autoComplete="off"
                    />
                    {showGroupSuggest && (() => {
                      const q = form.group_number.toLowerCase();
                      const matches = futureGroupNums.filter(g => g.toLowerCase().includes(q) && g !== form.group_number);
                      return matches.length > 0 ? (
                        <ul className="absolute z-50 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto text-sm">
                          {matches.map(g => (
                            <li key={g}
                              onMouseDown={() => { setForm((f) => ({ ...f, group_number: g })); setShowGroupSuggest(false); }}
                              className="px-3 py-2 cursor-pointer hover:bg-muted flex items-center gap-2">
                              <span className="text-purple-600 font-mono text-xs">#{g}</span>
                              <span className="text-xs text-muted-foreground">
                                {orders.filter(o => o.group_number === g).length} orders
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : null;
                    })()}
                  </div>
                </div>

                {/* Row 3: Package Code (searchable) | Platform (searchable) */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Package Code <span className="text-red-500">*</span></label>
                    <SearchCombobox
                      value={form.package_id}
                      onChange={(v) => {
                        const pkg = packages.find((p) => p.id === v);
                        const unitPrice = pkg?.platform_prices.find((pp) => pp.platform === form.platform)?.price ?? 0;
                        setForm((f) => ({ ...f, package_id: v, gross_price: unitPrice > 0 ? +(unitPrice * f.pax).toFixed(2) : f.gross_price }));
                      }}
                      options={packages.map((p) => ({ value: p.id, label: p.code, sublabel: p.name }))}
                      placeholder="Select package"
                      searchPlaceholder="Search packages..."
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Platform <span className="text-red-500">*</span></label>
                    <SearchCombobox
                      value={form.platform}
                      onChange={(v) => {
                        const unitPrice = selectedPkg?.platform_prices.find((pp) => pp.platform === v)?.price ?? 0;
                        const cfg = platformConfigs.find((c) => c.platform === v);
                        setForm((f) => ({
                          ...f,
                          platform: v as OTAPlatform,
                          gross_price: unitPrice > 0 ? +(unitPrice * f.pax).toFixed(2) : f.gross_price,
                          commission_pct: cfg !== undefined ? cfg.commission_pct : f.commission_pct,
                        }));
                      }}
                      options={(() => {
                        const pkgPlatforms = selectedPkg?.platform_prices.map((pp) => pp.platform) ?? [];
                        const base = pkgPlatforms.length > 0
                          ? platformConfigs.filter((c) => pkgPlatforms.includes(c.platform))
                          : platformConfigs;
                        return base.map((c) => ({ value: c.platform, label: c.platform, group: "Platforms" }));
                      })()}
                      placeholder={selectedPkg ? "Select platform" : "เลือก Package ก่อน"}
                      searchPlaceholder="Search platform..."
                    />
                  </div>
                </div>

                {/* Row 4: Number of People | Package Details (auto) */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Number of People <span className="text-red-500">*</span></label>
                    <input type="number" min={1} value={form.pax}
                      onChange={(e) => {
                        const newPax = parseInt(e.target.value) || 1;
                        const unitPrice = selectedPkg?.platform_prices.find((pp) => pp.platform === form.platform)?.price ?? 0;
                        setForm((f) => ({
                          ...f,
                          pax: newPax,
                          ...(unitPrice > 0 ? { gross_price: +(unitPrice * newPax).toFixed(2) } : {}),
                        }));
                      }}
                      className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Package Details</label>
                    <input readOnly value={selectedPkg?.name ?? ""} placeholder="Auto-populated when package selected"
                      className={`${inputCls} bg-muted/50 cursor-default text-muted-foreground`} />
                  </div>
                </div>

                {/* Row 5: Nationality (searchable) | Guide (select) */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Nationality</label>
                    <SearchCombobox
                      value={form.nationality}
                      onChange={(v) => setForm((f) => ({ ...f, nationality: v }))}
                      options={[
                        ...TOP_NATIONALITIES.map((n) => ({ value: n, label: n, group: "Top Nationalities" })),
                        ...MORE_NATIONALITIES.map((n) => ({ value: n, label: n, group: "More" })),
                      ]}
                      placeholder="Select nationality"
                      searchPlaceholder="Search or type nationality..."
                      allowFreeText
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Guide <span className="text-red-500">*</span></label>
                    <select value={form.guide_name} onChange={(e) => setForm((f) => ({ ...f, guide_name: e.target.value }))}
                      className={inputCls}>
                      <option value=""></option>
                      {GUIDE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>

                {/* Row 6: Pickup Hotel (full width) */}
                <div>
                  <label className={labelCls}>Pickup Hotel</label>
                  <PickupHotelCombobox
                    value={form.pickup_hotel}
                    onChange={(v) => setForm((f) => ({ ...f, pickup_hotel: v }))}
                    disabledAdd={isReadOnly}
                    createdBy={currentUser?.full_name || currentUser?.username}
                  />
                </div>

                {/* Row 7: Gross Price | Commission (with % / ฿ toggle) */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-foreground/70">Gross Price <span className="text-red-500">*</span></label>
                      {(() => {
                        const unitPrice = selectedPkg?.platform_prices.find((pp) => pp.platform === form.platform)?.price ?? 0;
                        return unitPrice > 0 ? (
                          <span className="text-[10px] text-muted-foreground">
                            ฿{unitPrice.toLocaleString()} × {form.pax} คน
                          </span>
                        ) : null;
                      })()}
                    </div>
                    <input type="number" min={0} step="0.01"
                      value={form.gross_price === 0 ? "" : form.gross_price}
                      placeholder="0.00"
                      onChange={(e) => {
                        const g = parseFloat(e.target.value) || 0;
                        // ถ้าอยู่ใน ฿ mode ให้ sync pct จาก amt เดิม
                        if (commissionMode === "amt") {
                          const pct = g > 0 ? +(commissionAmtDirect / g * 100).toFixed(4) : 0;
                          setForm((f) => ({ ...f, gross_price: g, commission_pct: pct }));
                        } else {
                          setForm((f) => ({ ...f, gross_price: g }));
                        }
                      }}
                      className={inputCls} />
                  </div>
                  <div>
                    {/* Label + toggle pill */}
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-foreground/70">
                        {commissionMode === "pct" ? "Commission %" : "Commission (฿)"}
                        <span className="text-red-500"> *</span>
                      </label>
                      <div className="flex rounded border border-border overflow-hidden text-[10px] font-semibold">
                        <button type="button"
                          onClick={() => setCommissionMode("pct")}
                          className={`px-2 py-0.5 transition-colors ${commissionMode === "pct" ? "bg-purple-600 text-white" : "text-muted-foreground hover:bg-muted"}`}>
                          %
                        </button>
                        <button type="button"
                          onClick={() => {
                            // convert current pct → amt when switching to ฿ mode
                            setCommissionAmtDirect(+(form.gross_price * form.commission_pct / 100).toFixed(2));
                            setCommissionMode("amt");
                          }}
                          className={`px-2 py-0.5 transition-colors ${commissionMode === "amt" ? "bg-purple-600 text-white" : "text-muted-foreground hover:bg-muted"}`}>
                          ฿
                        </button>
                      </div>
                    </div>
                    {commissionMode === "pct" ? (
                      <input type="number" min={0} max={100} step="0.1"
                        value={form.commission_pct === 0 ? "" : +form.commission_pct.toFixed(2)}
                        onChange={(e) => setForm((f) => ({ ...f, commission_pct: parseFloat(e.target.value) || 0 }))}
                        placeholder="e.g. 15" className={inputCls} />
                    ) : (
                      <input type="number" min={0} step="0.01"
                        value={commissionAmtDirect === 0 ? "" : commissionAmtDirect}
                        onChange={(e) => {
                          const amt = parseFloat(e.target.value) || 0;
                          setCommissionAmtDirect(amt);
                          const pct = form.gross_price > 0 ? +(amt / form.gross_price * 100).toFixed(4) : 0;
                          setForm((f) => ({ ...f, commission_pct: pct }));
                        }}
                        placeholder="e.g. 500" className={inputCls} />
                    )}
                  </div>
                </div>

                {/* Row 8: Commission (readonly opposite value) | Discount */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    {commissionMode === "pct" ? (
                      <>
                        <label className={labelCls}>Commission Amount (คำนวณ)</label>
                        <input readOnly value={commissionAmt.toFixed(2)}
                          className={`${inputCls} bg-muted/50 cursor-default text-muted-foreground`} />
                      </>
                    ) : (
                      <>
                        <label className={labelCls}>Commission % (คำนวณ)</label>
                        <input readOnly value={`${form.commission_pct.toFixed(2)} %`}
                          className={`${inputCls} bg-muted/50 cursor-default text-muted-foreground`} />
                      </>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Discount</label>
                    <input type="number" min={0} step="0.01"
                      value={form.discount === 0 ? "" : form.discount}
                      placeholder="0"
                      onChange={(e) => setForm((f) => ({ ...f, discount: parseFloat(e.target.value) || 0 }))}
                      className={inputCls} />
                  </div>
                </div>

                {/* Row 9: Net Revenue (full width, purple) */}
                <div>
                  <label className={labelCls}>Net Revenue</label>
                  <div className={`${inputCls} bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 font-bold text-purple-600 dark:text-purple-400`}>
                    {netRevenue.toLocaleString("th-TH", { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex gap-3 px-6 py-4 border-t border-border sticky bottom-0 bg-card">
                <button onClick={() => setShowForm(false)} className="flex-1 px-4 py-2.5 text-sm font-medium bg-muted hover:bg-muted/80 rounded-xl transition-colors">Cancel</button>
                <button onClick={handleSubmit} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-colors">
                  <Check className="w-4 h-4" /> {editId ? "Save Changes" : "Create Order"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Import Result Modal ──────────────────────────────────────────────── */}
      {/* ── Import Preview Modal (before confirm) ───────────────────────────── */}
      {showImportPreview && importPreview && (() => {
        const closePreview = () => { setShowImportPreview(false); setImportPreview(null); setPreviewTab("new"); setSelectedDupRows(new Set()); setAutoCorrectApplied(false); setPlatformMappings({}); };
        const fmtDate = (d: string) => {
          try { return new Date(d + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" }); } catch { return d; }
        };
        const pkgLabel = (row: Omit<OTAOrder, "id" | "created_at">) => {
          const pkg = packages.find((p) => p.id === row.package_id);
          return pkg?.code ?? row.package_details?.slice(0, 6) ?? "–";
        };
        const platColor = (p: string): string => (PLATFORM_COLORS[p as OTAPlatform] ?? "bg-gray-100 text-gray-700");
        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl flex flex-col" style={{ maxHeight: "85vh" }}>

              {/* Header */}
              <div className="flex items-start justify-between p-5 pb-3 border-b border-border shrink-0">
                <div>
                  <h2 className="font-semibold text-base">ตรวจสอบก่อน Import</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">ตรวจสอบรายละเอียดก่อนยืนยัน</p>
                </div>
                <button onClick={closePreview} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground"><X className="w-4 h-4" /></button>
              </div>

              {/* Stats */}
              {(() => {
                const extraCols = (importPreview.dupRows.length > 0 ? 1 : 0) + (importPreview.unknownPlatformRows.length > 0 ? 1 : 0);
                const colClass = extraCols === 2 ? "grid-cols-5" : extraCols === 1 ? "grid-cols-4" : "grid-cols-3";
                return (
                  <div className={`grid gap-2.5 px-5 pt-4 pb-3 shrink-0 ${colClass}`}>
                    <div className="bg-muted rounded-xl p-3 text-center">
                      <div className="text-xl font-semibold">{importPreview.totalRows}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">ทั้งหมด</div>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-3 text-center">
                      <div className="text-xl font-semibold text-green-700 dark:text-green-400">{importPreview.newRows.length}</div>
                      <div className="text-[11px] text-green-700/70 dark:text-green-400/70 mt-0.5">ใหม่</div>
                    </div>
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 text-center">
                      <div className="text-xl font-semibold text-blue-700 dark:text-blue-400">{importPreview.updateRows.length}</div>
                      <div className="text-[11px] text-blue-700/70 dark:text-blue-400/70 mt-0.5">อัพเดต</div>
                    </div>
                    {importPreview.dupRows.length > 0 && (
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 text-center">
                        <div className="text-xl font-semibold text-amber-700 dark:text-amber-400">{importPreview.dupRows.length}</div>
                        <div className="text-[11px] text-amber-700/70 dark:text-amber-400/70 mt-0.5">ซ้ำในไฟล์</div>
                      </div>
                    )}
                    {importPreview.unknownPlatformRows.length > 0 && (
                      <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-3 text-center">
                        <div className="text-xl font-semibold text-purple-700 dark:text-purple-400">{importPreview.unknownPlatformRows.length}</div>
                        <div className="text-[11px] text-purple-700/70 dark:text-purple-400/70 mt-0.5">Platform ใหม่</div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Wrong-month banner */}
              {importPreview.wrongMonthRows.length > 0 && !autoCorrectApplied && (() => {
                // Summarise which months were found + row numbers
                const monthInfo: Record<string, { count: number; rows: number[] }> = {};
                importPreview.wrongMonthRows.forEach(({ data, rowNum }) => {
                  const ym = data.usage_date.slice(0, 7);
                  if (!monthInfo[ym]) monthInfo[ym] = { count: 0, rows: [] };
                  monthInfo[ym].count++;
                  monthInfo[ym].rows.push(rowNum);
                });
                const monthList = Object.entries(monthInfo)
                  .map(([ym, info]) => {
                    const [y, m] = ym.split("-");
                    const label = new Date(`${y}-${m}-01`).toLocaleDateString("th-TH", { month: "short", year: "2-digit" });
                    return `${label} ×${info.count}`;
                  }).join(", ");
                // Row numbers (max 10 shown, rest collapsed)
                const allRowNums = importPreview.wrongMonthRows.map((r) => r.rowNum).sort((a, b) => a - b);
                const rowDisplay = allRowNums.length <= 10
                  ? allRowNums.join(", ")
                  : `${allRowNums.slice(0, 10).join(", ")} … (+${allRowNums.length - 10})`;
                return (
                  <div className="mx-5 mb-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl px-3 py-2.5 shrink-0">
                    <div className="text-xs font-semibold text-orange-700 dark:text-orange-400 mb-1">
                      ⚠ พบข้อมูล {importPreview.wrongMonthRows.length} แถว ที่ไม่ใช่เดือน {importPreview.targetYm}
                    </div>
                    <div className="text-[11px] text-orange-600 dark:text-orange-400/80">พบ: {monthList}</div>
                    <div className="text-[11px] text-orange-500 dark:text-orange-400/70 mb-2 font-mono">แถวที่: {rowDisplay}</div>
                    <button
                      onClick={handleAutoCorrect}
                      className="w-full py-1.5 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors">
                      แก้ไขเดือนอัตโนมัติ → {importPreview.targetYm} ({importPreview.wrongMonthRows.length} แถว)
                    </button>
                  </div>
                );
              })()}
              {autoCorrectApplied && (
                <div className="mx-5 mb-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-3 py-2 shrink-0">
                  <div className="text-xs font-semibold text-green-700 dark:text-green-400">
                    ✓ แก้ไขวันที่อัตโนมัติแล้ว — เปลี่ยนเดือนเป็น {importPreview?.targetYm} ทั้งหมด
                  </div>
                </div>
              )}

              {/* Unknown platform banner */}
              {importPreview.unknownPlatformRows.length > 0 && (() => {
                const uniquePlatforms = [...new Set(importPreview.unknownPlatformRows.map((r) => r.rawPlatform))];
                return (
                  <div className="mx-5 mb-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl px-3 py-2.5 shrink-0 space-y-2">
                    <div className="text-xs font-semibold text-purple-700 dark:text-purple-400">
                      ✦ พบ Platform ที่ไม่อยู่ใน List ({importPreview.unknownPlatformRows.length} แถว) — กำหนดชื่อแล้วกดเพิ่ม
                    </div>
                    {uniquePlatforms.map((rawName) => {
                      const mapping = platformMappings[rawName] ?? { name: rawName, accept: true };
                      const rowCount = importPreview.unknownPlatformRows.filter((r) => r.rawPlatform === rawName).length;
                      return (
                        <div key={rawName} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={mapping.accept}
                            onChange={(e) => setPlatformMappings((prev) => ({ ...prev, [rawName]: { ...mapping, accept: e.target.checked } }))}
                            className="accent-purple-600 w-3.5 h-3.5 shrink-0"
                          />
                          <span className="text-[11px] text-purple-600 dark:text-purple-400 shrink-0">"{rawName}" ×{rowCount} →</span>
                          <input
                            value={mapping.name}
                            onChange={(e) => setPlatformMappings((prev) => ({ ...prev, [rawName]: { ...mapping, name: e.target.value } }))}
                            disabled={!mapping.accept}
                            className="flex-1 min-w-0 text-xs border border-purple-300 dark:border-purple-700 rounded-lg px-2 py-1 bg-background focus:outline-none focus:ring-1 focus:ring-purple-500 disabled:opacity-40"
                            placeholder="ชื่อ Platform ใหม่"
                          />
                        </div>
                      );
                    })}
                    <button
                      onClick={handleResolvePlatforms}
                      className="w-full py-1.5 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors">
                      ✓ เพิ่มเป็น Platform ใหม่ ({importPreview.unknownPlatformRows.filter((r) => platformMappings[r.rawPlatform]?.accept !== false).length} แถว)
                    </button>
                  </div>
                );
              })()}

              {/* Error banner */}
              {importPreview.errorRows.length > 0 && (
                <div className="mx-5 mb-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2 shrink-0">
                  <div className="text-xs font-semibold text-red-600 mb-1">⚠ {importPreview.errorRows.length} แถวผิดพลาด (จะถูกข้าม)</div>
                  {importPreview.errorRows.slice(0, 3).map((e, i) => (
                    <div key={i} className="text-[11px] text-red-500">Row {e.row}: {e.message}</div>
                  ))}
                  {importPreview.errorRows.length > 3 && <div className="text-[11px] text-red-400">และอีก {importPreview.errorRows.length - 3} รายการ</div>}
                </div>
              )}

              {/* Tabs */}
              <div className="flex border-b border-border px-5 shrink-0">
                {([
                  { key: "new",    label: `รายการใหม่ (${importPreview.newRows.length})`,   active: "border-green-600 text-green-700 dark:text-green-400" },
                  { key: "update", label: `อัพเดต (${importPreview.updateRows.length})`,      active: "border-blue-500 text-blue-700 dark:text-blue-400" },
                  ...(importPreview.dupRows.length > 0
                    ? [{ key: "dup", label: `ซ้ำ (${importPreview.dupRows.length}) !`, active: "border-amber-500 text-amber-700 dark:text-amber-400" }]
                    : []),
                  ...(importPreview.unknownPlatformRows.length > 0
                    ? [{ key: "unknown", label: `ไม่รู้จัก (${importPreview.unknownPlatformRows.length})`, active: "border-purple-500 text-purple-700 dark:text-purple-400" }]
                    : []),
                ] as { key: string; label: string; active: string }[]).map((t) => (
                  <button key={t.key} onClick={() => setPreviewTab(t.key as "new" | "update" | "dup" | "unknown")}
                    className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                      previewTab === t.key ? t.active : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >{t.label}</button>
                ))}
              </div>

              {/* List */}
              <div className="overflow-y-auto flex-1 px-5 py-3 space-y-2">
                {previewTab === "dup" && (() => {
                  const allSelected = importPreview.dupRows.length > 0 && selectedDupRows.size === importPreview.dupRows.length;
                  const toggleAll = () => {
                    if (allSelected) setSelectedDupRows(new Set());
                    else setSelectedDupRows(new Set(importPreview.dupRows.map((_, i) => i)));
                  };
                  const toggleOne = (i: number) => {
                    const next = new Set(selectedDupRows);
                    next.has(i) ? next.delete(i) : next.add(i);
                    setSelectedDupRows(next);
                  };
                  return (
                    <>
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl px-3 py-2 text-[11px] text-amber-700 dark:text-amber-400 shrink-0">
                        Order# เหล่านี้ปรากฏซ้ำในไฟล์ — เลือกรายการที่ต้องการ<strong>เพิ่มเป็น Order ใหม่</strong>
                      </div>
                      {/* รับซ้ำทั้งหมด toggle */}
                      <label className="flex items-center gap-2 px-1 py-1 cursor-pointer select-none">
                        <input type="checkbox" checked={allSelected} onChange={toggleAll}
                          className="w-3.5 h-3.5 rounded accent-amber-500" />
                        <span className="text-xs font-medium text-amber-700 dark:text-amber-400">รับซ้ำทั้งหมด ({importPreview.dupRows.length})</span>
                      </label>
                      {importPreview.dupRows.map((row, i) => (
                        <label key={i} className={`flex items-center gap-2.5 border rounded-xl px-3 py-2.5 cursor-pointer transition-colors ${
                          selectedDupRows.has(i)
                            ? "bg-amber-50/80 dark:bg-amber-900/20 border-amber-300 dark:border-amber-600"
                            : "bg-muted/30 border-border"
                        }`}>
                          <input type="checkbox" checked={selectedDupRows.has(i)} onChange={() => toggleOne(i)}
                            className="w-3.5 h-3.5 rounded accent-amber-500 shrink-0" />
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${platColor(row.platform)}`}>{row.platform}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-medium font-mono truncate text-foreground">{row.order_number}</div>
                            <div className="text-[11px] text-muted-foreground">{pkgLabel(row)} · {row.pax} pax · {fmtDate(row.usage_date)}</div>
                          </div>
                          <span className="shrink-0 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 text-[10px] px-2 py-0.5 rounded-full">ซ้ำ</span>
                        </label>
                      ))}
                    </>
                  );
                })()}
                {previewTab === "new" && (
                  importPreview.newRows.length === 0
                    ? <p className="text-sm text-muted-foreground text-center py-6">ไม่มีรายการใหม่</p>
                    : importPreview.newRows.map((row, i) => (
                      <div key={i} className="flex items-center gap-2.5 bg-muted/50 border border-border rounded-xl px-3 py-2.5">
                        <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${platColor(row.platform)}`}>{row.platform}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium font-mono truncate text-foreground">{row.order_number}</div>
                          <div className="text-[11px] text-muted-foreground">{pkgLabel(row)} · {row.pax} pax · {fmtDate(row.usage_date)}</div>
                        </div>
                        <span className="shrink-0 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 text-[10px] px-2 py-0.5 rounded-full">ใหม่</span>
                      </div>
                    ))
                )}
                {previewTab === "update" && (() => {
                  const SHOW = 50;
                  return (
                    <>
                      <p className="text-[11px] text-muted-foreground pb-1">รายการเหล่านี้มี Order # ในระบบแล้ว — จะอัพเดตราคา / Commission / ส่วนลด</p>
                      {importPreview.updateRows.slice(0, SHOW).map(({ id, data }, i) => {
                        const existing = orders.find((o) => o.id === id);
                        return (
                          <div key={i} className="flex items-center gap-2.5 bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30 rounded-xl px-3 py-2.5">
                            <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${platColor(data.platform)}`}>{data.platform}</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium font-mono truncate text-foreground">{data.order_number}</div>
                              <div className="text-[11px] text-muted-foreground">
                                ฿{existing ? existing.gross_price.toLocaleString() : "–"} → <span className="text-blue-600 dark:text-blue-400 font-medium">฿{data.gross_price.toLocaleString()}</span>
                                {" · Net: "}
                                <span className="text-blue-600 dark:text-blue-400 font-medium">฿{data.revenue.toLocaleString()}</span>
                              </div>
                            </div>
                            <span className="shrink-0 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 text-[10px] px-2 py-0.5 rounded-full">อัพเดต</span>
                          </div>
                        );
                      })}
                      {importPreview.updateRows.length > SHOW && (
                        <p className="text-[11px] text-muted-foreground text-center py-1">และอีก {importPreview.updateRows.length - SHOW} รายการ</p>
                      )}
                    </>
                  );
                })()}
                {previewTab === "unknown" && (
                  importPreview.unknownPlatformRows.length === 0
                    ? <p className="text-sm text-muted-foreground text-center py-6">ไม่มีรายการ Platform ที่ไม่รู้จัก</p>
                    : <>
                        <p className="text-[11px] text-muted-foreground pb-1">รายการเหล่านี้มี Platform ที่ไม่อยู่ใน list — กด "เพิ่มเป็น Platform ใหม่" ในแถบด้านบนเพื่อ route เข้า import</p>
                        {importPreview.unknownPlatformRows.map((row, i) => (
                          <div key={i} className="flex items-center gap-2.5 bg-purple-50/50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/30 rounded-xl px-3 py-2.5">
                            <span className="shrink-0 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 px-2 py-0.5 rounded-full text-[10px] font-medium">{row.rawPlatform}</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium font-mono truncate text-foreground">{row.data.order_number}</div>
                              <div className="text-[11px] text-muted-foreground">{row.data.pax} pax · {fmtDate(row.data.usage_date)}</div>
                            </div>
                            <span className="shrink-0 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 text-[10px] px-2 py-0.5 rounded-full">ไม่รู้จัก</span>
                          </div>
                        ))}
                      </>
                )}
              </div>

              {/* Footer */}
              <div className="p-5 border-t border-border flex gap-3 shrink-0">
                <button onClick={closePreview}
                  className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-muted transition-colors">
                  ยกเลิก
                </button>
                {(() => {
                  const totalInsert = importPreview.newRows.length + selectedDupRows.size;
                  const parts: string[] = [];
                  if (totalInsert > 0) parts.push(`เพิ่ม ${totalInsert}`);
                  if (importPreview.updateRows.length > 0) parts.push(`อัพเดต ${importPreview.updateRows.length}`);
                  const disabled = totalInsert === 0 && importPreview.updateRows.length === 0;
                  return (
                    <button
                      onClick={handleImportConfirm}
                      disabled={disabled}
                      className="flex-[2] px-4 py-2.5 text-sm bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-colors font-semibold">
                      ✓ ยืนยัน{parts.length > 0 ? ` ${parts.join(" + ")} รายการ` : ""}
                    </button>
                  );
                })()}
              </div>

            </div>
          </div>
        );
      })()}

      {/* ════════════════════════════════════════════════════════════════════════
          FORMAT DIALOGS — Layer 1 / 2 / 3
      ════════════════════════════════════════════════════════════════════════ */}

      {/* Layer 1: Impact Warning + Checkbox */}
      {showFormatL1 && (() => {
        const ym = `${year}-${String(month).padStart(2, "0")}`;
        const scopeOrders = formatScope === "month"
          ? orders.filter((o) => o.usage_date.startsWith(ym))
          : orders;
        const totalPax = scopeOrders.reduce((s, o) => s + o.pax, 0);
        const totalRev = scopeOrders.reduce((s, o) => s + o.revenue, 0);
        const fmtB = (n: number) => `฿${n.toLocaleString("th-TH", { minimumFractionDigits: 2 })}`;
        const scopeLabel = formatScope === "month" ? `เดือน ${monthName} ${year}` : "ทั้งหมด";
        return (
          <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl">
              {/* Header */}
              <div className="flex items-center gap-3 p-5 border-b border-border">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-foreground">Format ข้อมูล Order Entry</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">ขั้นตอนที่ 1 จาก 3</p>
                </div>
              </div>
              <div className="p-5 space-y-3">
                {/* Scope toggle */}
                <p className="text-sm font-medium text-foreground">เลือกขอบเขตที่ต้องการลบ:</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["all", "month"] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setFormatScope(s)}
                      className={`px-3 py-2.5 rounded-xl text-sm font-medium border-2 transition-colors text-left ${
                        formatScope === s
                          ? "border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
                          : "border-border hover:border-red-300 text-foreground"
                      }`}
                    >
                      {s === "all" ? (
                        <>
                          <div className="font-semibold">ทั้งหมด</div>
                          <div className="text-[11px] opacity-70 mt-0.5">{orders.length} orders · ทุกเดือน</div>
                        </>
                      ) : (
                        <>
                          <div className="font-semibold">เดือนนี้</div>
                          <div className="text-[11px] opacity-70 mt-0.5">{orders.filter(o => o.usage_date.startsWith(ym)).length} orders · {monthName} {year}</div>
                        </>
                      )}
                    </button>
                  ))}
                </div>
                {/* Impact stats */}
                <p className="text-sm text-foreground font-medium">ข้อมูลที่จะถูกลบ ({scopeLabel}):</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
                    <div className="text-xl font-bold text-red-600">{scopeOrders.length}</div>
                    <div className="text-[10px] text-red-500 mt-0.5">Orders</div>
                  </div>
                  <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
                    <div className="text-xl font-bold text-red-600">{totalPax}</div>
                    <div className="text-[10px] text-red-500 mt-0.5">Pax</div>
                  </div>
                  <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
                    <div className="text-base font-bold text-red-600">{fmtB(totalRev)}</div>
                    <div className="text-[10px] text-red-500 mt-0.5">Revenue</div>
                  </div>
                </div>
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
                  <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">⚠ ข้อมูลจะถูกลบออกจาก Supabase และ localStorage — ไม่สามารถกู้คืนได้</p>
                </div>
                {/* Checkbox confirm */}
                <label className="flex items-start gap-3 cursor-pointer select-none mt-1">
                  <input
                    type="checkbox"
                    checked={formatL1Checked}
                    onChange={(e) => setFormatL1Checked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-red-600"
                  />
                  <span className="text-xs text-foreground leading-relaxed">
                    ฉันเข้าใจว่าข้อมูลที่ลบจะ<strong>ไม่สามารถกู้คืนได้</strong> และต้องการดำเนินการต่อ
                  </span>
                </label>
              </div>
              {/* Footer */}
              <div className="flex gap-3 p-5 pt-0">
                <button onClick={resetFormatState}
                  className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-muted transition-colors">
                  ยกเลิก
                </button>
                <button
                  disabled={!formatL1Checked}
                  onClick={() => { setShowFormatL1(false); setShowFormatL2(true); setFormatTypeInput(""); }}
                  className="flex-[2] px-4 py-2.5 text-sm bg-red-600 hover:bg-red-700 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-xl transition-colors font-semibold">
                  ดำเนินการต่อ →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Layer 2: Type-to-confirm */}
      {showFormatL2 && (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 p-5 border-b border-border">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h2 className="font-bold text-base text-foreground">ยืนยันการลบข้อมูล</h2>
                <p className="text-xs text-muted-foreground mt-0.5">ขั้นตอนที่ 2 จาก 3</p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-foreground">
                พิมพ์ <span className="font-mono font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 px-2 py-0.5 rounded">{CONFIRM_WORD}</span> เพื่อยืนยัน
              </p>
              <input
                autoFocus
                type="text"
                value={formatTypeInput}
                onChange={(e) => setFormatTypeInput(e.target.value)}
                placeholder={`พิมพ์ "${CONFIRM_WORD}"`}
                className={`w-full px-4 py-2.5 text-sm border-2 rounded-xl outline-none transition-colors font-mono bg-background
                  ${formatTypeInput === CONFIRM_WORD
                    ? "border-green-500 text-green-700 dark:text-green-400"
                    : "border-border focus:border-red-400"
                  }`}
              />
              {formatTypeInput.length > 0 && formatTypeInput !== CONFIRM_WORD && (
                <p className="text-xs text-red-500">ข้อความไม่ตรง — พิมพ์ให้ตรงกับ "{CONFIRM_WORD}"</p>
              )}
            </div>
            <div className="flex gap-3 p-5 pt-0">
              <button onClick={resetFormatState}
                className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-muted transition-colors">
                ยกเลิก
              </button>
              <button
                disabled={formatTypeInput !== CONFIRM_WORD}
                onClick={() => { setShowFormatL2(false); setShowFormatL3(true); }}
                className="flex-[2] px-4 py-2.5 text-sm bg-red-600 hover:bg-red-700 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-xl transition-colors font-semibold">
                ดำเนินการต่อ →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layer 3: Hold-to-confirm */}
      {showFormatL3 && (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 p-5 border-b border-border">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h2 className="font-bold text-base text-foreground">กดค้างเพื่อลบข้อมูล</h2>
                <p className="text-xs text-muted-foreground mt-0.5">ขั้นตอนที่ 3 จาก 3 — ขั้นตอนสุดท้าย</p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                กดปุ่มด้านล่างค้างไว้ <strong>3 วินาที</strong> เพื่อดำเนินการลบ<br/>
                หากปล่อยก่อนครบ การลบจะถูกยกเลิก
              </p>
              {/* Hold button */}
              <div className="relative select-none">
                <button
                  disabled={isFormatting}
                  onMouseDown={startHold}
                  onMouseUp={stopHold}
                  onMouseLeave={stopHold}
                  onTouchStart={startHold}
                  onTouchEnd={stopHold}
                  className="relative w-full overflow-hidden px-4 py-4 text-sm bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-bold transition-colors"
                  style={{ userSelect: "none" }}
                >
                  {/* Progress fill */}
                  <div
                    className="absolute inset-0 bg-red-800 transition-none"
                    style={{ width: `${formatHoldProgress}%`, opacity: 0.5 }}
                  />
                  <span className="relative z-10">
                    {isFormatting ? "กำลังลบข้อมูล..." : formatHoldProgress > 0 ? `กำลังลบ... ${Math.round(formatHoldProgress)}%` : "🗑 กดค้างที่นี่เพื่อลบ"}
                  </span>
                </button>
              </div>
              {formatHoldProgress > 0 && formatHoldProgress < 100 && (
                <p className="text-xs text-center text-orange-500 font-medium animate-pulse">กดค้างต่อไป... ปล่อยเพื่อยกเลิก</p>
              )}
            </div>
            <div className="p-5 pt-0">
              <button onClick={resetFormatState} disabled={isFormatting}
                className="w-full px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-muted transition-colors disabled:opacity-40">
                ยกเลิก — กลับไปหน้าหลัก
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Deduplicate Dialog ───────────────────────────────────────────────── */}
      {showDedupDialog && (() => {
        // สร้าง list เดือนที่มี orders เรียง asc
        const months = Array.from(
          new Set(orders.map((o) => o.usage_date.slice(0, 7)))
        ).sort();

        // helper: นับ dup ในชุด orders ที่กำหนด
        const countDups = (list: typeof orders) => {
          const seen = new Map<string, number>();
          list.forEach((o) => seen.set(o.order_number, (seen.get(o.order_number) ?? 0) + 1));
          let extra = 0;
          seen.forEach((cnt) => { if (cnt > 1) extra += cnt - 1; });
          return extra;
        };

        const scopeOrders = dedupScope === "all"
          ? orders
          : orders.filter((o) => o.usage_date.startsWith(dedupScope));
        const dupCount = countDups(scopeOrders);

        const fmtYM = (ym: string) => {
          const d = new Date(`${ym}-01`);
          return d.toLocaleString("th", { month: "short", year: "2-digit" });
        };

        // สร้าง grouped duplicates สำหรับ preview
        const dupGroups = (() => {
          const byNum = new Map<string, OTAOrder[]>();
          scopeOrders.forEach((o) => {
            const list = byNum.get(o.order_number) ?? [];
            list.push(o);
            byNum.set(o.order_number, list);
          });
          const groups: { orderNum: string; keep: OTAOrder; deletions: OTAOrder[] }[] = [];
          byNum.forEach((group, orderNum) => {
            if (group.length <= 1) return;
            const sorted = [...group].sort((a, b) => b.created_at.localeCompare(a.created_at));
            groups.push({ orderNum, keep: sorted[0], deletions: sorted.slice(1) });
          });
          return groups.sort((a, b) => a.orderNum.localeCompare(b.orderNum));
        })();

        return (
          <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
            <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center gap-3 p-5 border-b border-border shrink-0">
                <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-foreground">ลบ Orders ซ้ำ</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">เก็บ 1 record ต่อ Order # (record ล่าสุด)</p>
                </div>
              </div>

              {/* Scrollable body */}
              <div className="overflow-y-auto flex-1">
                <div className="p-5 space-y-3">
                  {/* Scope selector */}
                  <p className="text-sm font-medium text-foreground">เลือกขอบเขต:</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => { setDedupScope("all"); setShowDupPreview(false); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-2 transition-colors ${
                        dedupScope === "all"
                          ? "border-amber-500 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
                          : "border-border hover:border-amber-300 text-muted-foreground"
                      }`}
                    >
                      ทั้งหมด ({orders.length})
                    </button>
                    {months.map((ym) => {
                      const cnt = orders.filter((o) => o.usage_date.startsWith(ym)).length;
                      const dups = countDups(orders.filter((o) => o.usage_date.startsWith(ym)));
                      return (
                        <button
                          key={ym}
                          onClick={() => { setDedupScope(ym); setShowDupPreview(false); }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-2 transition-colors relative ${
                            dedupScope === ym
                              ? "border-amber-500 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
                              : "border-border hover:border-amber-300 text-muted-foreground"
                          }`}
                        >
                          {fmtYM(ym)} ({cnt})
                          {dups > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                              {dups > 9 ? "9+" : dups}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Impact stats */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 text-center">
                      <div className="text-2xl font-bold text-amber-600">{dupCount}</div>
                      <div className="text-[10px] text-amber-500 mt-0.5">Rows ที่จะถูกลบ</div>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-3 text-center">
                      <div className="text-2xl font-bold text-green-600">{scopeOrders.length - dupCount}</div>
                      <div className="text-[10px] text-green-600 mt-0.5">Orders ที่จะเหลือ</div>
                    </div>
                  </div>

                  {dupCount === 0 ? (
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl px-4 py-3">
                      <p className="text-xs text-green-700 dark:text-green-400 font-medium">✓ ไม่พบข้อมูลซ้ำในขอบเขตนี้</p>
                    </div>
                  ) : (
                    <>
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
                        <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                          พบ {dupCount} rows ซ้ำ — ระบบจะเก็บ record ล่าสุดต่อ Order# แล้วลบที่เหลือ
                        </p>
                      </div>

                      {/* Preview toggle */}
                      <button
                        onClick={() => setShowDupPreview((v) => !v)}
                        className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-dashed border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                      >
                        <span>{showDupPreview ? "ซ่อนรายการซ้ำ" : `ดูรายการซ้ำทั้งหมด (${dupGroups.length} กลุ่ม)`}</span>
                        <ChevronDown className={`w-4 h-4 transition-transform ${showDupPreview ? "rotate-180" : ""}`} />
                      </button>

                      {/* Preview table */}
                      {showDupPreview && (
                        <div className="rounded-xl border border-border overflow-hidden">
                          {/* Table header */}
                          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-2 px-3 py-2 bg-muted/50 text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                            <span>Order #</span>
                            <span className="text-center">วันที่ใช้</span>
                            <span className="text-center">Platform</span>
                            <span className="text-center">สถานะ</span>
                          </div>
                          <div className="divide-y divide-border">
                            {dupGroups.map(({ orderNum, keep, deletions }) => (
                              <div key={orderNum}>
                                {/* keep row */}
                                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-2 px-3 py-2 items-center bg-green-50/50 dark:bg-green-900/10">
                                  <span className="text-xs font-mono font-semibold text-foreground truncate">{keep.order_number}</span>
                                  <span className="text-[10px] text-muted-foreground tabular-nums">{keep.usage_date}</span>
                                  <span className="text-[10px] text-muted-foreground truncate max-w-[70px]">{keep.platform}</span>
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 whitespace-nowrap">
                                    ✓ เก็บ
                                  </span>
                                </div>
                                {/* delete rows */}
                                {deletions.map((d) => (
                                  <div key={d.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-2 px-3 py-2 items-center bg-red-50/50 dark:bg-red-900/10">
                                    <span className="text-xs font-mono text-muted-foreground truncate">{d.order_number}</span>
                                    <span className="text-[10px] text-muted-foreground tabular-nums">{d.usage_date}</span>
                                    <span className="text-[10px] text-muted-foreground truncate max-w-[70px]">{d.platform}</span>
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 whitespace-nowrap">
                                      ✕ ลบ
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Footer buttons — fixed at bottom */}
              <div className="flex gap-3 p-5 border-t border-border shrink-0">
                <button
                  onClick={() => { setShowDedupDialog(false); setDedupScope("all"); setShowDupPreview(false); }}
                  disabled={isDeduplying}
                  className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-muted transition-colors disabled:opacity-40">
                  ยกเลิก
                </button>
                <button
                  disabled={dupCount === 0 || isDeduplying}
                  onClick={handleDedup}
                  className="flex-[2] px-4 py-2.5 text-sm bg-amber-600 hover:bg-amber-700 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-xl transition-colors font-semibold">
                  {isDeduplying ? "กำลังลบซ้ำ..." : `ลบ ${dupCount} rows ซ้ำ`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Import Result Modal (after confirm) ──────────────────────────────── */}
      {showImportResult && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-bold text-lg">ผลการ Import</h2>
              <button onClick={() => setShowImportResult(false)} className="p-2 hover:bg-muted rounded-lg"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex gap-3">
                <div className="flex-1 bg-green-50 dark:bg-green-900/20 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-green-600">{importStats.inserted}</div>
                  <div className="text-xs text-green-600/80">เพิ่มใหม่</div>
                </div>
                <div className="flex-1 bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-blue-600">{importStats.updated}</div>
                  <div className="text-xs text-blue-600/80">อัพเดต</div>
                </div>
                <div className="flex-1 bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-red-600">{importStats.failed}</div>
                  <div className="text-xs text-red-600/80">ผิดพลาด</div>
                </div>
              </div>
              {importBatchError && (
                <div className="flex gap-2 text-sm text-red-700 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <div>
                    <div className="font-semibold text-xs mb-1">Supabase Error (batch insert)</div>
                    <div className="text-xs font-mono break-all">{importBatchError}</div>
                  </div>
                </div>
              )}
              {importErrors.length > 0 && (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {importErrors.map((e, i) => (
                    <div key={i} className="flex gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg p-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Row {e.row}: {e.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5 border-t border-border">
              <button onClick={() => setShowImportResult(false)} className="w-full px-4 py-2 text-sm bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors">ปิด</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
