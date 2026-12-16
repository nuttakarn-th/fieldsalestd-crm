/**
 * MarketingOrgChart.tsx — v2.1
 * Redesigned: gradient headers · 840px · pill expand · wider cards · GD shifted left
 * Layout (840px inner):
 *   Row 0: Manager 300px  cx=420
 *   Row 1: Exec 250px cx=145 ←dotted→ CM 250px cx=695
 *   Row 2: [314px] GD 250px cx=439 · VDO 250px cx=705
 */
import { useState, useEffect } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

// ── Dark-mode helper ───────────────────────────────────────────────────────────
function useDarkMode() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setIsDark(el.classList.contains("dark")));
    obs.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return isDark;
}

// ── Types ──────────────────────────────────────────────────────────────────────
type RoleKey = "mgr" | "exec" | "cm" | "gd" | "vdo";

interface RoleTheme {
  gradient: string;
  accent: string; accentDark: string;
  tagBg_l: string; tagBg_d: string;
  border_l: string; border_d: string;
}

// ── Color themes per role ──────────────────────────────────────────────────────
const THEME: Record<RoleKey, RoleTheme> = {
  mgr: {
    gradient: "linear-gradient(135deg,#5b21b6,#8b5cf6)",
    accent: "#7c3aed", accentDark: "#c084fc",
    tagBg_l: "#f3e8ff", tagBg_d: "rgba(192,132,252,0.15)",
    border_l: "#e9d5ff", border_d: "rgba(192,132,252,0.3)",
  },
  exec: {
    gradient: "linear-gradient(135deg,#1e40af,#3b82f6)",
    accent: "#2563eb", accentDark: "#60a5fa",
    tagBg_l: "#eff6ff", tagBg_d: "rgba(96,165,250,0.15)",
    border_l: "#bfdbfe", border_d: "rgba(96,165,250,0.3)",
  },
  cm: {
    gradient: "linear-gradient(135deg,#166534,#22c55e)",
    accent: "#16a34a", accentDark: "#4ade80",
    tagBg_l: "#f0fdf4", tagBg_d: "rgba(74,222,128,0.13)",
    border_l: "#bbf7d0", border_d: "rgba(74,222,128,0.3)",
  },
  gd: {
    gradient: "linear-gradient(135deg,#c2410c,#f97316)",
    accent: "#ea580c", accentDark: "#fb923c",
    tagBg_l: "#fff7ed", tagBg_d: "rgba(251,146,60,0.13)",
    border_l: "#fed7aa", border_d: "rgba(251,146,60,0.3)",
  },
  vdo: {
    gradient: "linear-gradient(135deg,#991b1b,#ef4444)",
    accent: "#dc2626", accentDark: "#f87171",
    tagBg_l: "#fef2f2", tagBg_d: "rgba(248,113,113,0.13)",
    border_l: "#fecaca", border_d: "rgba(248,113,113,0.3)",
  },
};

// ── Role data ──────────────────────────────────────────────────────────────────
interface RoleData {
  key: RoleKey;
  emoji: string;
  title: string;
  subtitle: string;
  badge: string;
  desc: string;
  tags: string[];
  reportsTo?: string;
  /** งานที่รับผิดชอบ: ชื่องาน · รายละเอียด · ทำร่วมกับ (อ้างอิงเอกสารแยกตำแหน่ง ธ.ค. 2569) */
  duties: { t: string; d?: string; with?: string }[];
  /** ภาระงานตามรอบ */
  cadence: { when: string; items: string }[];
  /** ความรู้พื้นฐานที่ต้องมี */
  skills: string[];
  kpis: string[];
  extras?: { label: string; items: string[] }[];
}

const ROLES: Record<RoleKey, RoleData> = {
  mgr: {
    key: "mgr", emoji: "👑",
    title: "Marketing Manager", subtitle: "ผู้จัดการฝ่ายการตลาด", badge: "Head",
    desc: "กำกับกลยุทธ์ งบ และการอนุมัติของทีม เป็นผู้ตัดสินเมื่อเกิดความเห็นต่าง",
    tags: ["กลยุทธ์ & KPI", "อนุมัติงบ", "ตัดสินใจ"],
    duties: [
      { t: "กลยุทธ์และ KPI", d: "วางกลยุทธ์รายเดือน/ไตรมาส ตั้ง KPI ให้ทีม", with: "ทุกตำแหน่ง" },
      { t: "อนุมัติงานสำคัญ", d: "Campaign Concept, งบ Paid Ads, ลงนาม KOL, Hero Content, Key Visual", with: "Exec, CM" },
      { t: "รับรายงานรายเดือน", d: "จาก 3 ตำแหน่ง ภายในวันอังคารต้นเดือน", with: "Exec, CM, VDO" },
      { t: "เอกสารตั้งเบิก", d: "เซ็นอนุมัติก่อนส่งบัญชี", with: "Exec, บัญชี, HR" },
      { t: "ตัดสินเมื่อเห็นต่าง", d: "Exec กับ CM ตกลงกันไม่ได้ ตัดสินภายใน 1 วันทำการ", with: "Exec, CM" },
    ],
    cadence: [
      { when: "รายเดือน", items: "กลยุทธ์+KPI, รับรายงาน (อังคารต้นเดือน), อนุมัติ Concept+งบ Paid, เซ็นตั้งเบิก (1, 15, 30)" },
      { when: "ตามที่มีงาน", items: "อนุมัติ KOL/Hero Content, ตัดสินเมื่อเห็นต่าง, งาน On Hand" },
    ],
    skills: ["อ่านรายงาน Meta + ตัวเลข Paid (ROAS, CPL)", "ตั้ง KPI และประเมินผลทีม", "กระบวนการอนุมัติตั้งเบิกและงบ", "ลิขสิทธิ์และงานกับผู้ผลิตภายนอก"],
    kpis: ["Revenue Growth", "Campaign ROI", "Team Productivity"],
  },
  exec: {
    key: "exec", emoji: "🎯",
    title: "Marketing Executive", subtitle: "Paid · Campaign · ตั้งเบิก", badge: "Paid",
    desc: "ดูแลโฆษณา แคมเปญ KOL และงานตั้งเบิก สนับสนุน OTA นำไลฟ์สดแคมเปญ และดูแลการตลาดบริษัทในเครือ",
    tags: ["Digital Ads", "Campaign & Live", "ตั้งเบิก", "บริษัทในเครือ"],
    reportsTo: "Marketing Manager",
    duties: [
      { t: "Media Buying", d: "Meta, TikTok, LINE, Google ปรับงบ/ปิด Ad Set เรียลไทม์ Boost ชิ้นที่ผลดี", with: "CM (ขอ Ad Creative)" },
      { t: "Campaign Concept", d: "เสนอ Manager แล้วส่ง Theme ให้ CM + VDO พร้อมกันทุกต้นเดือน", with: "Manager" },
      { t: "KOL / Influencer", d: "ติดตามและเจรจาเบื้องต้น", with: "Manager (ลงนาม)" },
      { t: "ไลฟ์สดแคมเปญ (ทุกเทศกาล)", d: "เฉลี่ยเดือนละ 1 ครั้ง ประสานโปรฯ กับ OB ส่ง Brief และนำไลฟ์", with: "CM, VDO, GD, OB" },
      { t: "สนับสนุน OTA", d: "เข้าประชุม OTA ทุกพฤหัส 15.00 น.", with: "CM" },
      { t: "เอกสารตั้งเบิก", d: "FB Ads 15/30 · LINE OA/Linode วันที่ 1 · รายปี Freepik, LINE ID, Adobe, CapCut", with: "Manager, บัญชี, HR" },
      { t: "Supplier สื่อ / โฆษณา / KOL", d: "ประสานงานและติดตามผู้ให้บริการ" },
      { t: "Paid Report", d: "ส่ง Manager ภายในวันอังคารต้นเดือน", with: "Manager" },
      { t: "บริษัทในเครือ", d: "เพจ+การตลาด De Charme, Homsen, Valley Coffee, Lanna Resort ตามที่ BDA ร้องขอ", with: "BDA" },
    ],
    cadence: [
      { when: "ทุกวัน", items: "ดูผล/ปรับงบโฆษณา, ติดตามเพจบริษัทในเครือ" },
      { when: "รายสัปดาห์", items: "ประชุมการตลาด (อ. 10.00), 3 แผนก (พ. 15.00), OTA (พฤ. 15.00), ติดตาม KOL" },
      { when: "รายเดือน", items: "Theme & Concept (ต้นเดือน), Paid Report, ตั้งเบิก 1/15/30, วางแผนไลฟ์สด" },
      { when: "ตามที่มีงาน", items: "ตั้งเบิกรายปี, ประสาน BDA, งาน On Hand" },
    ],
    skills: ["Meta / TikTok / LINE / Google Ads + ROAS, CPL", "เจรจาและทำงานกับ KOL", "ขั้นตอนตั้งเบิก (บัตร ใบเสร็จ ใบแจ้งหนี้)", "ยืนยันแค่ Theme/แคมเปญ ราคา-โปรแกรม-ที่นั่ง เช็กกับแผนกเจ้าของ"],
    kpis: ["ROAS", "Cost per Lead", "Campaign Success Rate"],
  },
  cm: {
    key: "cm", emoji: "✍️",
    title: "Content Marketing", subtitle: "Hub กลาง · ด่านตรวจชิ้นงาน", badge: "Hub",
    desc: "ถืองานคอนเทนต์และการตรวจชิ้นงานก่อนเผยแพร่ ส่ง Brief ให้ GD และ VDO และติดตามงานตาม Calendar",
    tags: ["Content Calendar", "QC Gate", "Copywriting", "Monitor"],
    reportsTo: "Marketing Manager",
    duties: [
      { t: "Content Calendar", d: "ออกแบบ Theme กับ Exec แล้ววาง Slot วิดีโอและภาพนิ่ง", with: "Exec, VDO" },
      { t: "Caption และตั้งโพสต์", d: "ทุกชิ้น FB, IG, LINE OA ตั้งโพสต์ภาพนิ่งเอง", with: "GD, VDO" },
      { t: "LinkedIn", d: "แคปชันไทย+อังกฤษ น้ำเสียงมืออาชีพ", with: "BD" },
      { t: "Monitor", d: "ดู Engage ตอบคอมเมนต์ทั่วไป ถามทัวร์ส่งต่อ OB" },
      { t: "ทัวร์รายวัน + สรุปทริปรายเดือน", d: "ติดตามทัวร์ใน CRM วาง Pillar ล่วงหน้า 1 เดือน ยืนยันข้อมูลในกลุ่ม LINE OB", with: "GD, OB" },
      { t: "แผนกรถ / แผนกตั๋ว", d: "แผนกละ 1-2 ชิ้น/สัปดาห์ เช็กข้อมูลก่อนโพสต์", with: "GD, VDO, แผนกรถ/ตั๋ว" },
      { t: "มาสคอตสแตนดี้", d: "คอนเทนต์ตาม Brief (ตัวตน ENFP)", with: "GD, VDO" },
      { t: "Brief กราฟิก", d: "รับ Brief โพสต์ผ่าน LINE/MS Forms ลงตาราง Lark พร้อม Deadline ตรวจเทียบ Brief", with: "GD" },
      { t: "QC + Monthly Report", d: "QC ทุกชิ้นก่อน Publish ตรวจ Concept VDO ทำรายงานคอนเทนต์", with: "VDO, Exec" },
      { t: "สนับสนุน OTA + ไลฟ์สด", d: "ตาราง Content ให้ OTA ส่งลิงก์ไลฟ์ลง Open Chat / กลุ่ม OB MKT", with: "Exec, Manager" },
      { t: "ไฟล์ + ผู้ผลิตภายนอก", d: "โครงสร้างโฟลเดอร์ ตรวจเดือนละครั้ง ประสานช่างภาพ", with: "ทุกคน" },
    ],
    cadence: [
      { when: "ทุกวัน", items: "คอนเทนต์ทัวร์, QC, ตั้งโพสต์, ตรวจใบงานกราฟิก" },
      { when: "รายสัปดาห์", items: "คอนเทนต์รถ/ตั๋ว, Performance Log, มาสคอต + LinkedIn" },
      { when: "รายเดือน", items: "Content Calendar, สรุปทริป, Monthly Report, ตรวจโฟลเดอร์" },
      { when: "ตามที่มีงาน", items: "สนับสนุนไลฟ์สด, Copy ให้ OTA, งาน On Hand" },
    ],
    skills: ["แคปชันไทยตาม Brand Voice + อังกฤษพื้นฐาน", "Content Calendar + Meta Business Suite", "เขียน Brief และตรวจงานเทียบ Brief", "QC ราคา วันที่ สะกด CI", "อ่าน Insights ทำรายงาน", "Lark, Outlook, MS Forms, Canva"],
    kpis: ["Accuracy 100%", "First-pass QC", "Engagement Growth"],
    extras: [{ label: "เดือนแรก", items: ["โฟกัสคอนเทนต์ทัวร์รายวัน + QC ก่อน แล้วเพิ่มมาสคอตและ LinkedIn"] }],
  },
  gd: {
    key: "gd", emoji: "🎨",
    title: "Graphic Designer", subtitle: "ออกแบบสื่อกราฟิก", badge: "Design",
    desc: "ออกแบบสื่อออนไลน์และออฟไลน์ ตรวจงานตัวเองก่อนส่ง และส่งไฟล์ Final ให้ Content Marketing",
    tags: ["Static Graphic", "Brand CI", "Online + Offline"],
    reportsTo: "Content Marketing",
    duties: [
      { t: "สื่อออนไลน์", d: "Banner, Campaign Ads, LINE OA, Thumbnail, สื่อไลฟ์สดแคมเปญ", with: "CM, Exec" },
      { t: "สื่อออฟไลน์", d: "ใบโปรแกรมทัวร์, Roll-up, สิ่งพิมพ์อื่น", with: "CM, แผนกที่ขอ" },
      { t: "ตรวจงานตัวเอง", d: "ราคา วันที่ โลโก้ ก่อนส่งทุกครั้ง" },
      { t: "ส่งไฟล์ Final", d: "ส่งให้ CM (ไม่ตั้งโพสต์เอง)", with: "CM" },
      { t: "ใบงานทั่วไปของแผนก", d: "รับจาก MS Forms โดยตรง กำหนด Deadline ส่งคืนผู้ขอ", with: "CM (สุ่มตรวจ)" },
    ],
    cadence: [
      { when: "ทุกวัน", items: "งานตาม Brief ของ CM, ใบงานจาก MS Forms" },
      { when: "รายสัปดาห์", items: "โพสต์ทัวร์ รถ ตั๋ว มาสคอต ตาม Calendar" },
      { when: "ตามที่มีงาน", items: "สื่อไลฟ์สด, สิ่งพิมพ์, งาน On Hand" },
    ],
    skills: ["Photoshop, Illustrator, Canva, AI Tools", "งานพิมพ์ (ตัดตก, CMYK)", "CI บริษัท + ขนาดภาพแต่ละ Platform", "Lark, MS Forms"],
    kpis: ["Turnaround Time", "Accuracy", "Brand Consistency"],
  },
  vdo: {
    key: "vdo", emoji: "🎬",
    title: "VDO Content Creator", subtitle: "ผลิตสื่อวิดีโอ · TikTok", badge: "Video",
    desc: "คิดไอเดีย ถ่ายทำ ตัดต่อ อัปโหลดทุก Platform เอง และดูแล TikTok ทั้ง 2 บัญชี",
    tags: ["Short-form VDO", "Story Ideation", "TikTok 2 บัญชี"],
    reportsTo: "Content Marketing",
    duties: [
      { t: "ไอเดียและ Concept", d: "รับ Theme จาก Exec กรอก Concept ลง Slot ที่ CM จัดไว้", with: "Exec, CM" },
      { t: "Script + Storyboard", d: "เขียนแล้วส่ง CM ตรวจ", with: "CM" },
      { t: "ถ่ายทำ + ตัดต่อ", d: "Subtitle, Thumbnail, Setup อุปกรณ์+Monitor ระหว่างไลฟ์สด" },
      { t: "อัปโหลดทุก Platform", d: "TikTok, FB, IG, YouTube", with: "CM (Slot + Caption)" },
      { t: "TikTok 2 บัญชี", d: "standardtour + officestandard อัปโหลด ตอบคอมเมนต์ ส่งต่อลูกค้า", with: "CM, ผู้รับผิดชอบบริการ" },
      { t: "ติดตามผล", d: "วิว Watch Time ส่งตัวเลขวิดีโอเข้ารายงาน", with: "CM, Manager" },
    ],
    cadence: [
      { when: "ทุกวัน", items: "ตอบคอมเมนต์, อัปโหลดตาม Calendar" },
      { when: "รายสัปดาห์", items: "ถ่ายทำ+ตัดต่อตาม Slot, ส่ง Script/Storyboard" },
      { when: "รายเดือน", items: "ส่งตัวเลขวิดีโอ (อังคารต้นเดือน)" },
      { when: "ตามที่มีงาน", items: "งาน On Hand" },
    ],
    skills: ["Script + Storyboard", "CapCut Pro / Premiere + Subtitle + Thumbnail", "สเปกวิดีโอแต่ละ Platform", "อ่านยอดวิว + Watch Time", "อุปกรณ์ไลฟ์สด"],
    kpis: ["Views/เดือน", "Completion Rate", "Follower Growth"],
    extras: [{
      label: "Video Pillars",
      items: [
        "🚌 Service Review (รีวิวรถ VIP / โรงแรม)",
        "🌏 Travel Vlog / Experience",
        "📚 Edutainment (Visa Tips / Travel Tips)",
      ],
    }],
  },
};

// ── RoleCard — gradient header + pill expand button ────────────────────────────
function RoleCard({
  rk, isDark, style,
}: { rk: RoleKey; isDark: boolean; style?: React.CSSProperties }) {
  const [open, setOpen] = useState(false);
  const d = ROLES[rk];
  const t = THEME[rk];
  const accent  = isDark ? t.accentDark : t.accent;
  const tagBg   = isDark ? t.tagBg_d    : t.tagBg_l;
  const bodyBg  = isDark ? "hsl(var(--card))" : "#ffffff";
  const textSub = isDark ? "rgba(255,255,255,0.5)"  : "#6b7280";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "#f3f4f6";
  const border  = isDark ? "rgba(255,255,255,0.1)"  : "rgba(0,0,0,0.08)";

  return (
    <div
      onClick={() => setOpen(o => !o)}
      style={{
        ...style,
        borderRadius: 14,
        overflow: "hidden",
        border: `1px solid ${border}`,
        cursor: "pointer",
        transition: "box-shadow .18s, transform .18s",
        boxShadow: isDark
          ? "0 3px 14px rgba(0,0,0,.45)"
          : "0 2px 10px rgba(0,0,0,.09)",
      }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.transform = "translateY(-2px)";
        el.style.boxShadow = isDark
          ? "0 8px 26px rgba(0,0,0,.55)"
          : "0 8px 22px rgba(0,0,0,.14)";
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.transform = "";
        el.style.boxShadow = isDark
          ? "0 3px 14px rgba(0,0,0,.45)"
          : "0 2px 10px rgba(0,0,0,.09)";
      }}
    >
      {/* ── Gradient header ── */}
      <div style={{
        background: t.gradient,
        padding: "12px 14px 13px",
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
      }}>
        {/* Emoji icon */}
        <div style={{
          width: 40, height: 40, borderRadius: 11,
          background: "rgba(255,255,255,0.22)",
          backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 20, flexShrink: 0,
        }}>
          {d.emoji}
        </div>
        {/* Title + badge + subtitle */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{
              fontSize: 13, fontWeight: 800, color: "#fff", lineHeight: 1.25,
            }}>
              {d.title}
            </span>
            <span style={{
              fontSize: 9, fontWeight: 800,
              padding: "2px 8px", borderRadius: 20,
              background: "rgba(255,255,255,0.22)", color: "#fff",
              whiteSpace: "nowrap",
            }}>
              {d.badge}
            </span>
          </div>
          <div style={{
            fontSize: 10.5, color: "rgba(255,255,255,0.72)",
            marginTop: 3, fontWeight: 600,
          }}>
            {d.subtitle}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ background: bodyBg, padding: "12px 14px 13px" }}>
        <p style={{ fontSize: 11, color: textSub, lineHeight: 1.6, marginBottom: 8 }}>
          {d.desc}
        </p>

        {/* Tags */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
          {d.tags.map(tag => (
            <span key={tag} style={{
              fontSize: 9.5, fontWeight: 700,
              padding: "2px 8px", borderRadius: 20,
              background: tagBg, color: accent,
            }}>
              {tag}
            </span>
          ))}
        </div>

        {/* Reports to */}
        {d.reportsTo && (
          <div style={{ fontSize: 10, color: textSub, marginBottom: 9 }}>
            รายงานต่อ <span style={{ fontWeight: 700 }}>→ {d.reportsTo}</span>
          </div>
        )}

        {/* ── Pill expand button ── */}
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 4,
          fontSize: 10, fontWeight: 700, color: accent,
          background: tagBg, padding: "4px 11px", borderRadius: 20,
        }}>
          {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          {open ? "ย่อรายละเอียด" : "ดูรายละเอียด"}
        </div>

        {/* ── Expanded section — compact ── */}
        {open && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${divider}` }}>
            {/* Duties */}
            <div style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".5px", color: textSub, marginBottom: 5 }}>
              หน้าที่หลัก
            </div>
            {d.duties.map((item, i) => (
              <div key={i} style={{ display: "flex", gap: 5, fontSize: 10, color: textSub, lineHeight: 1.45, marginBottom: 5 }}>
                <span style={{ color: accent, opacity: 0.55, flexShrink: 0, marginTop: 1 }}>•</span>
                <div>
                  <span style={{ fontWeight: 700, color: isDark ? "rgba(255,255,255,0.85)" : "#374151" }}>{item.t}</span>
                  {item.d && <span>: {item.d}</span>}
                  {item.with && (
                    <span style={{
                      display: "inline-block", marginLeft: 4, fontSize: 8.5, fontWeight: 700,
                      padding: "0 6px", borderRadius: 10, background: tagBg, color: accent,
                    }}>ร่วมกับ {item.with}</span>
                  )}
                </div>
              </div>
            ))}

            {/* Cadence */}
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".5px", color: textSub, marginBottom: 4 }}>
                ภาระงานตามรอบ
              </div>
              {d.cadence.map((c) => (
                <div key={c.when} style={{ display: "flex", gap: 6, fontSize: 10, color: textSub, lineHeight: 1.45, marginBottom: 3 }}>
                  <span style={{ flexShrink: 0, width: 62, fontWeight: 700, color: accent }}>{c.when}</span>
                  <span>{c.items}</span>
                </div>
              ))}
            </div>

            {/* Skills */}
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".5px", color: textSub, marginBottom: 4 }}>
                ความรู้พื้นฐานที่ต้องมี
              </div>
              {d.skills.map((s, i) => (
                <div key={i} style={{ display: "flex", gap: 5, fontSize: 10, color: textSub, lineHeight: 1.45, marginBottom: 2 }}>
                  <span style={{ color: accent, opacity: 0.45, flexShrink: 0 }}>✓</span>{s}
                </div>
              ))}
            </div>

            {/* Extras */}
            {d.extras?.map(ext => (
              <div key={ext.label} style={{ marginTop: 8 }}>
                <div style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".5px", color: textSub, marginBottom: 4 }}>
                  {ext.label}
                </div>
                {ext.items.map((it, i) => (
                  <div key={i} style={{ fontSize: 10, color: textSub, lineHeight: 1.5, marginBottom: 2 }}>{it}</div>
                ))}
              </div>
            ))}

            {/* KPIs */}
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".5px", color: textSub, marginBottom: 4 }}>
                KPI
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                {d.kpis.map(k => (
                  <span key={k} style={{
                    fontSize: 9, padding: "2px 7px", borderRadius: 20,
                    background: tagBg, color: accent, fontWeight: 600,
                  }}>
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Connector SVG (900px coordinate space) ────────────────────────────────────
function Connector({ isDark, d }: { isDark: boolean; d: string }) {
  const stroke = isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.18)";
  return (
    <svg viewBox="0 0 900 44" width="900" height="44" style={{ display: "block" }}>
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

// ── Collaboration section (840px) ─────────────────────────────────────────────
function CollabSection({ isDark }: { isDark: boolean }) {
  const cardBg   = isDark ? "hsl(var(--card))" : "#ffffff";
  const hdrBg    = isDark ? "rgba(255,255,255,0.05)" : "#f8f9fa";
  const border   = isDark ? "rgba(255,255,255,0.1)"  : "#e5e7eb";
  const textMain = isDark ? "rgba(255,255,255,0.88)"  : "#111827";
  const textSub  = isDark ? "rgba(255,255,255,0.5)"   : "#6b7280";

  const items = [
    { rk: "mgr"  as RoleKey, title: "Manager → ทีม",              body: "กำหนด KPI / อนุมัติ Concept + งบ + KOL / เซ็นตั้งเบิก / ตัดสินเมื่อ Exec กับ CM เห็นต่าง ภายใน 1 วันทำการ" },
    { rk: "exec" as RoleKey, title: "Exec → CM + VDO (พร้อมกัน)", body: "ส่ง Theme & Concept ต้นเดือน / ขอ Ad Creative ผ่าน CM / นำไลฟ์สดแคมเปญ / สนับสนุน OTA + บริษัทในเครือ" },
    { rk: "cm"   as RoleKey, title: "CM → GD / VDO",              body: "ส่ง Brief ผ่าน Lark + Deadline / จัด Slot Calendar / QC ทุกชิ้น / ตั้งโพสต์ภาพนิ่ง / Monitor คอมเมนต์" },
    { rk: "gd"   as RoleKey, title: "GD ← MS Forms (แผนกอื่น)",   body: "ใบงานทั่วไปของแผนกรับจาก MS Forms โดยตรง / งานโพสต์รับ Brief จาก CM / ส่ง Final ให้ CM" },
    { rk: "vdo"  as RoleKey, title: "VDO → CM Calendar",          body: "กรอก Concept ใน Slot ที่ CM จัดไว้ → CM ตรวจ → ผลิต → อัปโหลดเอง + ดูแล TikTok 2 บัญชี" },
  ];

  // ข้อตกลงที่ยืนยันแล้ว (เอกสารแยกตำแหน่ง ธ.ค. 2569)
  const rules = [
    "ใครถือข้อมูลหรือผลลัพธ์ของงาน คนนั้นเป็นเจ้าของงาน",
    "งานเงิน สัญญา สิทธิ์บริษัท อยู่กับผู้มีอำนาจอนุมัติหรือผู้คุมงบ",
    "Content Marketing เป็นด่านตรวจชิ้นงานก่อนเผยแพร่",
    "ข้อมูลโปรแกรม ราคา ที่นั่ง ยืนยันกับแผนกเจ้าของข้อมูลโดยตรง (OB, แผนกรถ, แผนกตั๋ว)",
    "ทุกตำแหน่งต้องมีสิทธิ์ Lark และกลุ่ม LINE \"ดิจิทัลเปาะแปะ\" (ที่เกี่ยวข้อง: SharePoint, CRM)",
    "งานโปรเจกต์ครั้งเดียว ต้องมีเจ้าของและวันปิดงานชัดเจน",
  ];

  return (
    <div style={{
      width: 900, marginTop: 28,
      borderRadius: 14, overflow: "hidden",
      border: `1px solid ${border}`, background: cardBg,
    }}>
      <div style={{
        background: hdrBg, padding: "11px 18px",
        borderBottom: `1px solid ${border}`,
        display: "flex", alignItems: "center", gap: 8,
      }}>
        <span style={{ fontSize: 15 }}>🔗</span>
        <span style={{ fontSize: 12, fontWeight: 800, color: textMain }}>สายประสานงานหลัก</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, background: border }}>
        {items.map(item => {
          const t = THEME[item.rk];
          const accent = isDark ? t.accentDark : t.accent;
          const tagBg  = isDark ? t.tagBg_d    : t.tagBg_l;
          return (
            <div key={item.title} style={{
              background: cardBg, padding: "13px 16px",
              borderLeft: `3px solid ${accent}`,
            }}>
              <div style={{
                fontSize: 11, fontWeight: 800, color: accent,
                marginBottom: 6, display: "flex", alignItems: "center", gap: 6,
              }}>
                <span style={{
                  fontSize: 9, fontWeight: 700, padding: "1px 7px", borderRadius: 20,
                  background: tagBg, color: accent, whiteSpace: "nowrap",
                }}>
                  {item.rk.toUpperCase()}
                </span>
                {item.title}
              </div>
              <div style={{ fontSize: 10.5, color: textSub, lineHeight: 1.65 }}>{item.body}</div>
            </div>
          );
        })}
        {items.length % 2 === 1 && <div style={{ background: cardBg }} />}
      </div>
      <div style={{ padding: "12px 18px", borderTop: `1px solid ${border}` }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: textMain, marginBottom: 6 }}>📌 หลักแบ่งงาน + ข้อตกลง</div>
        {rules.map((r, i) => (
          <div key={i} style={{ fontSize: 10.5, color: textSub, lineHeight: 1.6 }}>• {r}</div>
        ))}
      </div>
    </div>
  );
}

// ── Legend — colored pill badges ───────────────────────────────────────────────
function Legend({ isDark }: { isDark: boolean }) {
  const items: { rk: RoleKey; label: string }[] = [
    { rk: "mgr",  label: "Manager"    },
    { rk: "exec", label: "Executive"  },
    { rk: "cm",   label: "Content Mkt"},
    { rk: "gd",   label: "Graphic"    },
    { rk: "vdo",  label: "VDO Creator"},
  ];
  return (
    <div style={{ display: "flex", gap: 7, flexWrap: "wrap", justifyContent: "center", marginBottom: 22 }}>
      {items.map(i => {
        const accent = isDark ? THEME[i.rk].accentDark : THEME[i.rk].accent;
        const tagBg  = isDark ? THEME[i.rk].tagBg_d    : THEME[i.rk].tagBg_l;
        return (
          <div key={i.rk} style={{
            display: "flex", alignItems: "center", gap: 5,
            fontSize: 10.5, fontWeight: 700, color: accent,
            background: tagBg, padding: "3.5px 11px", borderRadius: 20,
          }}>
            <div style={{ width: 7, height: 7, borderRadius: 2, background: accent, flexShrink: 0 }} />
            {i.label}
          </div>
        );
      })}
      {/* Dotted line legend */}
      <div style={{
        display: "flex", alignItems: "center", gap: 6,
        fontSize: 10.5, color: isDark ? "rgba(255,255,255,0.4)" : "#9ca3af",
        paddingLeft: 2,
      }}>
        <svg width="26" height="10" style={{ flexShrink: 0 }}>
          <line x1="0" y1="5" x2="26" y2="5" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="4,3" opacity="0.65"/>
        </svg>
        Theme & Concept
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────
export default function MarketingOrgChart() {
  const isDark = useDarkMode();
  const textMain = isDark ? "rgba(255,255,255,0.9)"  : "#111827";
  const textSub  = isDark ? "rgba(255,255,255,0.42)" : "#9ca3af";

  /**
   * SVG connector paths — 900px coordinate space
   *
   * Connector 1 (Row 0 → Row 1):
   *   Manager cx=450, Exec cx=170, CM cx=730
   *   Layout: [20][300 Exec][flex-1=260][300 CM][20]
   *   Exec cx = 20+150 = 170,  CM cx = 900-20-150 = 730
   *
   * Connector 2 (CM → Row 2) — L-shaped:
   *   VDO is directly under CM (cx=730). GD arm goes left (cx=415).
   *   Layout: [270][290 GD][25][290 VDO][25] = 900
   *   GD cx = 270+145 = 415,  VDO cx = 270+290+25+145 = 730
   *   Path: CM drops to y=44 (→ VDO), plus left arm at y=20 branching to GD
   */
  const path1 = "M450,0 L450,20 M170,20 L730,20 M170,20 L170,44 M730,20 L730,44";
  const path2 = "M730,0 L730,44 M730,20 L415,20 M415,20 L415,44";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-background p-5 pb-16">

      {/* Page header */}
      <div style={{ textAlign: "center", marginBottom: 30 }}>
        <div style={{
          fontSize: 9.5, fontWeight: 800, letterSpacing: 2,
          color: textSub, textTransform: "uppercase", marginBottom: 6,
        }}>
          Standard Tour
        </div>
        <h1 style={{
          fontSize: 38, fontWeight: 900, lineHeight: 1.15,
          marginBottom: 8, fontFamily: "'Inter','Kanit',sans-serif",
        }}>
          <span style={{ color: textMain }}>Organization{" "}</span>
          <span style={{
            background: "linear-gradient(to right, #ec4899, #d946ef, #8b5cf6)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
          }}>
            Chart
          </span>
        </h1>
        <p style={{ fontSize: 13, color: textSub, marginBottom: 3 }}>
          บริการด้วยจิต ดูแลด้วยใจ
        </p>
        <p style={{ fontSize: 11, color: textSub, opacity: 0.7 }}>
          สายการรายงานและความรับผิดชอบ &nbsp;|&nbsp; คลิกการ์ดเพื่อดูรายละเอียด
        </p>
      </div>

      <Legend isDark={isDark} />

      {/* Org tree — 900px fixed, scroll on mobile */}
      <div style={{ overflowX: "auto" }}>
        <div style={{ width: 900, margin: "0 auto" }}>

          {/* ── Row 0: Manager (centered) ── */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <RoleCard rk="mgr" isDark={isDark} style={{ width: 360 }} />
          </div>

          {/* ── Connector 1 (840×44) ── */}
          <Connector isDark={isDark} d={path1} />

          {/* ── Row 1: Exec ←──dotted──→ CM ── */}
          {/*
           * Layout: [20px] [300px Exec] [flex-1 = 260px dotted] [300px CM] [20px]
           * Exec cx = 20+150 = 170 ✓
           * CM   cx = 900-20-150 = 730 ✓
           */}
          <div style={{ display: "flex", alignItems: "flex-start", width: 900 }}>
            <div style={{ width: 20, flexShrink: 0 }} />
            <RoleCard rk="exec" isDark={isDark} style={{ width: 300, flexShrink: 0 }} />

            {/* Dotted Theme & Concept arrow */}
            <div style={{ flex: 1, paddingTop: 26, paddingLeft: 10, paddingRight: 10 }}>
              <svg width="100%" height="24" style={{ display: "block", overflow: "visible" }}>
                <defs>
                  <marker id="arrowR2" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0.5 L5,3 L0,5.5" fill="none" stroke="#3b82f6" strokeWidth="1.2" opacity="0.65"/>
                  </marker>
                </defs>
                <line
                  x1="4" y1="14" x2="calc(100% - 4px)" y2="14"
                  stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,3"
                  opacity="0.5" markerEnd="url(#arrowR2)"
                />
                <text x="50%" y="9" fontSize="8.5" fill="#3b82f6" textAnchor="middle"
                  opacity="0.6" fontWeight="700" fontFamily="sans-serif">
                  Theme &amp; Concept
                </text>
              </svg>
            </div>

            <RoleCard rk="cm" isDark={isDark} style={{ width: 300, flexShrink: 0 }} />
            <div style={{ width: 20, flexShrink: 0 }} />
          </div>

          {/* ── Connector 2 (900×44) — L-shaped ── */}
          <Connector isDark={isDark} d={path2} />

          {/* ── Row 2: GD (left arm) + VDO (directly under CM) ── */}
          {/*
           * [270px] [290px GD] [25px] [290px VDO] [25px] = 900 ✓
           * GD  cx = 270+145 = 415  (47% from left — much more centered)
           * VDO cx = 270+290+25+145 = 730  (directly under CM cx=730)
           * L-shaped connector: CM drops straight to VDO, arm goes left to GD
           */}
          <div style={{ display: "flex", alignItems: "flex-start", width: 900 }}>
            <div style={{ width: 270, flexShrink: 0 }} />
            <RoleCard rk="gd"  isDark={isDark} style={{ width: 290, flexShrink: 0 }} />
            <div style={{ width: 25, flexShrink: 0 }} />
            <RoleCard rk="vdo" isDark={isDark} style={{ width: 290, flexShrink: 0 }} />
            <div style={{ width: 25, flexShrink: 0 }} />
          </div>

          {/* ── Collaboration section ── */}
          <CollabSection isDark={isDark} />

          {/* ── Footer ── */}
          <div style={{ textAlign: "center", fontSize: 10, color: textSub, marginTop: 20, opacity: 0.7 }}>
            Standard Tour — Marketing Org Chart &nbsp;|&nbsp; อ้างอิงเอกสารงานแยกตำแหน่ง ธ.ค. 2569
          </div>

        </div>
      </div>
    </div>
  );
}
