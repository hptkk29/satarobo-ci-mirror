// app/(portal)/portal/hoc-online/chung-nhan/page.tsx — W8-3 chứng nhận Online của CON ĐANG CHỌN (tải PDF qua route sẵn có `/api/elearning/online/chung-nhan/[code]/pdf`).
// Chỉ chứng nhận của con (lõi lọc theo `studentId` đã kiểm sở hữu); con khác ⇒ không bao giờ có trong danh sách. Route PDF tự kiểm lại chủ sở hữu theo mã.
import { notFound } from "next/navigation";
import { isElearningEnabled } from "@/lib/flags";
import { vaoHocOnline } from "@/lib/portal/hoc-online";
import { dungChungNhanView } from "@/lib/portal/hoc-online-thuan";
import { DanhSachChungNhan } from "./_components/danh-sach-chung-nhan";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Chứng nhận học online | Sata Robo",
  robots: { index: false },
};

export default async function ChungNhanOnlinePage() {
  const hv = await vaoHocOnline();
  const ds = await hv.chungNhan();
  if (ds === null) notFound(); // sai phụ huynh
  // Route PDF bị cổng bởi cờ CHUNG `ELEARNING_ENABLED` (`chanApiKhiTat`), KHÁC cờ Online ⇒ cờ chung tắt thì nút tải sẽ 404: nói thật thay vì dẫn vào chỗ chết.
  return <DanhSachChungNhan tenCon={hv.tenCon} ds={ds.map(dungChungNhanView)} taiDuoc={isElearningEnabled()} />;
}
