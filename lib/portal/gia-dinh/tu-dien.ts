import "server-only";
/**
 * FA W5 / M2 — nguồn TỰ ĐIỀN cho màn «Hoàn thiện hồ sơ gia đình». CHỈ ĐỌC, chỉ gợi ý hiển thị trong form (chỉ ghi khi PH bấm Lưu).
 *
 * Thứ tự và điều kiện (chặt nhất — bài học HF6: SĐT gõ ở form lead KHÔNG phải SĐT đã xác minh):
 *  1. Sổ gia đình của CHÍNH tài khoản (thành viên chưa xoá, vai «con»): luôn dùng.
 *  2. `Student` có `parentUserId = userId`, chưa nối vào sổ: luôn dùng (dữ liệu của tài khoản qua ghi danh).
 *  3. `DiscSubject` (vai STUDENT) của bài đã CLAIM (`claimedUserId = userId` ∧ `claimStatus = CLAIMED`) và chưa có trong sổ: dùng.
 *     Bài PENDING_CLAIM/EXPIRED/REVOKED: KHÔNG dùng.
 *  4. `LeadChild` của lead cùng SĐT: KHÔNG dùng (tài khoản mới chưa xác minh SĐT; ngoại lệ chờ W4 cấp liên kết tường minh).
 * Không dùng cookie Public Site (`sr_disc_tt`/`sr_ggd_ql`): phiên ẩn danh 6 giờ không chứng minh chủ tài khoản.
 * KHÔNG đọc điểm DISC, kết quả sức khỏe, câu trả lời. Không log PII.
 */
import { db } from "@/lib/db";
import { choPhepSoGiaDinh } from "./cong-pin";
import { docSo } from "@/lib/disc/so-gia-dinh/doc";
import { lopTuNamSinh } from "@/lib/disc/so-gia-dinh/ghi";
import { TRAN_CON, lopHopLe, namHienTaiVN, tuoiDienSan, VAI_CHU_SO, type DongCon, type VaiChuSo } from "./thuan";

export type TuDienGiaDinh = {
  readonly hoTen: string;
  readonly diaChi: string;
  readonly vaiTro: VaiChuSo | null;
  readonly daXacMinhSdt: boolean;
  readonly daXacMinhEmail: boolean;
  readonly daCoSo: boolean;
  /** Dòng con điền sẵn (≤ TRAN_CON). `nguon` chỉ để hiển thị gợi ý «lấy từ…». */
  readonly con: readonly (DongCon & { readonly nguon: "so" | "hoc-vien" | "disc" })[];
};

const laVaiChuSo = (v: string): v is VaiChuSo => (VAI_CHU_SO as readonly string[]).includes(v);
const chuanTen = (t: string) => t.trim().toLowerCase();

export async function docTuDienGiaDinh(userId: string, bayGio: Date = new Date()): Promise<TuDienGiaDinh> {
  // PQN-04: sổ DISC chỉ được ĐỌC khi qua cổng PIN máy chủ. Bị khoá ⇒ coi như không đọc được sổ (không lộ tên/tuổi/lớp con) và `daCoSo` = true (khoá chỉ xảy ra khi sổ đã có PIN).
  const mo = await choPhepSoGiaDinh(userId, "DOC");
  const [user, so, hocVien, bai] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, address: true, phoneVerifiedAt: true, emailVerified: true } }),
    mo ? docSo(userId) : Promise.resolve(null),
    db.student.findMany({
      where: { parentUserId: userId, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, dateOfBirth: true, currentGrade: true },
      take: TRAN_CON + 1,
    }),
    !mo ? Promise.resolve([]) : db.discSubject.findMany({
      where: { role: "STUDENT", submission: { claimedUserId: userId, claimStatus: "CLAIMED" } },
      orderBy: { createdAt: "desc" },
      select: { fullName: true, birthYear: true, grade: true },
      take: TRAN_CON + 1,
    }),
  ]);

  const con: (TuDienGiaDinh["con"][number])[] = [];
  const daCoTen = new Set<string>();

  // 1. Sổ.
  const noiVaoSo = new Set<string>();
  for (const t of so?.thanhVien ?? []) {
    if (t.vaiTro !== "con") continue;
    con.push({ khoa: `so:${t.id}`, id: t.id, hocVienId: null, ten: t.ten, tuoi: tuoiDienSan(t.namSinh, bayGio), lop: lopHopLe(t.lop), nguon: "so" });
    daCoTen.add(chuanTen(t.ten));
    if (t.studentId) noiVaoSo.add(t.studentId);
  }
  // 2. Học viên chưa nối vào sổ.
  for (const h of hocVien) {
    if (noiVaoSo.has(h.id)) continue;
    const namSinh = h.dateOfBirth ? namHienTaiVN(h.dateOfBirth) : null;
    const lop = lopHopLe(lopTuNamSinh(namSinh, bayGio) ?? (h.currentGrade !== null && h.currentGrade >= 1 && h.currentGrade <= 12 ? String(h.currentGrade) : null));
    con.push({ khoa: `hv:${h.id}`, id: null, hocVienId: h.id, ten: h.name.trim().slice(0, 30), tuoi: tuoiDienSan(namSinh, bayGio), lop, nguon: "hoc-vien" });
    daCoTen.add(chuanTen(h.name));
  }
  // 3. Con từ bài DISC đã claim (chỉ khi có tên; trùng tên với dòng đã có ⇒ bỏ).
  let i = 0;
  for (const b of bai) {
    i += 1;
    const ten = b.fullName?.trim();
    if (!ten || daCoTen.has(chuanTen(ten))) continue;
    daCoTen.add(chuanTen(ten));
    const lop = lopHopLe(b.grade === "MN" ? "mam-non" : b.grade);
    con.push({ khoa: `disc:${i}`, id: null, hocVienId: null, ten: ten.slice(0, 30), tuoi: tuoiDienSan(b.birthYear, bayGio), lop, nguon: "disc" });
  }

  const chuSo = so?.thanhVien.find((t) => t.id === so.chuSoId);
  const vaiTro = chuSo && laVaiChuSo(chuSo.vaiTro) ? chuSo.vaiTro : null;
  return {
    hoTen: user?.name?.trim() ?? "",
    diaChi: user?.address?.trim() ?? "",
    vaiTro,
    daXacMinhSdt: user?.phoneVerifiedAt != null,
    daXacMinhEmail: user?.emailVerified != null,
    daCoSo: so !== null || !mo,
    con: con.slice(0, TRAN_CON),
  };
}
