"use client";
/**
 * PHÍA TRÌNH DUYỆT của «người này đã cho gì» — W1/W3/W4/W5 import từ đây, KHÔNG tự gọi fetch/đoán cookie.
 *
 *   const { nguoiDung, dangTai, taiLai } = useNguoiDung();
 *   nguoiDung.daCoSdt   ⇒ ẩn phiếu SĐT, hiện nút «Nhận …» + `VAN_BAN_NHAN_THEO_PHIEN.xuLy`, bấm ⇒ `nhanQuyenLoiTheoPhien(loai)`
 *   !nguoiDung.daCoSdt  ⇒ phiếu SĐT hiện có (`khoi-nhan-qua.tsx`), giữ nguyên mô hình đồng ý của từng công cụ
 *   Email nhận tài liệu: sau khi nhận (thẻ `sr_qua` đã có bộ) dùng khối gửi email hiện có (`/api/goc-gia-dinh/gui-tai-lieu`) — không đổi.
 *
 * Đang tải / lỗi mạng ⇒ {@link NGUOI_DUNG_TRONG} (an toàn: hỏi SĐT như cũ). KHÔNG ghi gì vào localStorage hay URL; đo lường chỉ có tên mốc + tên bộ quà (`ghiSuKien`).
 */
import { useCallback, useEffect, useState } from "react";
import type { NguonQua } from "./hop-dong";
import { ghiSuKien } from "./su-kien";
import { NGUOI_DUNG_TRONG, type NguoiDung, type PhanHoiNhanTheoPhien } from "./phien-nguoi-dung-hop-dong";

/** Đường dẫn TƯƠNG ĐỐI viết thẳng (lưới [BM-NGUON-03] soi chuỗi này); bằng `DUONG_DAN_API_PHIEN` (test khoá). */
const API_PHIEN = "/api/goc-gia-dinh/phien";

function laNguoiDung(v: unknown): v is NguoiDung {
  const o = v as Partial<NguoiDung> | null;
  return !!o && typeof o.daCoSdt === "boolean" && typeof o.daNhanQuyenLoi === "boolean" && Array.isArray(o.boQuaDaNhan);
}

/** Một lượt đọc. Không ném: lỗi ⇒ {@link NGUOI_DUNG_TRONG}. */
export async function docNguoiDungTuMayChu(signal?: AbortSignal): Promise<NguoiDung> {
  try {
    const r = await fetch(API_PHIEN, { method: "GET", credentials: "same-origin", cache: "no-store", signal });
    if (!r.ok) return { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] };
    const j: unknown = await r.json();
    return laNguoiDung(j) ? j : { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] };
  } catch {
    return { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] };
  }
}

export function useNguoiDung(): { nguoiDung: NguoiDung; dangTai: boolean; taiLai: () => Promise<NguoiDung> } {
  const [nguoiDung, datNguoiDung] = useState<NguoiDung>(() => ({ ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] }));
  const [dangTai, datDangTai] = useState(true);
  const taiLai = useCallback(async () => {
    const n = await docNguoiDungTuMayChu();
    datNguoiDung(n);
    datDangTai(false);
    return n;
  }, []);
  useEffect(() => {
    const ac = new AbortController();
    void docNguoiDungTuMayChu(ac.signal).then((n) => {
      if (ac.signal.aborted) return;
      datNguoiDung(n);
      datDangTai(false);
    });
    return () => ac.abort();
  }, []);
  return { nguoiDung, dangTai, taiLai };
}

/**
 * «Nhận quyền lợi» bằng phiên đã có (KHÔNG gửi SĐT). `ma: "CHUA_CO_PHIEN"` ⇒ hiện phiếu SĐT. Chỉ `ok:true` mới được nói «đã nhận».
 */
export async function nhanQuyenLoiTheoPhien(loai: NguonQua): Promise<PhanHoiNhanTheoPhien> {
  // Người đã để lại số từ trước nhận bộ thứ hai, thứ ba bằng đường này (không qua phiếu): không đếm ở đây thì «nhận đủ ba bộ» luôn thiếu.
  ghiSuKien("gift_claim_click", { tinhNang: loai });
  try {
    const r = await fetch(API_PHIEN, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ loai }),
    });
    // 404 = tính năng / bộ quà đang tắt: không phải lỗi tạm, bấm lại không giúp gì.
    if (r.status === 404) return { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Bộ quà này đang tạm ngừng. Ba mẹ quay lại sau nhé.", thuLaiDuoc: false };
    const j = (await r.json().catch(() => null)) as PhanHoiNhanTheoPhien | null;
    if (j && typeof j.ok === "boolean") {
      if (j.ok) ghiSuKien("gift_granted", { tinhNang: loai });
      return j;
    }
    return { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Hệ thống đang bận, chưa ghi nhận được. Ba mẹ thử lại giúp Sata Robo nhé.", thuLaiDuoc: true };
  } catch {
    return { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Chưa kết nối được. Ba mẹ kiểm tra mạng rồi thử lại nhé.", thuLaiDuoc: true };
  }
}
