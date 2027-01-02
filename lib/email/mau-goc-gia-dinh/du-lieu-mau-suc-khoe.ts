// lib/email/mau-goc-gia-dinh/du-lieu-mau-suc-khoe.ts — BỘ XEM TRƯỚC CỐ ĐỊNH của thư E02 Sức khỏe (mỗi công cụ một biến thể + ca nghiêm trọng). THUẦN.
// DỮ LIỆU GIẢ có nhãn: tuổi/đáp án là ca minh hoạ, KHÔNG phải của người thật. Thư dựng bằng ĐÚNG hàm của thư thật (`mauE02KetQuaSucKhoe`) ⇒ kết quả hiển thị
// là kết quả động cơ tính từ các đáp án này, không viết tay. Không SĐT/email/mật khẩu thật.
import { mauE02KetQuaSucKhoe, type DauVaoSucKhoe, type ThamSoSucKhoe } from "./mau-suc-khoe";
import { khoiCongHocVien } from "./khoi-cong-hoc-vien";
import type { MauEmail } from "./thanh-phan";
import { URL_DANG_NHAP_XEM_TRUOC, URL_QUA_TANG_XEM_TRUOC, type MauXemTruoc } from "./xem-truoc-kieu";

export type MaXemTruocSucKhoe = "e02-giac-ngu" | "e02-man-hinh" | "e02-van-dong" | "e02-dinh-duong" | "e02-bmi-tre" | "e02-bmi-nguoi-lon" | "e02-chieu-cao" | "e02-canh-bao-co-do" | "e02-canh-bao-gap-chuyen-gia";

/** Ngày cố định để ca minh hoạ không đổi theo ngày xem. */
export const HOM_NAY_XEM_TRUOC = "2026-12-03";

/** Đầu vào giả của từng ca (đáp án theo đúng câu hỏi của động cơ). */
export const DAU_VAO_XEM_TRUOC: Readonly<Record<MaXemTruocSucKhoe, DauVaoSucKhoe>> = {
  "e02-giac-ngu": { ma: "giac-ngu", thang: 108, gt: "", mt: false, tl: { ngu_gio: 8, ngu_khoe: 1, ngu_dt: 1, n_ngay: 1, n_mh: 1, n_gio: 1, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-man-hinh": { ma: "man-hinh", thang: 108, gt: "", mt: false, tl: { mh_thuong: 2, mh_nghi: 3, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-van-dong": { ma: "van-dong", thang: 108, gt: "", mt: false, tl: { vd60: 3, vd_co: 2, vd_cantro: 1, vd_cungai: 1, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-dinh-duong": { ma: "dinh-duong", thang: 108, gt: "", mt: false, tl: { an_sang: 5, an_rq: 1.5, an_ngot: 1.5, an_nhanh: 1.5, an_man: 1, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-bmi-tre": { ma: "bmi", thang: 108, gt: "nam", mt: false, tl: { can: 30, cao: 132, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-bmi-nguoi-lon": { ma: "bmi", thang: 420, gt: "", mt: false, tl: { can: 62, cao: 165, do1: 0, do2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-chieu-cao": { ma: "chieu-cao", thang: 108, gt: "nu", mt: false, tl: { cao: 128, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-canh-bao-co-do": { ma: "van-dong", thang: 108, gt: "", mt: false, tl: { vd60: 3, vd_co: 2, vd_cantro: 1, vd_cungai: 1, do_tre1: 1, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
  "e02-canh-bao-gap-chuyen-gia": { ma: "bmi", thang: 108, gt: "nam", mt: false, tl: { can: 52, cao: 130, do_tre1: 0, do_tre2: 0 }, homNay: HOM_NAY_XEM_TRUOC, coWho: true },
};

export const DANH_SACH_XEM_TRUOC_SUC_KHOE: ReadonlyArray<{ ma: MaXemTruocSucKhoe; nhan: string }> = [
  { ma: "e02-giac-ngu", nhan: "E02 · Sức khỏe — Giấc ngủ" },
  { ma: "e02-man-hinh", nhan: "E02 · Sức khỏe — Màn hình" },
  { ma: "e02-van-dong", nhan: "E02 · Sức khỏe — Vận động" },
  { ma: "e02-dinh-duong", nhan: "E02 · Sức khỏe — Dinh dưỡng" },
  { ma: "e02-bmi-tre", nhan: "E02 · Sức khỏe — BMI của trẻ (so bảng WHO)" },
  { ma: "e02-bmi-nguoi-lon", nhan: "E02 · Sức khỏe — BMI người lớn" },
  { ma: "e02-chieu-cao", nhan: "E02 · Sức khỏe — Chiều cao theo tuổi" },
  { ma: "e02-canh-bao-co-do", nhan: "E02 · Sức khỏe — Cảnh báo: dấu hiệu cần đi khám ngay" },
  { ma: "e02-canh-bao-gap-chuyen-gia", nhan: "E02 · Sức khỏe — Cảnh báo: nên gặp chuyên gia" },
];

/** `khoiCuoi` / `urlQuaTang` do trang xem trước truyền (khung dùng chung); ca nghiêm trọng bỏ qua cả hai. */
export function boXemTruocSucKhoe(cuoi: Pick<ThamSoSucKhoe, "khoiCuoi" | "urlQuaTang" | "tenQuaKhac"> = {}): Record<MaXemTruocSucKhoe, MauEmail> {
  const ra = {} as Record<MaXemTruocSucKhoe, MauEmail>;
  for (const { ma } of DANH_SACH_XEM_TRUOC_SUC_KHOE) {
    const r = mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC[ma], ...cuoi });
    if (!r.ok) throw new Error(`[xem-truoc-suc-khoe] ${ma}: đầu vào mẫu không dựng được (${r.lyDo})`);
    ra[ma] = r.mau;
  }
  return ra;
}

const dungOk = (p: ThamSoSucKhoe): MauEmail => {
  const r = mauE02KetQuaSucKhoe(p);
  if (!r.ok) throw new Error(`[xem-truoc-suc-khoe] ${p.ma}: đầu vào mẫu không dựng được (${r.lyDo})`);
  return r.mau;
};

/** Đăng ký cho trang xem trước (khung W1). Ca thường: khối cổng học viên 3 biến thể. Ca nghiêm trọng: `coTaiKhoan:false`, KHÔNG khối quà/tài khoản/CTA. */
export const MAU_XEM_TRUOC_SUC_KHOE: readonly MauXemTruoc[] = DANH_SACH_XEM_TRUOC_SUC_KHOE.map(({ ma, nhan }): MauXemTruoc => {
  const canhBao = /canh-bao/.test(ma);
  return {
    ma,
    nhom: "suc-khoe",
    nhan,
    coTaiKhoan: !canhBao,
    dung: (taiKhoan) => dungOk({ ...DAU_VAO_XEM_TRUOC[ma], ...(canhBao ? {} : { khoiCuoi: khoiCongHocVien({ taiKhoan, urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC }) }) }),
  };
});
