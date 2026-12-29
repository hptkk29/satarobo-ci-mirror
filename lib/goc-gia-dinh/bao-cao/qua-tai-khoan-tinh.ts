/**
 * Số TÀI KHOẢN theo quà khởi đầu ở trang giới thiệu Tủ sách / Sức khỏe (Owner 29/12/2026, ANALYTICS-01) — phần tính thuần. Đơn vị là TÀI KHOẢN thật, đọc từ
 * quyền dùng bộ quà ghi lúc phụ huynh bấm nhận khi đăng nhập; không phải lượt máy. Không mang tên, SĐT hay dữ liệu của trẻ.
 */
export const QUA_VAO_CONG = ["tu-sach", "suc-khoe"] as const;
export type QuaDo = (typeof QUA_VAO_CONG)[number];

const NGAY = 86_400_000;

export type DongQuyen = {
  userId: string;
  qua: string;
  luc: Date;
  taoLuc: Date;
  /** Đã có hồ sơ khách (lead) cùng số điện thoại. */
  coLead: boolean;
  /** Hồ sơ khách trùng SĐT hoặc email, tạo TRƯỚC khi nhận bộ quà này ⇒ khách cũ. */
  coLeadTruoc: boolean;
  emailXacMinh: boolean;
  coSdt: boolean;
  /** Lần mở sách gần nhất trong Cổng; null = chưa mở cuốn nào. */
  moSachLuc: Date | null;
};
export type TyLeTk = { tu: number; mau: number };
export type SoTaiKhoanQua = {
  qua: QuaDo;
  /** Tài khoản nhận bộ này trong khoảng ngày. */
  nhan: number;
  /** Trong đó: tạo tài khoản trong vòng 24 giờ trước khi nhận, và đây là bộ ĐẦU TIÊN của tài khoản. */
  moi: number;
  lead: number;
  /** null = không được đo (Sức khỏe: sổ sức khỏe không dùng cho báo cáo). */
  coDung: number | null;
  conDung7: TyLeTk | null;
  conDung30: TyLeTk | null;
};

/** Người mới và người cũ theo quà đưa họ vào (FIX-06). Đơn vị: NGƯỜI (tài khoản), mỗi người đúng MỘT dòng, theo bộ quà đến trước. */
export type SoKhachTheoNguon = {
  qua: QuaDo;
  /** Người có bộ quà ĐẦU TIÊN là bộ này, nhận trong khoảng ngày. */
  nguoi: number;
  /** Tài khoản tạo trong 24 giờ trước khi nhận, có email đã xác minh. */
  taiKhoanMoi: number;
  /** Trong đó: trước đó chưa có hồ sơ khách nào trùng SĐT hoặc email ⇒ người liên hệ MỚI có email. */
  lienHeMoi: number;
  /** Trong số người liên hệ mới: đã tự thêm số điện thoại. */
  lienHeMoiCoSdt: number;
  /** Tài khoản đã có từ trước, hoặc hồ sơ khách đã có từ trước. */
  daCo: number;
  /** Đã nhận thêm bộ quà khác. */
  thamBoKhac: number;
};

const laTaiKhoanMoi = (d: DongQuyen) => d.luc.getTime() - d.taoLuc.getTime() < NGAY;
const boDauTien = (tatCa: readonly DongQuyen[]) => {
  const dau = new Map<string, DongQuyen>();
  for (const d of tatCa) {
    const cu = dau.get(d.userId);
    if (!cu || d.luc < cu.luc) dau.set(d.userId, d);
  }
  return dau;
};

export function tinhKhachTheoNguon(tatCa: readonly DongQuyen[], trong: (luc: Date) => boolean): SoKhachTheoNguon[] {
  const dau = [...boDauTien(tatCa).values()].filter((d) => trong(d.luc));
  const soBo = new Map<string, Set<string>>();
  for (const d of tatCa) soBo.set(d.userId, (soBo.get(d.userId) ?? new Set()).add(d.qua));
  return QUA_VAO_CONG.map((qua) => {
    const ds = dau.filter((d) => d.qua === qua);
    const lienHe = ds.filter((d) => laTaiKhoanMoi(d) && d.emailXacMinh && !d.coLeadTruoc);
    return {
      qua,
      nguoi: ds.length,
      taiKhoanMoi: ds.filter((d) => laTaiKhoanMoi(d) && d.emailXacMinh).length,
      lienHeMoi: lienHe.length,
      lienHeMoiCoSdt: lienHe.filter((d) => d.coSdt).length,
      daCo: ds.filter((d) => !laTaiKhoanMoi(d) || d.coLeadTruoc).length,
      thamBoKhac: ds.filter((d) => soBo.get(d.userId)!.size > 1).length,
    };
  });
}

/** `tatCa` gồm mọi quyền của các tài khoản liên quan (để biết bộ nào đến trước); `trong` lọc theo khoảng ngày. */
export function tinhTaiKhoanQua(tatCa: readonly DongQuyen[], trong: (luc: Date) => boolean, bayGio: Date): SoTaiKhoanQua[] {
  const dau = boDauTien(tatCa);
  return QUA_VAO_CONG.map((qua) => {
    const ds = tatCa.filter((d) => d.qua === qua && trong(d.luc));
    const con = (ngay: number): TyLeTk => {
      const du = ds.filter((d) => bayGio.getTime() - d.luc.getTime() >= ngay * NGAY);
      return { tu: du.filter((d) => d.moSachLuc && d.moSachLuc.getTime() - d.luc.getTime() >= ngay * NGAY).length, mau: du.length };
    };
    const sach = qua === "tu-sach";
    return {
      qua,
      nhan: ds.length,
      moi: ds.filter((d) => dau.get(d.userId) === d && laTaiKhoanMoi(d)).length,
      lead: ds.filter((d) => d.coLead).length,
      coDung: sach ? ds.filter((d) => d.moSachLuc).length : null,
      conDung7: sach ? con(7) : null,
      conDung30: sach ? con(30) : null,
    };
  });
}
