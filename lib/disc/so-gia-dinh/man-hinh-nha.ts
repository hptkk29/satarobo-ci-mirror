import "server-only";
/**
 * MÀN «BẢN ĐỒ NHÀ MÌNH» (DISC V3) — dựng từ dữ liệu THẬT của sổ: ai đã có câu trả lời làm căn cứ thì vào bản đồ, ai chưa thì là một chỗ trống mời làm bài.
 * Hàm thuần; truy vấn ở `doc.ts`.
 */
import { dungGoiY, dungKeHoachTuan } from "@/lib/disc/hieu-nhau/goi-y";
import { dungChanDung, dungNguoi, khoaCap, moiCap, type Nguoi } from "@/lib/disc/hieu-nhau/ghep";
import { docChungCu } from "@/lib/disc/hieu-nhau/khia-canh";
import type { CapCuVM, KeHoachTuanVM, KetQuaCuVM, NguoiNhaVM, NhaVM } from "@/lib/disc/hieu-nhau/kieu";
import { dungTinhHuong } from "@/lib/disc/hieu-nhau/tinh-huong";

import { hoSoChiSo } from "./chi-so";
import { tuoiTuNamSinh } from "./dinh-tuyen-bai";
import type { SoGiaDinh } from "./doc";
import { hoSoDangDung, lichSuLanLam } from "./ho-so-dang-dung";
import { BON_TRUC, NHAN_TRUC, hienNgay, ngayVN, type BaiChuaRo, type BaiLam } from "./kieu";
import { laTreEm } from "./vai";

export type DuLieuHieuNhau = { canCu: ReadonlyMap<string, unknown>; dauVet: readonly { loai: string; khoa: string; giaTri: string | null }[] };

/** Lần làm mới nhất CÓ căn cứ; bài tự làm được ưu tiên hơn bài góc nhìn, như mọi màn khác của sổ. */
function baiCoCanCu(bai: readonly BaiLam[], canCu: DuLieuHieuNhau["canCu"]) {
  const ds = lichSuLanLam(bai).flatMap((b) => {
    const cc = docChungCu(b.boDe, canCu.get(b.id));
    return cc ? [{ b, cc }] : [];
  });
  return ds.find((x) => x.b.cachLam === "TU_LAM") ?? ds[0] ?? null;
}

/** Người đã làm bài mà bài không kèm câu trả lời: giữ và cho xem đúng kết quả đã chấm. Cùng luật chọn bài với mọi màn khác của sổ. */
function ketQuaCu(bai: readonly BaiLam[]): KetQuaCuVM | null {
  const b = hoSoDangDung(bai);
  return b && { nhan: b.kieu.loai === "deu" ? "Bốn nhóm khá đều nhau" : `${NHAN_TRUC[hoSoChiSo(b.diem, b.kieu).chinh]} nổi bật nhất`, ngay: hienNgay(ngayVN(b.createdAt)), gocNhin: b.cachLam === "GOC_NHIN", diem: BON_TRUC.map((k) => ({ ten: NHAN_TRUC[k], v: Math.round(b.diem[k]) })) };
}

/** Lần chưa rõ được dùng để đọc từng khía cạnh: tự làm trước, mới nhất trước. */
const lanDung = (ds: readonly BaiChuaRo[]) => ds.find((x) => x.cachLam === "TU_LAM") ?? ds[0];

/** Lần chưa rõ KHÔNG bao giờ đẩy lùi kết quả hay căn cứ đã có của cùng người; nó chỉ quyết định trạng thái khi người đó chưa có gì khác. */
export function dungManNha(so: Pick<SoGiaDinh, "thanhVien" | "bai"> & Partial<Pick<SoGiaDinh, "chuaRo">>, d: DuLieuHieuNhau, namNay: number): NhaVM {
  const du: Nguoi[] = [];
  const nguoi = so.thanhVien.map((t): NguoiNhaVM => {
    const bai = so.bai.filter((b) => b.thanhVienId === t.id);
    const laTre = laTreEm(t.vaiTro, t.lop);
    const co = baiCoCanCu(bai, d.canCu);
    const cu = co ? null : ketQuaCu(bai);
    const ro = (so.chuaRo ?? []).filter((b) => b.thanhVienId === t.id).sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
    const dungRo = co || cu ? undefined : lanDung(ro);
    // Khía cạnh nào có câu trả lời nghiêng rõ thì vẫn đọc được; không có câu nào ⇒ mọi khía cạnh để trống, không đoán.
    const goc = co ? { boDe: co.b.boDe, chungCu: co.cc } : dungRo ? { boDe: dungRo.boDe, chungCu: docChungCu(dungRo.boDe, d.canCu.get(dungRo.id)) ?? {} } : null;
    if (goc) du.push(dungNguoi({ id: t.id, ten: t.ten, vaiTro: t.vaiTro, laTre, tuoi: tuoiTuNamSinh(t.namSinh, namNay), lop: t.lop, ...goc }));
    const chuaRo = ro.map((b) => ({ id: b.id, ngay: hienNgay(ngayVN(b.createdAt)), gocNhin: b.cachLam === "GOC_NHIN" }));
    return { id: t.id, ten: t.ten, laTre, vai: t.vaiTro, trangThai: co ? "du" : cu ? "cu" : dungRo ? "chua-ro" : "chua", ketQuaCu: cu, chuaRo };
  });
  const theo = (loai: string) => new Set(d.dauVet.filter((x) => x.loai === loai).map((x) => x.khoa));
  const cap = moiCap(du);
  const keHoach = theo("KE_HOACH");
  // Thẻ cặp bốn nhóm cần điểm của CẢ HAI ⇒ người chưa rõ xu hướng không có mặt ở đây.
  const daCo = nguoi.filter((n) => n.trangThai === "du" || n.trangThai === "cu").sort((x, y) => Number(x.laTre) - Number(y.laTre));
  const vm = ({ id, ten, laTre }: NguoiNhaVM) => ({ id, ten, laTre });
  const capCu = daCo.flatMap((a, i) =>
    daCo.slice(i + 1).flatMap((b): CapCuVM[] => {
      const canCapNhat = [a, b].filter((n) => n.trangThai === "cu").map(vm);
      return canCapNhat.length ? [{ khoa: khoaCap(a.id, b.id), a: vm(a), b: vm(b), canCapNhat }] : [];
    }),
  );
  const nguoiNoi = du.find((n) => !n.laTre) ?? null;
  return {
    nguoi,
    chanDung: Object.fromEntries(du.map((n) => [n.id, dungChanDung(n, nguoiNoi)])),
    cap,
    capCu,
    tinhHuong: dungTinhHuong(du, cap),
    goiY: dungGoiY(nguoi.map((n) => ({ id: n.id, ten: n.ten, laTre: n.laTre, vai: n.vai, daLam: n.trangThai !== "chua", cu: n.trangThai === "cu", chuaRo: n.trangThai === "chua-ro" })), cap, { daXem: theo("XEM"), daAn: theo("AN"), keHoach }),
    keHoach: cap.filter((c) => keHoach.has(c.khoa)).map(dungKeHoachTuan).filter((k): k is KeHoachTuanVM => k !== null),
    daThu: [...theo("DA_THU")],
    phanHoi: Object.fromEntries(d.dauVet.flatMap((x) => (x.loai === "PHAN_HOI" && (x.giaTri === "HOP" || x.giaTri === "CHUA_HOP") ? [[x.khoa, x.giaTri]] : []))),
  };
}
