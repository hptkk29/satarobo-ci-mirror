// app/(portal)/portal/hoc-online/[courseId]/page.tsx — W8-2 «Mục lục khoá» của con đang chọn: tiến độ từng bài, bài nào mở được, «Tiếp tục học».
// `courseId` từ URL (được phép); `studentId` CHỈ từ phiên. Khoá không thuộc con / chưa cấp quyền / chưa phát hành / sai phụ huynh ⇒ 404 (không phân biệt).
// Khoá hết hạn ⇒ vẫn xem được tiến độ (D23) nhưng KHÔNG bài nào mở; thu hồi ⇒ màn chặn.
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { vaoHocOnline } from "@/lib/portal/hoc-online";
import { chonBaiTiepTuc, xuLyMaLoi } from "@/lib/portal/hoc-online-thuan";
import { MucLuc } from "./_components/muc-luc";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Khoá học online | Sata Robo",
  robots: { index: false },
};

const idKhoa = z.string().trim().min(1).max(100);

export default async function MucLucKhoaPage({ params }: { params: Promise<{ courseId: string }> }) {
  const hv = await vaoHocOnline();
  const p = idKhoa.safeParse((await params).courseId);
  if (!p.success) notFound();
  const courseId = p.data;

  const [mucLuc, khoa] = await Promise.all([hv.mucLuc(courseId), hv.khoaCuaCon()]);
  if (!mucLuc.ok) {
    // «Con không có quyền khoá này» ≡ «khoá không tồn tại»: không để thăm dò mã khoá qua URL.
    if (mucLuc.ma === "KHONG_CO_QUYEN") notFound();
    const x = xuLyMaLoi(mucLuc.ma);
    if (x.loai === "khong-thay") notFound();
    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3" data-testid="muc-luc-chan">
        <h1 className="font-display text-[24px] font-extrabold">Chưa mở được khoá này</h1>
        <p className="m-0 text-[15px] leading-6">{x.thongBao}</p>
        <Link href="/portal/hoc-online" className="inline-flex min-h-11 w-fit items-center rounded-xl border border-border bg-card px-4 text-sm font-bold no-underline hover:bg-muted">
          Về danh sách khoá
        </Link>
      </div>
    );
  }
  if (khoa === null) notFound();

  const tenKhoa = khoa.find((k) => k.courseId === courseId)?.name ?? "Khoá học online";
  const tiep = mucLuc.hetHan ? null : chonBaiTiepTuc(mucLuc.bai);
  return (
    <MucLuc
      courseId={courseId}
      tenKhoa={tenKhoa}
      tenCon={hv.tenCon}
      hetHan={mucLuc.hetHan}
      tienDo={mucLuc.tienDo}
      bai={mucLuc.bai}
      tiepTuc={tiep ? { stableId: tiep.stableId, dangHoc: tiep.trangThai === "IN_PROGRESS" } : null}
    />
  );
}
