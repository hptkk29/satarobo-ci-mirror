import { StatusPill } from "@/components/admin/ui/status-pill";
import { NHAN_LOAI_CASE, type LoaiCase } from "@/lib/hoc-bu/loai-bu-vuot";

// Nhãn "Học bù" / "Học vượt" / "Bù + vượt" (case trộn) dùng chung cho bảng Cần bù, danh sách case và chi tiết case (17/11/2026). Màu + CHỮ (không chỉ màu) để đọc được cả khi in / người mù màu.
export function NhanLoai({ loai }: { loai: LoaiCase }) {
  return <StatusPill tone={loai === "BU" ? "muted" : "info"}>{NHAN_LOAI_CASE[loai]}</StatusPill>;
}
