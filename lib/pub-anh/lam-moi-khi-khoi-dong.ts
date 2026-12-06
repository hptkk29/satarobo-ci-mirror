/**
 * LÀM MỚI TRANG ISR NGAY KHI MÁY CHỦ KHỞI ĐỘNG (Owner 04/12/2026 «Chốt nghiệm thu Media Studio & D2», mục VI.1–3).
 *
 * Vì sao: `next build` chạy trên runner cạnh một Postgres RỖNG và không có cờ runtime của GGD (Dockerfile, deploy-vps.yml) ⇒ HTML dựng sẵn
 * của trang công khai mang ẢNH GỐC (không có ảnh admin đã xuất bản) và nav thiếu «Góc gia đình». Sau mỗi deploy, lượt xem ĐẦU TIÊN của mỗi
 * trang nhận đúng bản dựng sẵn đó (ISR phục vụ bản cũ rồi mới dựng lại nền) — đo trên TEST 04/12: khách thấy `goc-header=0` ngay sau deploy.
 *
 * Cách vá: lúc khởi động (`instrumentation.ts`), máy chủ tự gọi route nội bộ `POST /api/pub-anh/lam-moi-sau-khoi-dong`, route đó gọi
 * `revalidatePath("/", "layout")` — làm mới THEO YÊU CẦU (khác làm mới theo giờ): «lượt xem kế tiếp dựng bản mới» (tài liệu Next 16 kèm
 * gói, guides/how-revalidation-works.md) ⇒ lượt đầu của khách được dựng với DB + cờ thật. Trang vẫn ISR như cũ.
 *
 * Vé MỘT LẦN: sinh ngẫu nhiên trong tiến trình (globalThis — instrumentation và route handler chạy cùng một tiến trình Node), không qua env,
 * không ghi log; dùng xong là huỷ ⇒ không ai ngoài chính tiến trình gọi được route này (gọi sai vé ⇒ 404).
 */
import { randomBytes, timingSafeEqual } from "node:crypto";

const KHOA = Symbol.for("satarobo.pub-anh.lam-moi-isr");
type KhoGlobal = { [KHOA]?: string };

export const HEADER_VE = "x-lam-moi-isr";
export const DUONG_LAM_MOI = "/api/pub-anh/lam-moi-sau-khoi-dong";

/** Sinh vé mới (thay vé cũ nếu có) và cất vào tiến trình. */
export function phatVe(): string {
  const ve = randomBytes(32).toString("base64url");
  (globalThis as KhoGlobal)[KHOA] = ve;
  return ve;
}

/** Đúng vé ⇒ `true` và HUỶ vé (một lần). Sai / không có vé / đã dùng ⇒ `false`. So hằng thời gian. */
export function dungVe(ve: string | null | undefined): boolean {
  const kho = globalThis as KhoGlobal;
  const dang = kho[KHOA];
  if (!dang || !ve) return false;
  const a = Buffer.from(dang);
  const b = Buffer.from(ve);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  delete kho[KHOA];
  return true;
}

/** Có nên tự làm mới lúc khởi động không: chỉ máy chủ production thật (không lúc `next build`, không dev), có thể tắt bằng env. */
export function nenLamMoiKhiKhoiDong(env: Readonly<Record<string, string | undefined>>): boolean {
  return env.NEXT_RUNTIME === "nodejs" && env.NODE_ENV === "production" && env.NEXT_PHASE !== "phase-production-build" && env.LAM_MOI_ISR_KHI_KHOI_DONG !== "false";
}

type GoiFetch = (url: string, init: { method: "POST"; headers: Record<string, string> }) => Promise<{ status: number }>;

/**
 * Gọi route làm mới khi máy chủ đã nghe cổng: thử lại tới `soLan` lần, cách nhau `choMs`. Trả số lần đã gọi (thành công) hoặc `null`
 * (bỏ cuộc — chỉ mất lợi ích làm mới sớm, trang vẫn tự làm mới theo giờ như trước). KHÔNG bao giờ ném lỗi ra ngoài.
 */
export async function goiLamMoi(goi: GoiFetch, cong: string, ve: string, soLan = 120, choMs = 500): Promise<number | null> {
  for (let i = 1; i <= soLan; i++) {
    try {
      const r = await goi(`http://127.0.0.1:${cong}${DUONG_LAM_MOI}`, { method: "POST", headers: { [HEADER_VE]: ve } });
      if (r.status === 204) return i;
      if (r.status === 404) return null; // vé không còn (đã dùng / tiến trình khác) — gọi lại vô ích
    } catch {
      /* máy chủ chưa nghe cổng — thử lại */
    }
    await new Promise((x) => setTimeout(x, choMs));
  }
  return null;
}
