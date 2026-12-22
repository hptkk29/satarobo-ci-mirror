// app/(portal)/portal/hoc-online/page.tsx — «Khoá online của con» (W8-1). Danh sách khoá + hạn + tiến độ của CON ĐANG CHỌN.
// `studentId`/`parentUserId` chỉ từ phiên (vaoHocOnline); con khác ⇒ không bao giờ có trong kết quả (hàm lõi lọc theo `studentId` đã kiểm sở hữu). Cờ tắt ⇒ 404.
import { notFound } from "next/navigation";
import { vaoHocOnline } from "@/lib/portal/hoc-online";
import { dungKhoaView } from "@/lib/portal/hoc-online-thuan";
import { DanhSachKhoa } from "./_components/danh-sach-khoa";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Khoá học online | Sata Robo",
  robots: { index: false },
};

export default async function HocOnlinePage() {
  const hv = await vaoHocOnline();
  const khoa = await hv.khoaCuaCon();
  if (khoa === null) notFound(); // sai phụ huynh (không phân biệt «không có» với «không phải của bạn»)
  return <DanhSachKhoa tenCon={hv.tenCon} soCon={hv.soCon} khoa={khoa.map(dungKhoaView)} />;
}
