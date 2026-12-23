/**
 * pdfjs.ts — ตัวโหลด PDF.js กลาง (ใช้ร่วมกันทุกหน้า: Flipbook, ทำปก OG)
 *
 * ปัญหาเดิม (v3.11 จาก CDN, ไม่ส่ง cMap/standard fonts):
 *   PDF ที่ export จาก Word ฝังฟอนต์ตัวหนาแบบ subset + encoding Identity-H
 *   → pdf.js หาตารางจับคู่ตัวอักษรไม่เจอ → ตัวเลข/เครื่องหมายเพี้ยนเลื่อนไป 1 ตำแหน่ง
 *     (1. → 2/,  6,000 → 6-111,  15 → 26)
 *
 * แก้:
 *   1) ส่ง cMapUrl + cMapPacked + standardFontDataUrl ให้ทุกครั้งที่เปิด PDF
 *   2) อัปเดตเป็น PDF.js 4.10 (ESM) — ถ้าโหลดไม่ได้ ถอยไปใช้ 3.11 พร้อม cMap เหมือนกัน
 */

const V4 = "4.10.38";
const V4_BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${V4}`;
const V3 = "3.11.174";
const V3_BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${V3}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PdfjsLib = any;

let libPromise: Promise<{ lib: PdfjsLib; base: string }> | null = null;

async function loadV4(): Promise<{ lib: PdfjsLib; base: string }> {
  const lib = await import(/* @vite-ignore */ `${V4_BASE}/build/pdf.min.mjs`);
  lib.GlobalWorkerOptions.workerSrc = `${V4_BASE}/build/pdf.worker.min.mjs`;
  return { lib, base: V4_BASE };
}

function loadV3(): Promise<{ lib: PdfjsLib; base: string }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.pdfjsLib) {
    w.pdfjsLib.GlobalWorkerOptions.workerSrc = `${V3_BASE}/build/pdf.worker.min.js`;
    return Promise.resolve({ lib: w.pdfjsLib, base: V3_BASE });
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${V3_BASE}/build/pdf.min.js`;
    s.onload = () => {
      const lib = w.pdfjsLib;
      if (!lib) { reject(new Error("pdfjsLib not found")); return; }
      lib.GlobalWorkerOptions.workerSrc = `${V3_BASE}/build/pdf.worker.min.js`;
      resolve({ lib, base: V3_BASE });
    };
    s.onerror = () => reject(new Error("ไม่สามารถโหลด PDF.js จาก CDN"));
    document.head.appendChild(s);
  });
}

function getLib() {
  if (!libPromise) {
    libPromise = loadV4().catch((e) => {
      console.warn("[pdfjs] โหลด v4 ไม่สำเร็จ ใช้ v3 แทน:", e);
      return loadV3();
    });
    libPromise.catch(() => { libPromise = null; }); // ให้ลองใหม่ได้ถ้าล้มทั้งคู่
  }
  return libPromise;
}

/** เปิด PDF พร้อมตารางตัวอักษร (cMap) และฟอนต์มาตรฐาน — ใช้แทน pdfjsLib.getDocument() ทุกที่ */
export async function openPdf(url: string) {
  const { lib, base } = await getLib();
  return lib.getDocument({
    url,
    withCredentials: false,
    cMapUrl: `${base}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}/standard_fonts/`,
  }).promise;
}

/** วาด 1 หน้าลง canvas ใหม่ */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function renderPageToCanvas(pdf: any, pageNo: number, scale: number | ((baseWidth: number) => number)) {
  const page = await pdf.getPage(pageNo);
  const s = typeof scale === "function" ? scale(page.getViewport({ scale: 1 }).width) : scale;
  const viewport = page.getViewport({ scale: s });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, width: viewport.width, height: viewport.height };
}
