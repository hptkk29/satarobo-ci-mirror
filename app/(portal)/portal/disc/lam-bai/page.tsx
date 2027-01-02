// app/(portal)/portal/disc/lam-bai/page.tsx — «Làm bài» của SỔ GIA ĐÌNH: chọn người + ai trả lời → làm bài → kết quả.
//
// Chỉ PARENT, cờ `DISC_ENABLED` bật (tắt ⇒ 404). `userId` từ PHIÊN. `?nguoi=`/`?cach=` chỉ là GỢI Ý chọn sẵn và luôn được đối chiếu với sổ của chính người đăng nhập
// (mã lạ ⇒ bỏ qua). Quyền với thành viên + bộ đề được định tuyến lại Ở SERVER ở từng action — không tin giá trị trên URL.
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { DiscNav, TieuDeDisc } from "@/components/disc-portal/so/chung";
import { ManLamBai, type NguoiLamBaiVM } from "@/components/disc-portal/so/man-lam-bai";
import { TaoSo } from "@/components/disc-portal/so/tao-so";
import { cachLamKhaDung, tuoiTuNamSinh } from "@/lib/disc/so-gia-dinh/dinh-tuyen-bai";
import { dungLichSu, dungTheThanhVien } from "@/lib/disc/so-gia-dinh/man-hinh";
import { napMan, soHocVienCua } from "@/lib/disc/so-gia-dinh/nap-man";
import { docBaiCuaBe } from "@/lib/disc/so-gia-dinh/che-do-be";
import { docHieuNhau } from "@/lib/disc/so-gia-dinh/doc";
import { PHIEN_BAN_LUU_CAU_TRONG_SO } from "@/lib/disc/so-gia-dinh/dong-y-luu-cau";
import { isDiscGiaDinhV3Enabled } from "@/lib/flags";
import { ngayVN } from "@/lib/disc/so-gia-dinh/kieu";

import { manKhoaBe } from "../_lib/man-khoa-be";
import { yeuCauPhienDisc } from "../_lib/phien-disc";

export const dynamic = "force-dynamic";
export const metadata = { title: "Làm bài DISC | Sata Robo", robots: { index: false } };

export default async function LamBaiDiscPage({ searchParams }: { searchParams: Promise<{ nguoi?: string; cach?: string; mo?: string; choChon?: string }> }) {
  const cuaBe = await manKhoaBe();
  if (cuaBe) return cuaBe;
  const { userId } = await yeuCauPhienDisc();
  const sp = await searchParams;
  const bayGio = new Date();
  const nap = await napMan(userId, bayGio);

  if (!nap) {
    const [session, soHv] = await Promise.all([auth(), soHocVienCua(userId)]);
    return (
      <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-5">
        <TaoSo tenGoiY={(session?.user?.name ?? "").trim().slice(0, 30)} soHocVien={soHv} />
      </div>
    );
  }
  const { so, dv } = nap;
  if (so.thanhVien.length === 0) redirect("/portal/disc?muc=thanh-vien");

  const { the } = dungTheThanhVien(dv);
  const namNay = Number(ngayVN(bayGio).slice(0, 4));

  const nguoi: NguoiLamBaiVM[] = so.thanhVien.map((tv, i) => {
    const k = cachLamKhaDung({ vaiTro: tv.vaiTro, lop: tv.lop, tuoi: tuoiTuNamSinh(tv.namSinh, namNay) });
    const t = the[i]!;
    const cachNhap = dv.dangNhap.get(tv.id)?.cach ?? [];
    return {
      id: tv.id,
      ten: tv.ten,
      chu: t.chu,
      phu: t.phu,
      nhanTrangThai: t.nhanTrangThai,
      chinh: t.chinh,
      tuLam: k.tuLam.duoc ? { duoc: true, boDe: k.tuLam.boDe } : { duoc: false, lyDo: k.tuLam.lyDo },
      gocNhin: k.gocNhin.duoc ? { duoc: true, boDe: k.gocNhin.boDe } : { duoc: false, lyDo: k.gocNhin.lyDo },
      coNhap: { TU_LAM: cachNhap.includes("TU_LAM"), GOC_NHIN: cachNhap.includes("GOC_NHIN") },
      lichSu: dungLichSu(so.bai.filter((b) => b.thanhVienId === tv.id)),
      soChuaRo: so.chuaRo.filter((b) => b.thanhVienId === tv.id).length,
    };
  });

  const chonId = nguoi.find((n) => n.id === sp.nguoi)?.id ?? null;
  const bat = isDiscGiaDinhV3Enabled();
  const moNgay = bat && sp.mo === "1" && chonId !== null;
  const chonN = nguoi.find((n) => n.id === chonId);
  // Vào thẳng câu 1: tự làm nếu được, không thì ba mẹ trả lời theo góc nhìn (bé mầm non).
  const macDinh = moNgay && chonN ? (chonN.tuLam.duoc ? "TU_LAM" : chonN.gocNhin.duoc ? "GOC_NHIN" : null) : null;
  const chonCach = sp.cach === "TU_LAM" || sp.cach === "GOC_NHIN" ? sp.cach : macDinh;
  const v3 = bat ? { moNgay, hoiDongY: !(await docHieuNhau(so.id)).dauVet.some((x) => x.loai === "DONG_Y_CAU" && x.khoa === PHIEN_BAN_LUU_CAU_TRONG_SO) } : null;
  // Bé làm xong nhưng chưa rõ xu hướng: máy chủ chưa ghi gì, ba mẹ vừa nhập PIN chọn lưu hay xem lại. Bài nằm ở bản nháp.
  const nhapChoChon = sp.choChon === "1" && chonId ? (await docBaiCuaBe(userId, chonId, bayGio)).de : null;
  const chuSo = so.thanhVien.find((t) => t.id === so.chuSoId);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-[22px]">
      <DiscNav dang="lam-bai" />
      <TieuDeDisc kicker={`${so.ten} · ${so.thanhVien.length} thành viên`} tieuDe="Làm bài DISC" phu="Chọn người được làm bài và ai trả lời. Hệ thống tự chọn bộ câu hỏi theo tuổi; mỗi lần làm được lưu riêng." />
      <ManLamBai nguoi={nguoi} chonId={chonId} chonCach={chonCach} coPin={so.coPin} tenChuSo={chuSo?.ten ?? "Bạn"} v3={v3} choChon={nhapChoChon} />
    </div>
  );
}
