import "server-only";
/**
 * Đọc danh sách NGƯỜI NHÀ dùng chung (xem `nguoi-nha.ts`). CHỈ ĐỌC, `userId` do nơi gọi lấy từ PHIÊN.
 * 🔴 Không đụng sổ sức khỏe trong tài khoản: danh sách này có hay không, đều không phụ thuộc việc phụ huynh đồng ý lưu sức khỏe.
 */
import { db } from "@/lib/db";
import { maLoiAnToan } from "@/lib/disc/crm";
import { soLopCua, VAI_GIA_DINH } from "@/lib/disc/so-gia-dinh/vai";
import { isDiscEnabled } from "@/lib/flags";
import { ngayVN } from "@/lib/format/thoi-gian-vn";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import type { NguoiNha } from "@/lib/portal/nguoi-nha";

const lopHopLe = (x: number | null | undefined): number | null => (x != null && x >= 1 && x <= 12 ? x : null);

/** Học viên của tài khoản trước (người đã nối với Sổ gia đình thì gộp theo liên kết phụ huynh đã chọn), rồi tới thành viên còn lại của Sổ. */
export async function docNguoiNha(userId: string): Promise<NguoiNha[]> {
  const coDisc = isDiscEnabled() && !(await dangOCheDoHocSinh());
  const [cons, tv] = await Promise.all([
    db.student.findMany({ where: { parentUserId: userId, deletedAt: null }, select: { id: true, name: true, dateOfBirth: true, currentGrade: true }, orderBy: { createdAt: "asc" }, take: 8 }),
    coDisc
      ? db.discThanhVien.findMany({
          where: { deletedAt: null, giaDinh: { ownerUserId: userId } },
          select: { ten: true, vaiTro: true, namSinh: true, lop: true, studentId: true },
          orderBy: [{ thuTu: "asc" }, { createdAt: "asc" }],
          take: 12,
        })
      : [],
  ]);
  const idCon = new Set(cons.map((c) => c.id));
  return [
    ...cons.map((c): NguoiNha => {
      const noi = tv.find((t) => t.studentId === c.id);
      const ngaySinh = c.dateOfBirth ? ngayVN(c.dateOfBirth) : null;
      return {
        ten: noi?.ten ?? c.name,
        vai: (noi && VAI_GIA_DINH[noi.vaiTro]) ?? "con",
        namSinh: ngaySinh ? Number(ngaySinh.slice(0, 4)) : (noi?.namSinh ?? null),
        ngaySinh,
        lop: lopHopLe(c.currentGrade) ?? soLopCua(noi?.lop) ?? null,
      };
    }),
    ...tv.filter((t) => !t.studentId || !idCon.has(t.studentId)).map((t): NguoiNha => ({ ten: t.ten, vai: VAI_GIA_DINH[t.vaiTro] ?? "khac", namSinh: t.namSinh, ngaySinh: null, lop: soLopCua(t.lop) ?? null })),
  ];
}

/** Gợi ý cho Sức khỏe. Chế độ học sinh hoặc đọc lỗi ⇒ `null`: màn Sức khỏe chạy như không có danh sách chung. */
export async function docNguoiNhaChoSucKhoe(userId: string): Promise<{ ds: NguoiNha[]; coDisc: boolean } | null> {
  try {
    if (await dangOCheDoHocSinh()) return null;
    return { ds: await docNguoiNha(userId), coDisc: isDiscEnabled() };
  } catch (err) {
    console.error("[portal] nguoi-nha:", maLoiAnToan(err));
    return null;
  }
}
