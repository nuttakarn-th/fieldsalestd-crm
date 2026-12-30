/**
 * fetchAllRows — ดึงข้อมูลจาก Supabase ให้ครบทุกแถว (แบ่งรอบละ 1,000)
 *
 * ปัญหา: Supabase (PostgREST) ส่งข้อมูลได้ครั้งละไม่เกิน 1,000 แถว (max-rows)
 *   → ตารางที่เกิน 1,000 แถว หน้าเว็บจะได้แค่ 1,000 แถวแรก ส่วนที่เหลือ "หายเงียบๆ"
 *   (เคสจริง: OTA orders 1,489 แถว ปฏิทินแสดงได้ถึงแค่ 19 ก.ค. 69)
 *
 * วิธีใช้: ส่ง query ที่ใส่ .order() แล้ว (ต้องมี order ที่แน่นอน ไม่งั้นแบ่งหน้าอาจซ้ำ/ตกหล่น)
 *   const { data, error } = await fetchAllRows(supabase.from("x").select("*").order("id"));
 *
 * คืนค่า { data, error } รูปแบบเดียวกับ supabase-js
 */
const PAGE = 1000;
const MAX_PAGES = 50; // กันวนไม่จบ (สูงสุด 50,000 แถว)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchAllRows<T = any>(query: any): Promise<{ data: T[] | null; error: any }> {
  const all: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE;
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) return { data: page === 0 ? null : all, error };
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return { data: all, error: null };
}
