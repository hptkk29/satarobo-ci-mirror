/**
 * Luật XÁC NHẬN CÔNG giáo viên parttime — THUẦN (không đọc DB, không đọc đồng hồ). Chủ dự án chốt 11/12/2026.
 *
 * Vì sao có file này: luật công mới coi "phân công = xác nhận" nên một ca trực chỉ cần có phân công là
 * hiện "Trực đủ ca" — đo 09/12/2026 một giáo viên quét 17:05–20:15 ở ca Tối (17:15–21:00) vẫn đủ 90.000đ,
 * về sớm 45′ không ai thấy. Tiền công chỉ được tính khi có BẰNG CHỨNG đã làm:
 *  · ca trực  → lượt quét vào/ra trong khung giờ của ca (Sáng/Chiều/Tối);
 *  · tiết dạy → đã điểm danh VÀ đã nhận xét đủ học viên của buổi.
 * Muộn/sớm chỉ ĐỀ XUẤT mức trừ; quản lý cơ sở (QLCS) quyết định và có thể ghi đè (module khác ghi lại).
 *
 * Mốc thời gian là PHÚT TRONG NGÀY (0–1439) để hàm thuần, người gọi đổi từ "HH:mm".
 */

/** Mức đề xuất trừ (đơn vị "công" của một ca). Chỉ là đề xuất — QLCS ghi đè được. */
export const NGUONG_DE_XUAT = {
  /** Đi muộn từ ngần này phút trở lên ⇒ trừ 0,25. */
  diMuonPhut: 15,
  /** Về sớm quá ngần này phút ⇒ trừ 0,25. */
  veSomPhut: 30,
  /** Về sớm từ ngần này phút trở lên ⇒ trừ 0,5. */
  veSomNuaCongPhut: 60,
} as const;

export type TrangThaiXacNhan =
  /** Đủ giờ (hoặc muộn/sớm nằm trong giờ đã xin) — tính đủ, không cần quyết. */
  | "DU"
  /** Muộn/sớm vượt ngưỡng — có mức trừ đề xuất, chờ QLCS quyết. */
  | "CHO_QLCS_DE_XUAT"
  /** Thiếu lượt vào hoặc ra, hoặc không có lượt nào — không đoán, chờ QLCS quyết. */
  | "CHO_QLCS_THIEU_LUOT";

export type KetQuaXacNhanTruc = {
  trangThai: TrangThaiXacNhan;
  /** Phút muộn SAU KHI đã trừ giờ được duyệt (≥ 0). */
  diMuonPhut: number;
  /** Phút về sớm SAU KHI đã trừ giờ được duyệt (≥ 0). */
  veSomPhut: number;
  /** Số công đề xuất trừ (0 · 0,25 · 0,5 · 1 khi không có lượt nào). QLCS có thể quyết khác. */
  truDeXuat: number;
  lyDo: string;
};

export type DauVaoXacNhanTruc = {
  /** Khung giờ chuẩn của ca (từ chính sách, vd Tối 17:15–21:00). */
  ca: { tu: number; den: number };
  /** Lượt quét VÀO sớm nhất / RA muộn nhất thuộc ca; null = không có. */
  vao: number | null;
  ra: number | null;
  /** Đơn muộn/sớm ĐÃ DUYỆT của ngày: giờ được phép đến muộn nhất / giờ được phép về sớm nhất; null = không có đơn. */
  duocDenLuc: number | null;
  duocVeLuc: number | null;
};

const mucTruMuon = (p: number): number => (p >= NGUONG_DE_XUAT.veSomNuaCongPhut ? 0.5 : p >= NGUONG_DE_XUAT.diMuonPhut ? 0.25 : 0);
const mucTruSom = (p: number): number => (p >= NGUONG_DE_XUAT.veSomNuaCongPhut ? 0.5 : p > NGUONG_DE_XUAT.veSomPhut ? 0.25 : 0);

/**
 * Xét một ca trực. Giờ đã xin được duyệt thì lấy làm mốc: đến/về trong giờ đã xin ⇒ không trừ;
 * vượt giờ đã xin ⇒ phần VƯỢT (tính từ giờ đã xin) mới vào mức đề xuất.
 */
export function xetXacNhanTruc(d: DauVaoXacNhanTruc): KetQuaXacNhanTruc {
  if (d.vao === null && d.ra === null) {
    return { trangThai: "CHO_QLCS_THIEU_LUOT", diMuonPhut: 0, veSomPhut: 0, truDeXuat: 1, lyDo: "Không có lượt quét nào trong ca" };
  }
  if (d.vao === null || d.ra === null) {
    return { trangThai: "CHO_QLCS_THIEU_LUOT", diMuonPhut: 0, veSomPhut: 0, truDeXuat: 0, lyDo: d.vao === null ? "Thiếu lượt quét vào" : "Thiếu lượt quét ra" };
  }
  const mocDen = d.duocDenLuc !== null ? Math.max(d.ca.tu, d.duocDenLuc) : d.ca.tu;
  const mocVe = d.duocVeLuc !== null ? Math.min(d.ca.den, d.duocVeLuc) : d.ca.den;
  const diMuonPhut = Math.max(0, d.vao - mocDen);
  const veSomPhut = Math.max(0, mocVe - d.ra);
  const tru = Math.min(1, mucTruMuon(diMuonPhut) + mucTruSom(veSomPhut));
  if (tru === 0) return { trangThai: "DU", diMuonPhut, veSomPhut, truDeXuat: 0, lyDo: "Đủ giờ theo ca (hoặc theo giờ đã xin được duyệt)" };
  const phan = [diMuonPhut > 0 ? `muộn ${diMuonPhut}′` : "", veSomPhut > 0 ? `về sớm ${veSomPhut}′` : ""].filter(Boolean).join(", ");
  return { trangThai: "CHO_QLCS_DE_XUAT", diMuonPhut, veSomPhut, truDeXuat: tru, lyDo: `Vượt giờ cho phép: ${phan}` };
}

/**
 * Một buổi dạy "đã dạy" khi: buổi đã diễn ra (đã qua giờ kết thúc), ĐÃ điểm danh, và đã nhận xét đủ học viên.
 * Thiếu vế nào thì chưa tính tiền buổi đó (không phải 0 vĩnh viễn — thầy cô còn làm nốt được).
 */
export type TrangThaiBuoiDay = "DA_DAY" | "CHUA_DIEN_RA" | "THIEU_DIEM_DANH" | "THIEU_NHAN_XET";

export function xetBuoiDay(d: { daQuaGioKetThuc: boolean; daDiemDanh: boolean; soHocVien: number; soNhanXet: number }): TrangThaiBuoiDay {
  if (!d.daQuaGioKetThuc) return "CHUA_DIEN_RA";
  if (!d.daDiemDanh) return "THIEU_DIEM_DANH";
  if (d.soNhanXet < d.soHocVien) return "THIEU_NHAN_XET";
  return "DA_DAY";
}

/**
 * Tuân thủ của buổi (đã có ở đối soát) → lý do CHƯA tính, hoặc null nếu đủ. Không có dữ liệu tuân thủ ⇒ không đoán (null: giữ hành vi cũ).
 * Nhận xét "?" (chưa biết sĩ số) coi là chưa đủ.
 */
export function lyDoBuoiChuaDu(t: { attendanceRecorded: number; attendanceExpected: number; commentsCompleted: number; commentsExpected: number | null } | null | undefined): string | null {
  if (!t) return null;
  if (t.attendanceRecorded < t.attendanceExpected) return `Chưa điểm danh đủ (${t.attendanceRecorded}/${t.attendanceExpected})`;
  if (t.commentsExpected == null || t.commentsCompleted < t.commentsExpected) return `Chưa nhận xét đủ (${t.commentsCompleted}/${t.commentsExpected ?? "?"})`;
  return null;
}

/**
 * Ca trực này đang CHỜ QLCS quyết số ca? (THUẦN — màn chờ quyết, cổng `xacNhanTruc` và kế hoạch chốt kỳ cùng hỏi qua `choQlcsQuyetSoCa`
 * ở truc-van-hanh-db.) Chỉ GV parttime ở ngày luật mới (`theoPhanCong`); đủ giờ ⇒ không; không có lượt quét nào (lớp CHAN) ⇒ không — ca không
 * có bằng chứng làm thì không có tiền để quyết; chưa hết ca / không áp dụng ⇒ không; đã có đơn vị xác nhận hoặc đã quyết (trừ NEEDS_INFO) ⇒ không.
 */
export function canQlcsQuyetSoCa(d: { theoPhanCong: boolean; deXuat: KetQuaXacNhanTruc | null; lop: string; donViHieuLuc: string | null; quyetDinh: string | null }): boolean {
  if (!d.theoPhanCong || !d.deXuat || d.deXuat.trangThai === "DU") return false;
  if (d.lop === "CHAN" || d.lop === "CHO" || d.lop === "KHONG_AP_DUNG") return false;
  if (d.donViHieuLuc === "CONFIRMED") return false;
  return d.quyetDinh == null || d.quyetDinh === "NEEDS_INFO";
}

/**
 * Số tiền trừ GỢI Ý cho một ca trực (đồng) — điền sẵn vào ô nhập, QLCS sửa thành số bất kỳ (Owner 24/12/2026: GV parttime trừ theo TIỀN,
 * không trừ theo công như nhân sự fulltime). = mức đề xuất × tiền của ca + phần đã trừ theo đơn muộn/sớm được duyệt; không quá tiền ca.
 */
export function tienTruGoiY(p: { tienCa: number; truDeXuat: number; truTheoDon: number }): number {
  return Math.min(p.tienCa, Math.round(p.tienCa * p.truDeXuat) + p.truTheoDon);
}

/** Cổng máy chủ cho số tiền trừ QLCS nhập (null = hợp lệ): nguyên đồng, trong [0, tiền ca]; có trừ thì phải có lý do. */
export function loiTienTru(p: { tienCa: number; tienTru: number; lyDo: string | null }): string | null {
  if (!Number.isInteger(p.tienTru) || p.tienTru < 0 || p.tienTru > p.tienCa) return `Số tiền trừ phải là số nguyên từ 0 đến ${p.tienCa.toLocaleString("vi-VN")}đ (tiền của ca).`;
  if (p.tienTru > 0 && (p.lyDo ?? "").trim().length < 5) return "Có trừ tiền thì ghi lý do (tối thiểu 5 ký tự).";
  return null;
}
