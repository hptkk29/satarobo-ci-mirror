import "server-only";
/**
 * FA W5 / M2 — phép GHI «Hoàn thiện hồ sơ gia đình». Mọi kiểm tra đứng TRƯỚC phép ghi đầu tiên (không có giao dịch bao trọn: `taoSo`/`luuThanhVien` của sổ DISC
 * mỗi hàm một giao dịch riêng; nên toàn bộ cổng sở hữu/đếm/trùng chạy hết trước khi ghi). Lỗi hạ tầng giữa chừng có thể làm lưu dở — nên MỖI DÒNG CON được quy về
 * một thành viên đã có (xem `ganDong`) và lưu lại là CẬP NHẬT, không bao giờ tạo trùng: (1) theo `id` thành viên; (2) theo học viên đã nối vào sổ; (3) theo TÊN CHUẨN HOÁ
 * (`chuanTen`) trong sổ của chính PH, chỉ với thành viên «con» chưa bị dòng khác nhận. Bấm Lưu hai lần liên tiếp / F5 rồi lưu lại ⇒ không nhân đôi.
 * Hạn chế còn lại: hai yêu cầu ĐỒNG THỜI hoàn toàn (hai tab cùng lúc, trước khi bên nào ghi xong) vẫn có thể cùng thấy «chưa có» — không có ràng buộc DB để chặn (cấm đổi schema).
 * Đổi `lop` của thành viên đã nối học viên đi qua `luuThanhVien` ⇒ dội sang hồ sơ `Student` (và lead) theo luật của sổ DISC — hành vi có sẵn, không phải đường ghi mới.
 *
 * KHÔNG tạo `Student`, `Lead`, `LeadChild`, `StudentConsent`, `Order`, quyền, `UserOrgRole`. KHÔNG ghi CRM ở đây (W6b `dongBoHoSoGiaDinhVaoCrm` được gọi SAU, ở action).
 * `userId` do action lấy từ PHIÊN — hàm này không nhận id từ client; mọi id con (thành viên, học viên) được tìm KÈM `userId`/sổ của chính người đó.
 * Audit chỉ id + số lượng, không tên/tuổi/lớp/địa chỉ.
 */
import { writeAudit } from "@/lib/audit/audit-log";
import { db } from "@/lib/db";
import { choPhepSoGiaDinh } from "./cong-pin";
import { docSo } from "@/lib/disc/so-gia-dinh/doc";
import { luuThanhVien, taoSo } from "@/lib/disc/so-gia-dinh/ghi";
import { SO_THANH_VIEN_TOI_DA_SO } from "@/lib/disc/so-gia-dinh/validators";
import { TRAN_CON, ganDongVaoThanhVien, namSinhTuTuoi, tenChuSoTuHoTen, type HoSoGiaDinh } from "./thuan";

/** `ids`: khoá dòng form (`khoa`) → id thành viên trong sổ, để form nạp lại và lần lưu sau là cập nhật theo id. */
export type KetQuaGhiGiaDinh = { readonly ok: true; readonly soCon: number; readonly ids: Readonly<Record<string, string>> } | { readonly ok: false; readonly thongBao: string };

const loi = (thongBao: string): KetQuaGhiGiaDinh => ({ ok: false, thongBao });
const LOI_CHUNG = "Chưa lưu được hồ sơ. Vui lòng kiểm tra lại thông tin.";

export async function luuHoSoGiaDinh(userId: string, f: HoSoGiaDinh, bayGio: Date): Promise<KetQuaGhiGiaDinh> {
  // ── 1. KIỂM TRA (chưa ghi gì) ──────────────────────────────────────────────────────────────────────────────────
  // PQN-04 — cổng PIN máy chủ TRƯỚC mọi đọc/ghi sổ DISC. Sổ đã đặt PIN mà chưa mở khoá: KHÔNG chạm sổ; chỉ lưu phần hồ sơ ba/mẹ (tên, địa chỉ) khi không khai con; có khai con ⇒ từ chối, chưa ghi gì.
  if (!(await choPhepSoGiaDinh(userId, "GHI"))) {
    if (f.con.length > 0) return loi("Sổ DISC của gia đình đang khoá bằng mã PIN. Bạn có thể bấm «Để sau» và cập nhật thông tin các bé ở mục DISC.");
    const dc = f.diaChi?.trim();
    await db.user.update({ where: { id: userId }, data: { name: f.hoTen.trim(), ...(dc ? { address: dc } : {}) } });
    await writeAudit({ actor: { id: userId, name: "Phụ huynh (hồ sơ gia đình)" }, module: "portal", entityType: "User", entityId: userId, action: "portal.ho-so-gia-dinh.luu", newValues: { soCon: 0 } });
    return { ok: true, soCon: 0, ids: {} };
  }
  const so = await docSo(userId);
  const conTrongSo = new Map((so?.thanhVien ?? []).filter((t) => t.vaiTro === "con").map((t) => [t.id, t]));

  const ganDong = ganDongVaoThanhVien(f.con, [...conTrongSo.values()]);
  if (ganDong === null) return loi(LOI_CHUNG);
  if (f.con.length > TRAN_CON) return loi(`Tối đa ${TRAN_CON} con.`);

  // Học viên SẮP nối vào (dòng mới, hoặc dòng quy về thành viên chưa nối học viên nào): PHẢI là của tài khoản này và chưa nối vào thành viên khác.
  const hocVienCanNoi = new Set(f.con.filter((c, i) => c.hocVienId && (ganDong[i] ?? null)?.studentId == null).map((c) => c.hocVienId as string));
  if (hocVienCanNoi.size > 0) {
    const daNoi = new Set((so?.thanhVien ?? []).map((t) => t.studentId).filter((x): x is string => x !== null));
    if ([...hocVienCanNoi].some((h) => daNoi.has(h))) return loi(LOI_CHUNG);
    const cua = await db.student.findMany({ where: { id: { in: [...hocVienCanNoi] }, parentUserId: userId, deletedAt: null }, select: { id: true } });
    if (cua.length !== hocVienCanNoi.size) return loi(LOI_CHUNG);
  }

  // Trần sổ: thành viên hiện có (gồm chủ sổ) + con thật sự MỚI (không quy về thành viên nào) ≤ 8.
  const conMoi = ganDong.filter((g) => g === null).length;
  const hienCo = so ? so.thanhVien.length : 1; // chưa có sổ ⇒ sắp tạo chủ sổ
  if (hienCo + conMoi > SO_THANH_VIEN_TOI_DA_SO) return loi(`Sổ gia đình có tối đa ${SO_THANH_VIEN_TOI_DA_SO} thành viên (gồm ba/mẹ).`);

  // ── 2. GHI ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const diaChi = f.diaChi?.trim();
  await db.user.update({
    where: { id: userId },
    // Địa chỉ để trống = «bổ sung sau» ⇒ KHÔNG xoá địa chỉ đã có.
    data: { name: f.hoTen.trim(), ...(diaChi ? { address: diaChi } : {}) },
  });

  let giaDinh = so;
  if (!giaDinh) {
    const t = await taoSo(userId, { tenChuSo: tenChuSoTuHoTen(f.hoTen), vaiTroChuSo: f.vaiTro, goiYHocVien: false }, bayGio);
    if (!t.ok && t.loi !== "DA_CO_SO") return loi(LOI_CHUNG);
    giaDinh = await docSo(userId); // hai lần bấm gần nhau: UNIQUE(ownerUserId) giữ đúng một sổ
    if (!giaDinh) return loi(LOI_CHUNG);
  } else {
    const chu = giaDinh.thanhVien.find((t) => t.id === giaDinh?.chuSoId);
    const ten = tenChuSoTuHoTen(f.hoTen);
    if (chu && (chu.ten !== ten || chu.vaiTro !== f.vaiTro)) {
      const r = await luuThanhVien(userId, { id: chu.id, ten, vaiTro: f.vaiTro, namSinh: chu.namSinh, ghiChu: chu.ghiChu, studentId: chu.studentId, lop: null }, bayGio);
      if (!r.ok) return loi(LOI_CHUNG);
    }
  }

  const ids: Record<string, string> = {};
  for (const [i, c] of f.con.entries()) {
    const cu = ganDong[i] ?? undefined;
    const r = await luuThanhVien(
      userId,
      {
        ...(cu ? { id: cu.id } : {}),
        ten: c.ten.trim(),
        vaiTro: "con",
        lop: c.lop ?? null,
        // Không khai tuổi: thành viên đã có thì GIỮ năm sinh cũ (form để trống khi tuổi ngoài 3–18); con mới thì null.
        namSinh: c.tuoi === null || c.tuoi === undefined ? (cu?.namSinh ?? null) : namSinhTuTuoi(c.tuoi, bayGio),
        // `luuThanhVien` GHI ĐÈ `ghiChu`/`studentId` bằng giá trị truyền vào ⇒ sửa thành viên cũ phải truyền lại, nếu không là gỡ nối học viên / xoá ghi chú.
        ghiChu: cu?.ghiChu ?? null,
        studentId: cu?.studentId ?? c.hocVienId ?? null,
      },
      bayGio,
    );
    if (!r.ok) return loi(r.loi === "DAY_THANH_VIEN" ? `Tối đa ${TRAN_CON} con.` : LOI_CHUNG);
    ids[c.khoa] = r.id;
  }

  await writeAudit({ actor: { id: userId, name: "Phụ huynh (hồ sơ gia đình)" }, module: "portal", entityType: "User", entityId: userId, action: "portal.ho-so-gia-dinh.luu", newValues: { soCon: f.con.length } });
  return { ok: true, soCon: f.con.length, ids };
}
