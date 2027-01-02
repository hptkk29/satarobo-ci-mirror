/**
 * Đo lường «Góc gia đình» — một cửa DUY NHẤT gửi sự kiện, tới HAI nơi độc lập nhau:
 *  - bộ đếm bên thứ nhất, ẨN DANH: `POST /api/goc-gia-dinh/su-kien` (bảng `FamilyFunnelEvent`), chỉ gồm tên sự kiện + tính năng.
 *    CHỈ khi khách đã ĐỒNG Ý cookie phân tích (Owner 31/12/2026). Chưa chọn hoặc từ chối ⇒ không gửi, không giữ lại để gửi sau. Đồng ý giữa chừng ⇒ ghi
 *    đúng một lượt xem của trang ĐANG mở rồi đo tiếp từ đó; các bước đã làm trước khi đồng ý mất hẳn;
 *  - GA4 (`gtag` chỉ tồn tại sau khi người dùng đồng ý cookie, và tắt trên trang riêng tư).
 *
 * 🔴 Tham số bị đóng khung bằng KIỂU: không có chỗ cho câu trả lời, kết quả DISC, nhóm tính cách, BMI, số đo, SĐT, tên, tuổi/lớp của bé.
 * Thêm tham số mới là một quyết định về quyền riêng tư — đừng nới thành `Record<string, unknown>`.
 */
import { CONSENT_COOKIE_NAME } from "@/lib/cookie-consent";
import type { NguonQua } from "./hop-dong";

/**
 * Sự kiện TRÌNH DUYỆT được gửi về máy chủ của mình (danh sách trắng của route). Tên cũ dùng lại, KHÔNG tạo tên trùng nghĩa:
 *  - `lead_submit_success` = gift_claim_success · `lead_submit_failure` = gift_claim_failure · `gift_granted` = quà đã cấp (cả đường nhận theo phiên, không có phiếu);
 *  - `consultation_consent` = consultation_opt_in; `family_feature_view` = xem trang của một tính năng.
 */
export const SU_KIEN_TRINH_DUYET = [
  "gift_hub_view",
  "gift_card_click",
  "family_feature_view",
  "experience_start",
  "experience_resume",
  "experience_complete",
  "result_view",
  // `gift_offer_view` = khối mời được dựng trong trang; `gift_preview_view` = khối đó thật sự lọt vào màn hình.
  "gift_offer_view",
  "gift_preview_view",
  "lead_form_open",
  "gift_claim_click",
  "lead_submit_success",
  "lead_submit_failure",
  "consultation_consent",
  "gift_granted",
  "gift_view",
  "game_start",
  "game_complete",
  "external_book_open",
  "course_interest",
  "auth_start",
  // [31/12/2026] Bấm nút dẫn vào Site phụ huynh, cả khách lẫn người đã đăng nhập, mọi lối đăng nhập. `auth_start` chỉ là phần của khách bấm Google / đăng nhập.
  "portal_cta_click",
  // [29/12/2026] Trang giới thiệu Tủ sách / Sức khỏe: đọc tới hết phần review / báo cáo mẫu; đăng nhập xong và được đưa sang module trong Cổng.
  "value_view",
  "module_enter",
] as const;
export type SuKienTrinhDuyet = (typeof SU_KIEN_TRINH_DUYET)[number];

/** Chỉ MÁY CHỦ mới biết chắc ⇒ route từ chối nếu trình duyệt gửi; ghi bằng `ghiSuKienMayChu` (`./server/su-kien-may-chu`). */
export const SU_KIEN_MAY_CHU = [
  "auth_success",
  "auth_failure",
  "account_created",
  "profile_completed",
  "portal_entry",
  // Báo cáo tự suy hai mốc dưới từ `gift_granted` (máy × số bộ khác nhau); tên giữ chỗ cho nơi muốn ghi thẳng.
  "second_gift_claim",
  "all_gifts_claimed",
  "return_visit",
  "trial_registration",
] as const;
export type SuKienMayChu = (typeof SU_KIEN_MAY_CHU)[number];

/**
 * Chỉ đi GA, không về máy chủ:
 *  - `experience_step`: chỗ gọi không cho biết tổng số câu nên không suy được mốc 25/50/75%, gửi từng câu thì ồn;
 *  - `gift_download`: chỉ có ở Cổng phụ huynh (tên miền khác, cookie máy khác) — gửi là sinh thêm một «máy» cho cùng một người.
 */
export const SU_KIEN_CHI_GA = ["experience_step", "gift_download"] as const;
export const TEN_SU_KIEN = [...SU_KIEN_TRINH_DUYET, ...SU_KIEN_CHI_GA, ...SU_KIEN_MAY_CHU] as const;
export type TenSuKien = (typeof TEN_SU_KIEN)[number];

/** `chung` = trang tổng `/goc-gia-dinh`. Kiểu RIÊNG của sự kiện: `NguonQua` (bộ quà) không đổi. */
export const TINH_NANG_SU_KIEN = ["disc", "suc-khoe", "tu-sach", "chung"] as const satisfies readonly (NguonQua | "chung")[];
export type TinhNangSuKien = (typeof TINH_NANG_SU_KIEN)[number];

export const TOI_DA_SU_KIEN_MOT_LO = 10;

export type ThamSoSuKien = {
  tinhNang: TinhNangSuKien;
  /** Số thứ tự bước/màn (không phải nội dung trả lời). */
  buoc?: number;
  /** Mã món quà trong catalog. */
  monQua?: string;
  /** Mã công cụ/trò chơi, vd `giac-ngu`, `robot-nang-luong`. */
  congCu?: string;
};

type CuaSo = Window & { gtag?: (...a: unknown[]) => void };

const MA_AN_TOAN = /^[a-z0-9-]{1,40}$/;

/**
 * Lựa chọn cookie phân tích: true / false / null = chưa chọn. MỘT hàm cho cả trình duyệt (`document.cookie`) và máy chủ (header `cookie`), để hai bên
 * không hiểu khác nhau. Cookie do `writeConsent` ghi. Hỏng ⇒ null.
 */
export function docDongYPhanTich(chuoiCookie: string | null): boolean | null {
  const m = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE_NAME}=([^;]*)`).exec(chuoiCookie ?? "");
  if (!m) return null;
  try {
    const v = (JSON.parse(decodeURIComponent(m[1]!)) as { analytics?: unknown } | null)?.analytics;
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
}

/**
 * Hàng chờ gửi: gom sự kiện cùng nhịp thành MỘT lời gọi và chỉ có một lời gọi đang bay. Máy vừa đồng ý, chưa có cookie máy: hai lời gọi song song sẽ
 * được cấp HAI mã máy và khách lần đầu bị đếm thành nhiều máy — đúng nhóm khách cần đo nhất.
 */
let hang: { ten: SuKienTrinhDuyet; tinhNang: TinhNangSuKien }[] = [];
let dangBay = false;
let daHen = false;
let daNgheRoiTrang = false;

async function xaHang(): Promise<void> {
  // Hỏi lại lúc GỬI: khách có thể vừa rút đồng ý khi sự kiện còn nằm chờ.
  if (docDongYPhanTich(document.cookie) !== true) hang = [];
  if (hang.length === 0) return;
  const lo = hang.slice(0, TOI_DA_SU_KIEN_MOT_LO);
  hang = hang.slice(TOI_DA_SU_KIEN_MOT_LO);
  dangBay = true;
  try {
    await fetch("/api/goc-gia-dinh/su-kien", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ds: lo }),
      keepalive: true,
    });
  } catch {
    /* mất mạng thì bỏ lô này, không gửi lại */
  }
  dangBay = false;
  if (hang.length > 0) void xaHang();
}

function xepHang(ten: SuKienTrinhDuyet, tinhNang: TinhNangSuKien): void {
  hang.push({ ten, tinhNang });
  if (!daNgheRoiTrang) {
    daNgheRoiTrang = true;
    // Rời trang (vd vừa nhận quà là chuyển trang) ⇒ không chờ lời gọi trước nữa.
    window.addEventListener("pagehide", () => void xaHang());
  }
  if (dangBay || daHen) return;
  daHen = true;
  queueMicrotask(() => {
    daHen = false;
    void xaHang();
  });
}

/** Lượt xem của trang đang mở khi khách chưa đồng ý: chỉ nằm trong biến, chưa đi đâu. */
let xemDangCho: { ten: TenSuKien; tinhNang: TinhNangSuKien; duong: string } | null = null;
let daNgheDongY = false;

function khiDoiLuaChon(): void {
  const x = xemDangCho;
  if (!x || docDongYPhanTich(document.cookie) !== true) return;
  xemDangCho = null;
  if (x.duong === window.location.pathname) ghiSuKien(x.ten, { tinhNang: x.tinhNang });
}

export function ghiSuKien(ten: TenSuKien, p: ThamSoSuKien): void {
  if (typeof window === "undefined") return;
  if (docDongYPhanTich(document.cookie) !== true) {
    if (ten !== "gift_hub_view" && ten !== "family_feature_view") return;
    xemDangCho = { ten, tinhNang: p.tinhNang, duong: window.location.pathname };
    if (!daNgheDongY) {
      daNgheDongY = true;
      window.addEventListener("consent-change", khiDoiLuaChon);
    }
    return;
  }
  if ((SU_KIEN_TRINH_DUYET as readonly string[]).includes(ten)) xepHang(ten as SuKienTrinhDuyet, p.tinhNang);
  const gtag = (window as CuaSo).gtag;
  if (typeof gtag !== "function") return;
  // Dựng lại từng khoá: đối tượng truyền vào có mang thêm trường lạ (ép kiểu) cũng không rơi xuống GA.
  const goi: Record<string, string | number> = { feature: p.tinhNang };
  if (typeof p.buoc === "number" && Number.isInteger(p.buoc) && p.buoc >= 0 && p.buoc <= 500) goi.step = p.buoc;
  if (p.monQua && MA_AN_TOAN.test(p.monQua)) goi.gift_id = p.monQua;
  if (p.congCu && MA_AN_TOAN.test(p.congCu)) goi.tool_id = p.congCu;
  try {
    gtag("event", ten, goi);
  } catch {
    /* đo lường không bao giờ được làm hỏng luồng của phụ huynh */
  }
}
