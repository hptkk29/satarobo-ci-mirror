import "server-only";
import { Prisma } from "@prisma/client";
import { logUserAudit } from "@/lib/audit/log";
import { db } from "@/lib/db";
import { phoneVariants } from "@/lib/phone";
import { TRAN_KE_SACH } from "@/lib/tu-sach/ke-sach";
import { GOOGLE, duocVaoBangGoogle, laPhuHuynhThuan } from "./google-ph";

/**
 * GỘP tài khoản Google vào tài khoản phụ huynh có sẵn (Owner 27/12/2026 «làm cả 3, cho bỏ qua», ADR 0001 §10).
 *
 * ⚠️ Không hàm nào ở đây tự chứng minh ai là chủ tài khoản: nơi gọi phải có bằng chứng trước (xem từng hàm).
 * Chuyển liên kết Google sang tài khoản cũ rồi khoá tài khoản Google. Dữ liệu được chuyển CHỈ gồm bộ quà + kệ sách (`BANG_CHUYEN`, Owner 28/12/2026);
 * tài khoản Google có dữ liệu ở bất kỳ bảng nào khác (con, DISC, sổ sức khoẻ, đồng ý chính sách…) ⇒ `LIEN_HE`, không đổi gì.
 * Mọi điều kiện từ chối đứng TRƯỚC lần ghi đầu tiên: `return` sau khi đã ghi là chốt nửa chừng (chỉ `throw` mới hoàn tác).
 * Kiểm và ghi trong MỘT giao dịch, sau khi khoá hai hàng `User` (`FOR UPDATE` chặn cả bản ghi mới trỏ khoá ngoại tới tài khoản sắp khoá).
 */
export type KetQuaGop =
  /** Đã nối; phiên hiện tại thuộc tài khoản vừa khoá ⇒ nơi gọi cho đăng xuất rồi vào lại bằng Google. */
  | "DA_GOP"
  /** Hồ sơ cũ chưa kích hoạt / chưa xác minh số: phải kích hoạt hoặc đặt lại mật khẩu trước. */
  | "CHUA_XAC_MINH"
  | "LIEN_HE";

/** Bảng luôn có dòng của tài khoản vừa tạo mà không phải dữ liệu của gia đình. */
const BANG_KHONG_TINH = new Set(["Account", "Session", "AuditLog", "OtpRequest"]);
/** Chuyển được khi gộp: không có dữ liệu của con, không phải bằng chứng đồng ý. Thêm bảng vào đây là đổi phạm vi Owner duyệt — hỏi trước. */
const BANG_CHUYEN = new Set(["FamilyGiftEntitlement", "FamilyLibraryItem"]);
const TEN_COT_NGUOI = /(user|parent|owner|customer|nguoi|author|sender|claimed|subject|beneficiary|recipient|phuhuynh|taikhoan|created|changed|actor|boi|by)[A-Za-z]*$/i;

/**
 * Mọi cột trỏ tới người dùng, suy từ schema: khoá ngoại tới `User`, cộng cột `…Id` / `…By` mang tên người mà không có khoá ngoại.
 * Bảng thêm sau này tự vào danh sách. Quét thừa chỉ làm việc gộp CHẶT hơn.
 */
export function cotTroToiNguoiDung(): { bang: string; cot: string[] }[] {
  return Prisma.dmmf.datamodel.models.flatMap((m) => {
    if (BANG_KHONG_TINH.has(m.name)) return [];
    const quanHe = m.fields.filter((f) => f.kind === "object");
    const toiUser = new Set(quanHe.filter((f) => f.type === "User").flatMap((f) => f.relationFromFields ?? []));
    const toiBangKhac = new Set(quanHe.filter((f) => f.type !== "User").flatMap((f) => f.relationFromFields ?? []));
    const cot = m.fields
      .filter((f) => f.kind === "scalar" && f.type === "String" && !f.isList)
      .filter((f) => toiUser.has(f.name) || (!toiBangKhac.has(f.name) && /(Id|By)$/.test(f.name) && TEN_COT_NGUOI.test(f.name)))
      .map((f) => f.name);
    return cot.length > 0 ? [{ bang: m.name, cot }] : [];
  });
}

type BangDoc = { findFirst: (a: { where: { OR: Record<string, string>[] }; select: Record<string, true> }) => Promise<unknown> };

/** Có dữ liệu KHÔNG chuyển được. */
async function coDuLieu(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  const bangs = tx as unknown as Record<string, BangDoc | undefined>;
  for (const { bang, cot } of cotTroToiNguoiDung()) {
    if (BANG_CHUYEN.has(bang)) continue;
    const b = bangs[bang.charAt(0).toLowerCase() + bang.slice(1)];
    if (!b) throw new Error("gop-google: thiếu bảng"); // fail-closed
    if (await b.findFirst({ where: { OR: cot.map((c) => ({ [c]: userId })) }, select: { [cot[0]!]: true } })) return true;
  }
  return false;
}

const CHON_SACH = { id: true, itemKind: true, itemKey: true, favoritedAt: true, lastOpenedAt: true, lastPage: true } satisfies Prisma.FamilyLibraryItemSelect;
type Sach = Prisma.FamilyLibraryItemGetPayload<{ select: typeof CHON_SACH }>;

/** Kế hoạch gộp hai kệ (thuần đọc). `null` = quá trần `TRAN_KE_SACH`: không tự bỏ cuốn nào của phụ huynh. */
async function tinhKeSach(tx: Prisma.TransactionClient, p: { idCu: string; idMoi: string }): Promise<{ chuyen: string[]; tron: { cu: Sach; moi: Sach }[] } | null> {
  const moi = await tx.familyLibraryItem.findMany({ where: { userId: p.idMoi }, select: CHON_SACH });
  if (moi.length === 0) return { chuyen: [], tron: [] };
  const khoa = (s: Sach) => `${s.itemKind}:${s.itemKey}`;
  const cu = new Map((await tx.familyLibraryItem.findMany({ where: { userId: p.idCu }, select: CHON_SACH })).map((s) => [khoa(s), s]));
  const chuyen = moi.filter((s) => !cu.has(khoa(s))).map((s) => s.id);
  if (cu.size + chuyen.length > TRAN_KE_SACH) return null;
  return { chuyen, tron: moi.flatMap((s) => (cu.has(khoa(s)) ? [{ cu: cu.get(khoa(s))!, moi: s }] : [])) };
}

/** Ghi. Trùng bộ quà ⇒ giữ dòng cũ (nguồn + mốc). Trùng sách ⇒ giữ yêu thích nếu một bên có; lần mở và trang theo bên đọc SAU. Tài khoản Google hết dòng. */
async function chuyenQuaVaSach(tx: Prisma.TransactionClient, p: { idCu: string; idMoi: string }, ke: { chuyen: string[]; tron: { cu: Sach; moi: Sach }[] }): Promise<string[]> {
  const quaCu = await tx.familyGiftEntitlement.findMany({ where: { userId: p.idCu }, select: { giftSet: true } });
  const qua = await tx.familyGiftEntitlement.updateMany({ where: { userId: p.idMoi, giftSet: { notIn: quaCu.map((q) => q.giftSet) } }, data: { userId: p.idCu } });
  const quaThua = await tx.familyGiftEntitlement.deleteMany({ where: { userId: p.idMoi } });

  if (ke.chuyen.length > 0) await tx.familyLibraryItem.updateMany({ where: { id: { in: ke.chuyen } }, data: { userId: p.idCu } });
  for (const { cu, moi } of ke.tron) {
    const moiSau = (moi.lastOpenedAt?.getTime() ?? 0) > (cu.lastOpenedAt?.getTime() ?? 0);
    await tx.familyLibraryItem.updateMany({
      where: { id: cu.id },
      data: { favoritedAt: cu.favoritedAt ?? moi.favoritedAt, ...(moiSau ? { lastOpenedAt: moi.lastOpenedAt, lastPage: moi.lastPage } : {}) },
    });
  }
  const sachThua = await tx.familyLibraryItem.deleteMany({ where: { userId: p.idMoi } });
  return [...(qua.count + quaThua.count > 0 ? ["familyGifts"] : []), ...(ke.chuyen.length + sachThua.count > 0 ? ["familyLibrary"] : [])];
}

const CHON = {
  id: true, role: true, roles: true, isActive: true, deletedAt: true, accountStatus: true, email: true, emailVerified: true, phone: true,
  phoneVerifiedAt: true, password: true, mustChangePassword: true, accounts: { where: { provider: GOOGLE }, select: { id: true } },
} satisfies Prisma.UserSelect;

/** Gộp sau khi mã OTP gửi tới `sdtChuan` vừa được tiêu: tài khoản cũ là tài khoản duy nhất khác đang giữ số đó. */
export async function gopGoogleVaoTaiKhoanCu(p: { userIdMoi: string; sdtChuan: string }): Promise<KetQuaGop> {
  return db.$transaction(
    async (tx): Promise<KetQuaGop> => {
      const giuSo = { phone: { in: phoneVariants(p.sdtChuan) }, id: { not: p.userIdMoi } };
      const ung = await tx.user.findMany({ where: giuSo, select: { id: true }, take: 2 });
      if (ung.length !== 1) return "LIEN_HE";
      const idCu = ung[0]!.id;
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" IN (${idCu}, ${p.userIdMoi}) ORDER BY "id" FOR UPDATE`;
      // Hỏi LẠI sau khi khoá: số có thể vừa đổi chủ.
      if ((await tx.user.count({ where: { ...giuSo, AND: { id: idCu } } })) !== 1) return "LIEN_HE";
      return gopTrongGiaoDich(tx, { idCu, idMoi: p.userIdMoi, bangChung: "OTP_SDT" });
    },
    { timeout: 20_000, maxWait: 5_000 },
  );
}

/**
 * Lõi gộp. Nơi gọi đã khoá CẢ HAI hàng `User` trong `tx` và đã có bằng chứng người dùng là chủ tài khoản cũ:
 * `OTP_SDT` = mã Zalo tới số của nó (nên số phải đã xác minh); `MAT_KHAU` = vừa gõ đúng mật khẩu của nó.
 */
export async function gopTrongGiaoDich(tx: Prisma.TransactionClient, p: { idCu: string; idMoi: string; bangChung: "OTP_SDT" | "MAT_KHAU" }): Promise<KetQuaGop> {
  const cu = await tx.user.findUnique({ where: { id: p.idCu }, select: CHON });
  const moi = await tx.user.findUnique({ where: { id: p.idMoi }, select: CHON });
  if (!cu || !moi) return "LIEN_HE";
  if (!duocVaoBangGoogle(moi) || moi.phone !== null || moi.password !== null || moi.accounts.length !== 1) return "LIEN_HE";
  if (!laPhuHuynhThuan(cu) || !cu.isActive || cu.deletedAt !== null || cu.accountStatus === "DISABLED" || cu.accounts.length > 0) return "LIEN_HE";
  if (cu.accountStatus !== "ACTIVE" || (p.bangChung === "OTP_SDT" && cu.phoneVerifiedAt === null) || cu.mustChangePassword) return "CHUA_XAC_MINH";
  if (await coDuLieu(tx, moi.id)) return "LIEN_HE";
  const ke = await tinhKeSach(tx, p);
  if (!ke) return "LIEN_HE";

  // ── Từ đây trở xuống là GHI: không còn `return` từ chối. ──
  const daChuyen = await chuyenQuaVaSach(tx, p, ke);
  await tx.account.update({ where: { id: moi.accounts[0]!.id }, data: { userId: cu.id } });
  // Nhả email: còn giữ ở tài khoản đã khoá thì lần đặt lại mật khẩu sau (gỡ Google) sẽ khiến Google này bị từ chối mãi (luật 3).
  await tx.user.update({
    where: { id: moi.id },
    data: { isActive: false, deletedAt: new Date(), email: null, emailVerified: null, contactPhone: null, tokenVersion: { increment: 1 } },
  });
  const nhanEmail = cu.email === null && moi.email !== null;
  if (nhanEmail) await tx.user.update({ where: { id: cu.id }, data: { email: moi.email, emailVerified: moi.emailVerified } });

  const chung = p.bangChung === "OTP_SDT" ? { actorId: moi.id, actorName: "Phụ huynh (đăng nhập Google)", tx } : { actorId: cu.id, actorName: "Phụ huynh (hồ sơ gia đình)", tx };
  await logUserAudit({
    ...chung,
    userId: cu.id,
    action: "UPDATE",
    changedFields: ["accounts.google", ...(nhanEmail ? ["email", "emailVerified"] : []), ...daChuyen],
    reason: `Nối Google sau khi ${p.bangChung === "OTP_SDT" ? "xác minh số điện thoại qua Zalo" : "xác nhận mật khẩu trong Hồ sơ gia đình"}; gộp từ tài khoản Google ${moi.id} (ADR 0001 §10)`,
  });
  await logUserAudit({
    ...chung,
    userId: moi.id,
    action: "DISABLE",
    changedFields: ["isActive", "deletedAt", "email", "emailVerified", "contactPhone", "tokenVersion", "accounts.google", ...daChuyen],
    reason: `Khoá tài khoản sau khi gộp: Google đã chuyển sang tài khoản ${cu.id} (ADR 0001 §10)`,
  });
  return "DA_GOP";
}
