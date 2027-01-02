/**
 * Bảng «Từng món quà» (Owner 30 và 31/12/2026) — phần tính THUẦN. Bốn thứ tách riêng, không trộn đơn vị: quà ĐÃ XEM và quà DẪN ĐẾN ĐĂNG NHẬP là LƯỢT MÁY THEO
 * NGÀY của máy đã đồng ý cookie phân tích; quà ĐÃ NHẬN đếm tài khoản thật (`./qua-tai-khoan-tinh`); LEAD DUY NHẤT đếm lead thật, mỗi lead đúng một cột.
 * Không mang tên, email, SĐT hay dữ liệu của trẻ.
 */
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import type { TenSuKien } from "../su-kien";

/** Sự kiện phát ngay ở trang của quà ⇒ biết chắc thuộc quà nào. */
export const SU_KIEN_CUA_QUA = {
  truyCap: "family_feature_view",
  batDau: "experience_start",
  hoanThanh: "experience_complete",
  xemKetQua: "result_view",
  xemGiaTri: "value_view",
  bamCta: "portal_cta_click",
  bamGoogle: "auth_start",
} as const satisfies Record<string, TenSuKien>;
/**
 * Máy chủ ghi một dòng `chung` cho mỗi lượt, và thêm MỘT dòng của món quà khi trang quay về sau đăng nhập là trang của quà đó (`quaTuDich`). Chỉ dòng của
 * quà mới được tính cho quà: xem hai quà trong ngày rồi đăng nhập từ một nút thì chỉ quà có nút đó được tính.
 */
export const SU_KIEN_VAO = { dangNhap: "auth_success", taiKhoanMoi: "account_created" } as const satisfies Record<string, TenSuKien>;

export type ChiSoMay = keyof typeof SU_KIEN_CUA_QUA | keyof typeof SU_KIEN_VAO;
export type ChiSoLead = "leadMoi" | "leadCoSo" | "leadNhieuQua";
/**
 * `so` null = KHÔNG ĐO ĐƯỢC — khác với 0: chưa ghi được lần nào, cả khoảng lọc nằm trước ngày đầu có số, hoặc không máy nào đã đồng ý cookie vào trang quà
 * trong khoảng lọc. Người chưa chọn hoặc từ chối cookie không để lại gì nên «0» lúc đó là nói sai (Owner 31/12/2026).
 * `tuNgay` = khoảng lọc bắt đầu trước ngày đầu có số.
 */
export type OSo = { so: number | null; tuNgay: string | null };
export type SoTheoQua = Record<ChiSoMay, OSo> & Record<ChiSoLead, number>;
/** `khongRo` = lượt không quy được về món quà nào (đăng nhập thẳng ở trang đăng nhập, hoặc trước khi hệ thống ghi được món quà). */
export type SoLuotVao = { tong: OSo; khongRo: number };
export type BaoCaoTheoQua = Record<NguonQua, SoTheoQua> & {
  tong: Record<keyof typeof SU_KIEN_VAO, SoLuotVao> & { quayLai: OSo; /** Lead khác nhau, gồm cả lead không rõ quà đầu. */ lead: number };
};

export type DauVaoTheoQua = {
  /** `<tính năng>|<sự kiện>` → số dòng máy × ngày trong khoảng lọc. Chỉ máy đã đồng ý cookie. */
  dem: ReadonlyMap<string, number>;
  /** `<tính năng>|<sự kiện>` → ngày đầu tiên từng có số (YYYY-MM-DD), KHÔNG theo bộ lọc. */
  ngayDau: ReadonlyMap<string, string>;
  /** Dòng của hai mốc `SU_KIEN_VAO` trong khoảng lọc, cả `chung` lẫn của quà. */
  vao: readonly { deviceKey: string; ngay: string; feature: string; event: string }[];
  /** Mỗi phần tử một lead: quà theo thứ tự nhận, đã có số điện thoại chưa. */
  lead: readonly { qua: readonly string[]; coSo: boolean }[];
  tu: string | null;
  den: string | null;
};

const laQua = (x: string): x is NguonQua => NGUON_QUA.some((n) => n === x);

export function tinhTheoQua(p: DauVaoTheoQua): BaoCaoTheoQua {
  const KHONG_DO: OSo = { so: null, tuNgay: null };
  const o = (dau: string | undefined, mocDau: string | undefined, so: number): OSo => {
    if (dau === undefined || (p.den !== null && p.den < dau)) return KHONG_DO;
    const batDauXem = p.tu ?? mocDau;
    return { so, tuNgay: batDauXem !== undefined && dau > batDauXem ? dau : null };
  };
  /** Ngày hệ thống bắt đầu ghi được món quà của mốc này: dòng sớm nhất ở BẤT KỲ quà nào. Trước ngày đó mọi quà đều không đo được. */
  const dauGhiQua = (ten: TenSuKien) => NGUON_QUA.flatMap((n) => p.ngayDau.get(`${n}|${ten}`) ?? []).sort()[0];
  const mot = (qua: NguonQua): SoTheoQua => {
    const dauXem = p.ngayDau.get(`${qua}|${SU_KIEN_CUA_QUA.truyCap}`);
    const demQua = (ten: TenSuKien) => p.dem.get(`${qua}|${ten}`) ?? 0;
    const coLuot = [...Object.values(SU_KIEN_CUA_QUA), ...Object.values(SU_KIEN_VAO)].some((ten) => demQua(ten) > 0);
    const rieng = (ten: TenSuKien) => (coLuot ? o(p.ngayDau.get(`${qua}|${ten}`), dauXem, demQua(ten)) : KHONG_DO);
    const vao = (ten: TenSuKien) => (coLuot ? o(dauGhiQua(ten), dauXem, demQua(ten)) : KHONG_DO);
    const lead = p.lead.filter((l) => l.qua.find(laQua) === qua);
    return {
      truyCap: rieng(SU_KIEN_CUA_QUA.truyCap),
      batDau: rieng(SU_KIEN_CUA_QUA.batDau),
      hoanThanh: rieng(SU_KIEN_CUA_QUA.hoanThanh),
      xemKetQua: rieng(SU_KIEN_CUA_QUA.xemKetQua),
      xemGiaTri: rieng(SU_KIEN_CUA_QUA.xemGiaTri),
      bamCta: rieng(SU_KIEN_CUA_QUA.bamCta),
      bamGoogle: rieng(SU_KIEN_CUA_QUA.bamGoogle),
      dangNhap: vao(SU_KIEN_VAO.dangNhap),
      taiKhoanMoi: vao(SU_KIEN_VAO.taiKhoanMoi),
      leadMoi: lead.length,
      leadCoSo: lead.filter((l) => l.coSo).length,
      leadNhieuQua: lead.filter((l) => new Set(l.qua.filter(laQua)).size > 1).length,
    };
  };
  const coMay = [...p.dem.values()].some((n) => n > 0);
  const chung = (ten: TenSuKien): OSo => (coMay ? o(p.ngayDau.get(`chung|${ten}`), undefined, p.dem.get(`chung|${ten}`) ?? 0) : KHONG_DO);
  const luotVao = (ten: TenSuKien): SoLuotVao => {
    const khoa = (d: { deviceKey: string; ngay: string }) => `${d.deviceKey}|${d.ngay}`;
    const cua = p.vao.filter((d) => d.event === ten);
    const coQua = new Set(cua.filter((d) => laQua(d.feature)).map(khoa));
    return { tong: chung(ten), khongRo: cua.filter((d) => d.feature === "chung" && !coQua.has(khoa(d))).length };
  };
  return {
    disc: mot("disc"),
    "suc-khoe": mot("suc-khoe"),
    "tu-sach": mot("tu-sach"),
    tong: { dangNhap: luotVao(SU_KIEN_VAO.dangNhap), taiKhoanMoi: luotVao(SU_KIEN_VAO.taiKhoanMoi), quayLai: chung("return_visit"), lead: p.lead.length },
  };
}
