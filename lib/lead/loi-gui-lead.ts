/**
 * Thông điệp lỗi khi trình duyệt gửi phiếu tới `POST /api/leads` (QA TEST 06/12: form hiện nguyên «Failed to fetch» /
 * «Gửi thất bạiFailed to fetch» cho phụ huynh).
 *
 * Phân loại theo NGUỒN lỗi, KHÔNG theo chữ của lỗi (chữ lỗi mạng mỗi trình duyệt một kiểu: Chrome «Failed to fetch»,
 * Safari «Load failed», Firefox «NetworkError when attempting to fetch resource.»):
 * - Máy chủ trả JSON có `error` ⇒ `LoiMayChuLead` ⇒ đổi sang câu dễ hiểu theo bảng dưới (chuỗi lạ ⇒ câu chung, không lộ chữ nội bộ).
 * - Thân trả về không đọc được JSON (vd trang 502 HTML của cổng) ⇒ `LoiMayChuLead` không mã ⇒ câu chung.
 * - Mọi lỗi khác (fetch bị từ chối: mất mạng, bị chặn, huỷ) ⇒ câu lỗi kết nối.
 * Chỉ đổi CHỮ hiển thị: không đụng payload, consent, chống gửi đôi hay dữ liệu đã nhập (form giữ nguyên giá trị khi lỗi).
 */

/** Lỗi do máy chủ trả về (hoặc thân phản hồi không phải JSON). `ma` = chuỗi `error` máy chủ gửi, rỗng nếu không có. */
export class LoiMayChuLead extends Error {
  readonly ma: string;
  constructor(ma: string) {
    super(ma || "phan-hoi-khong-hop-le");
    this.name = "LoiMayChuLead";
    this.ma = ma;
  }
}

export const THONG_DIEP_LOI_KET_NOI = "Chưa gửi được do kết nối mạng bị gián đoạn. Thông tin vừa nhập vẫn được giữ nguyên, vui lòng kiểm tra mạng rồi bấm gửi lại.";
export const THONG_DIEP_LOI_HE_THONG = "Hệ thống tạm thời chưa nhận được thông tin. Thông tin vừa nhập vẫn được giữ nguyên, vui lòng thử lại sau ít phút.";

/** Chuỗi `error` mà `app/api/leads/route.ts` trả ⇒ câu cho người dùng. Không có trong bảng ⇒ `THONG_DIEP_LOI_HE_THONG`. */
const THONG_DIEP_THEO_MA: Readonly<Record<string, string>> = {
  "Dữ liệu không hợp lệ": "Thông tin chưa hợp lệ. Vui lòng kiểm tra lại các ô rồi bấm gửi lại.",
  "Quá nhiều request, vui lòng thử lại sau 1 phút": "Hệ thống đang nhận quá nhiều lượt gửi. Vui lòng đợi khoảng 1 phút rồi bấm gửi lại.",
};

/** Đọc phản hồi `/api/leads`: ném `LoiMayChuLead` khi không thành công; trả về bình thường khi `{ ok: true }`. */
export async function kiemPhanHoiLead(res: Response): Promise<void> {
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new LoiMayChuLead("");
  }
  const j = (json && typeof json === "object" ? json : {}) as { ok?: unknown; error?: unknown };
  if (!res.ok || !j.ok) throw new LoiMayChuLead(typeof j.error === "string" ? j.error : "");
}

/** Câu hiển thị cho người dùng từ một lỗi bắt được quanh `fetch("/api/leads")` + `kiemPhanHoiLead`. */
export function thongDiepLoiGuiLead(err: unknown): string {
  if (err instanceof LoiMayChuLead) return THONG_DIEP_THEO_MA[err.ma] ?? THONG_DIEP_LOI_HE_THONG;
  return THONG_DIEP_LOI_KET_NOI;
}
