/**
 * Phân loại lỗi phát video bài học Online (P1 UAT 16/12/2026: bucket chưa cấu hình mà màn vẫn bảo ba mẹ «kiểm tra mạng», và trình phát xin lại route 7 lần).
 *
 * Khi thẻ `<video>` báo lỗi, trình phát hỏi lại route `/api/portal/hoc-online/video` với `redirect: "manual"`:
 *  · route vẫn chuyển hướng (URL ký mới) ⇒ lỗi thường là URL ký hết hạn ⇒ THỬ LẠI (giới hạn số lần);
 *  · route 503 ⇒ kho video phía hệ thống chưa sẵn sàng ⇒ DỪNG, nói rõ lỗi hệ thống — KHÔNG bảo kiểm tra mạng;
 *  · route 404 / 400 / 401 / 403 ⇒ không còn quyền xem / bài đã đổi ⇒ DỪNG, bảo tải lại trang;
 *  · route khác (5xx) ⇒ lỗi hệ thống ⇒ DỪNG;
 *  · gọi route hỏng (fetch ném) hoặc trình duyệt báo ngoại tuyến ⇒ MỚI là lỗi mạng.
 * Thuần — có ca test riêng.
 */
export type KetQuaHoiRoute = { loai: "chuyen-huong" } | { loai: "ma"; status: number } | { loai: "mang-loi" };

export type QuyetDinhLoiVideo = { thuLai: true } | { thuLai: false; thongBao: string };

export const CAU_LOI_VIDEO = {
  MANG: "Không tải được video — có vẻ kết nối mạng đang gián đoạn. Ba mẹ kiểm tra mạng rồi tải lại trang.",
  KHO: "Video tạm thời chưa phát được do sự cố phía hệ thống của trung tâm (không phải do mạng của ba mẹ). Ba mẹ thử lại sau ít phút; nếu vẫn vậy, xin liên hệ trung tâm.",
  KHONG_CON_QUYEN: "Video này hiện không xem được (bài học hoặc quyền học vừa thay đổi). Ba mẹ tải lại trang; nếu vẫn vậy, xin liên hệ trung tâm.",
  HET_LUOT: "Video không phát được sau nhiều lần thử. Có thể tệp video đang lỗi phía hệ thống — ba mẹ thử lại sau ít phút; nếu vẫn vậy, xin liên hệ trung tâm.",
} as const;

export function quyetDinhLoiVideo(input: { route: KetQuaHoiRoute; online: boolean; soLanDaThu: number; toiDa: number }): QuyetDinhLoiVideo {
  if (input.route.loai === "mang-loi" || !input.online) return { thuLai: false, thongBao: CAU_LOI_VIDEO.MANG };
  if (input.route.loai === "ma") {
    const s = input.route.status;
    if (s === 503) return { thuLai: false, thongBao: CAU_LOI_VIDEO.KHO };
    if (s >= 400 && s < 500) return { thuLai: false, thongBao: CAU_LOI_VIDEO.KHONG_CON_QUYEN };
    if (s >= 500) return { thuLai: false, thongBao: CAU_LOI_VIDEO.KHO };
    // 2xx (route không chuyển hướng) — bất thường: coi như hệ thống, không thử vô hạn.
    return { thuLai: false, thongBao: CAU_LOI_VIDEO.KHO };
  }
  // Route vẫn cấp URL ký mới ⇒ thử lại tới trần; quá trần ⇒ lỗi tệp / kho, không phải mạng (đã hỏi route thành công).
  if (input.soLanDaThu >= input.toiDa) return { thuLai: false, thongBao: CAU_LOI_VIDEO.HET_LUOT };
  return { thuLai: true };
}

/** Hỏi route video không theo chuyển hướng. `opaqueredirect` = route đã cấp URL ký (302) — trình duyệt không cho đọc đích. */
export async function hoiRouteVideo(url: string): Promise<KetQuaHoiRoute> {
  try {
    const r = await fetch(url, { method: "GET", redirect: "manual", cache: "no-store", credentials: "same-origin" });
    if (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400)) return { loai: "chuyen-huong" };
    return { loai: "ma", status: r.status };
  } catch {
    return { loai: "mang-loi" };
  }
}
