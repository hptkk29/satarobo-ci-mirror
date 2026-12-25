// app/(portal)/portal/hoc-online/[courseId]/ket-qua/page.tsx — W8-3 kết quả + lịch sử các lượt của con ở một khoá (D23).
// Quyết định «được thấy gì» nằm ở LÕI (`docKetQuaCacLuot` → `kiemTraXemLichSuChoPhuHuynh`): hết hạn ⇒ vẫn xem lịch sử; bài khoá xem lại ⇒ CHỈ điểm + đạt/không.
// Trang chỉ chuyển đúng thứ lõi trả. `studentId` từ phiên; khoá không phải của con ⇒ 404.
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { vaoHocOnline } from "@/lib/portal/hoc-online";
import { dungKetQuaBai, laBaiDanhGia, xuLyMaLoi } from "@/lib/portal/hoc-online-thuan";
import { KetQuaKhoa } from "./_components/ket-qua-khoa";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Kết quả học online | Sata Robo",
  robots: { index: false },
};

const idKhoa = z.string().trim().min(1).max(100);

export default async function KetQuaKhoaPage({ params }: { params: Promise<{ courseId: string }> }) {
  const hv = await vaoHocOnline();
  const p = idKhoa.safeParse((await params).courseId);
  if (!p.success) notFound();
  const courseId = p.data;

  const [mucLuc, khoa] = await Promise.all([hv.mucLuc(courseId), hv.khoaCuaCon()]);
  if (!mucLuc.ok) {
    if (mucLuc.ma === "KHONG_CO_QUYEN") notFound(); // không để thăm dò mã khoá qua URL
    const x = xuLyMaLoi(mucLuc.ma);
    if (x.loai === "khong-thay") notFound();
    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3" data-testid="ket-qua-chan">
        <h1 className="font-display text-[24px] font-extrabold">Chưa xem được kết quả khoá này</h1>
        <p className="m-0 text-[15px] leading-6">{x.thongBao}</p>
        <Link href="/portal/hoc-online" className="inline-flex min-h-11 w-fit items-center rounded-xl border border-border bg-card px-4 text-sm font-bold no-underline hover:bg-muted">
          Về danh sách khoá
        </Link>
      </div>
    );
  }
  if (khoa === null) notFound();

  const tenKhoa = khoa.find((k) => k.courseId === courseId)?.name ?? "Khoá học online";
  // Mỗi bài một lượt đọc; một bài lỗi KHÔNG làm sập cả trang (⇒ «chưa xem được» riêng bài đó, đóng — không mở thêm gì).
  const bai = await Promise.all(
    mucLuc.bai
      .filter((b) => laBaiDanhGia(b.kind))
      .map(async (b) => dungKetQuaBai(b, await hv.ketQuaCacLuot(courseId, b.stableId).catch(() => ({ ok: false as const, ma: "LOI_HE_THONG" })))),
  );
  return <KetQuaKhoa courseId={courseId} tenKhoa={tenKhoa} tenCon={hv.tenCon} hetHan={mucLuc.hetHan} bai={bai} />;
}
