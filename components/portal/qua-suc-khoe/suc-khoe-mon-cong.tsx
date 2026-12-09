/**
 * Kho quà Cổng PH — năm món của bộ «Con lớn lên mỗi ngày» (HF6 W2). Dựng bằng MỘT bản thuần dùng chung với Public (`mon-thuan`): chỉ props,
 * KHÔNG đọc cookie/bộ nhớ trình duyệt, không có dấu «Hợp tuổi bé» (dấu đó đọc dữ liệu công cụ Public trên máy). Tài liệu giữ nguyên chữ,
 * số liệu, cảnh báo y tế; CSS in (A4, thước 10 cm) nằm ở `suc-khoe-qua-cong.css`, KHÔNG còn ở Public.
 * Khoá = `MonQua.id` trong `BO_QUA_SUC_KHOE`. Không thêm/bớt món ở đây: thêm món = sửa catalog + renderer + test ở Public trước.
 */
import type { ComponentType, ReactNode } from "react";
import { BangThoiQuen, BoTheHoatDong, CamNang, Lich30Ngay, ThuocDo } from "@/components/public/goc-gia-dinh/qua/suc-khoe/mon-thuan";
import { NutInSucKhoe } from "./nut-in";
import "./suc-khoe-qua-cong.css";

export const MON_SUC_KHOE_CONG: Readonly<Record<string, ComponentType>> = {
  "bang-thoi-quen": BangThoiQuen,
  "lich-30-ngay": Lich30Ngay,
  "the-hoat-dong": BoTheHoatDong,
  "thuoc-do": ThuocDo,
  "cam-nang-thoi-quen": CamNang,
};

/** Khung bọc mọi món Sức khỏe trong kho quà: cho CSS cổng một phạm vi riêng (không dùng `.page` của Public). */
export function KhungSucKhoeCong({ children }: { children: ReactNode }) {
  return (
    <div className="skq-cong">
      <NutInSucKhoe />
      {children}
    </div>
  );
}

/** Dựng một món theo id; id lạ ⇒ `null` (nơi gọi quyết định 404). */
export function MonSucKhoeCong({ id }: { id: string }) {
  const Mon = MON_SUC_KHOE_CONG[id];
  if (!Mon) return null;
  return (
    <KhungSucKhoeCong>
      <Mon />
    </KhungSucKhoeCong>
  );
}
