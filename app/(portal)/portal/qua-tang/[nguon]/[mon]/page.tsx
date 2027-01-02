/**
 * TRANG CHI TIẾT MÓN QUÀ trong Cổng PH `/portal/qua-tang/<nguon>/<mon>` (HF6 W5, §2). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts`.
 *  - Cổng: `yeuCauPhienMienPhi` (auth() + vai quan hệ PARENT; cờ tính năng của bộ tắt ⇒ 404); layout `qua-tang/layout.tsx` chặn chế độ học sinh.
 *  - Bộ/món lạ, món chưa bật trong mã hoặc bị quản trị gỡ ⇒ 404.
 *  - Chưa có quyền bộ ⇒ hướng dẫn nhận quà (KHÔNG dựng nội dung, không màn rỗng).
 *  - Có quyền ⇒ màn của bộ (nhận `quyen` qua props: xem/tải) hoặc tạm renderer công khai (chỉ xem); món trong `MON_CAN_MAN_CONG` chưa có màn
 *    cổng ⇒ báo «đang chuyển vào cổng».
 * In: lối về + tiêu đề `print:hidden`; khung in A4 và việc ẩn khung Cổng do CSS in (có phạm vi) của từng bộ lo.
 * Trang động + noindex; không có `studentId` hay dữ liệu cá nhân trên URL.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { yeuCauPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { DUONG_KHO_QUA, duongMonKho, duongXacMinhSdt, quyenMon } from "@/lib/portal/kho-qua/hop-dong";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { CO_TINH_NANG_QUA, boQuaTrongKho, docQuyenKhoQua } from "@/lib/portal/kho-qua/quyen";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { duongPhieuNhanQua } from "@/lib/portal/kho-qua/duong-nhan";
import { nguonTaiMon } from "@/lib/portal/kho-qua/tai";
import { manMonKho } from "@/components/portal/kho-qua/registry";
import { HuongDanNhanQua } from "@/components/portal/kho-qua/kho-qua";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quà của gia đình | Sata Robo", robots: { index: false, follow: false } };

export default async function MonQuaCongPage({ params }: { params: Promise<{ nguon: string; mon: string }> }) {
  const p = await params;
  const nguon = NGUON_QUA.find((n) => n === p.nguon);
  if (!nguon) notFound();
  const { userId } = await yeuCauPhienMienPhi(CO_TINH_NANG_QUA[nguon]());

  const bo = await boQuaTrongKho();
  const boCuaNguon = bo[nguon];
  const mon = boCuaNguon?.mon.find((m) => m.id === p.mon);
  const man = mon ? manMonKho(nguon, mon.id) : null;
  if (!boCuaNguon || !mon || !man) notFound();

  const quyenKho = await docQuyenKhoQua(userId, bo);
  const quyen = quyenMon(quyenKho, nguon, mon.id, nguonTaiMon(nguon, mon.id) !== null);

  let noiDung: React.ReactNode;
  if (!quyen) {
    const moi = (await boQuaDeMoiVaCapMoi(nguon).catch(() => null)) !== null;
    const duongNhan = moi ? duongPhieuNhanQua((await headers()).get("host"), nguon) : null;
    noiDung = (
      <HuongDanNhanQua
        nguon={nguon}
        duongNhan={duongNhan}
        daXacMinhSdt={quyenKho.daXacMinhSdt}
        duongXacMinh={duongXacMinhSdt(isGocGiaDinhV2Enabled(), duongMonKho(nguon, mon.id))}
      />
    );
  } else if (man.loai === "cong") {
    noiDung = <man.R nguon={nguon} mon={mon} quyen={quyen} />;
  } else if (man.loai === "cong-khai") {
    noiDung = (
      <div className={`ggd-vung-in ${LOP_GGD2}`}>
        <man.R mon={mon} />
      </div>
    );
  } else {
    noiDung = (
      <p className="rounded-2xl border border-dashed border-border px-4 py-3 text-sm leading-[22px]" data-testid="kho-qua-dang-chuyen">
        Món này đang được chuyển vào Cổng phụ huynh. Ba mẹ quay lại sau ít phút, hoặc mở các món khác của bộ quà trong kho.
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-4" data-testid="kho-qua-chi-tiet">
      <Link
        href={DUONG_KHO_QUA}
        className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline print:hidden"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Kho quà
      </Link>
      <header className="flex flex-col gap-1 print:hidden">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-ink-muted)]">{boCuaNguon.ten}</span>
        <h1 className="font-display text-[22px] font-extrabold leading-7">{mon.ten}</h1>
        <p className="text-sm leading-[22px] text-[var(--sr-ink-muted)]">
          {mon.moTa} · {mon.quyMo}
        </p>
      </header>
      {noiDung}
    </div>
  );
}
