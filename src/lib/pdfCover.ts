/**
 * pdfCover.ts — Extract PDF page 1 as JPEG and upload to Supabase Storage
 *
 * ใช้ PDF.js จาก CDN (เหมือนกับ TourPackagePresentation.tsx)
 * เพื่อ render หน้า 1 ลง canvas แล้ว upload ขึ้น og-covers bucket
 */

import { supabase } from "@/lib/supabase";

import { openPdf, renderPageToCanvas } from "@/lib/pdfjs";

const BUCKET = "og-covers";

// ─── Render PDF page 1 → Blob ───────────────────────────────────────────────
async function renderPdfCoverBlob(pdfUrl: string): Promise<Blob> {
  const pdf = await openPdf(pdfUrl);
  // Scale เพื่อให้ได้ความกว้างประมาณ 1200px (มาตรฐาน OG image)
  const { canvas } = await renderPageToCanvas(pdf, 1, (w) => 1200 / w);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("canvas.toBlob ล้มเหลว")),
      "image/jpeg",
      0.85,
    );
  });
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Extract PDF page 1 → upload to og-covers/{pkgId}.jpg
 * Returns the public URL หรือ null ถ้า error
 */
export async function extractAndUploadPdfCover(
  pkgId: string,
  pdfUrl: string,
): Promise<string | null> {
  if (!supabase || !pdfUrl) return null;
  try {
    const blob = await renderPdfCoverBlob(pdfUrl);
    const path = `${pkgId}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: "image/jpeg", upsert: true });

    if (uploadError) {
      console.warn("[pdfCover] upload ล้มเหลว:", uploadError.message);
      return null;
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    // เพิ่ม cache-bust เพื่อป้องกัน CDN cache รูปเก่า
    return `${data.publicUrl}?t=${Date.now()}`;
  } catch (err) {
    console.warn("[pdfCover] extract ล้มเหลว:", err);
    return null;
  }
}
