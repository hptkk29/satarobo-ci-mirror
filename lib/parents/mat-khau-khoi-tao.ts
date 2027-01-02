import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { GIA_DINH_TK_KEY } from "@/lib/legal/gia-dinh-tai-khoan-content";
import { canKiemDauFa } from "./co-giam-sat-dau-fa";
import {
  HAN_DONG_VE_MS,
  HAN_MAT_KHAU_KHOI_TAO_MS,
  dauVanTayHash,
  docVe,
  maDinhDanhVe,
  quyetDinhDangNhapMatKhauKhoiTao,
  tienToTimVe,
} from "./mat-khau-khoi-tao-luat";

/**
 * FA W4 — phần DB của mật khẩu khởi tạo (xem `mat-khau-khoi-tao-luat.ts` cho khuôn dòng). Không bao giờ nhận/trả/ghi mật khẩu rõ.
 */

type Client = Prisma.TransactionClient;
/** `db` đã mở rộng nên khác kiểu `TransactionClient` về tên, không về hành vi — cùng cách ép kiểu ở `admin/users/_actions.ts`. */
const dbThuong = (): Client => db as unknown as Client;

/** Ghi vé cho mật khẩu vừa cấp. Gọi TRONG cùng giao dịch tạo `User`. `hashDaBam` = chuỗi bcrypt ghi vào `User.password`. */
export async function ghiVeMatKhauKhoiTao(tx: Client, p: { userId: string; hashDaBam: string; now: Date }): Promise<{ hetHan: Date }> {
  const hetHanMs = p.now.getTime() + HAN_MAT_KHAU_KHOI_TAO_MS;
  await tx.verificationToken.create({
    data: { identifier: maDinhDanhVe(p.userId, "init", hetHanMs), token: dauVanTayHash(p.hashDaBam), expires: new Date(p.now.getTime() + HAN_DONG_VE_MS) },
  });
  return { hetHan: new Date(hetHanMs) };
}

/** Tài khoản có DẤU BỀN «do luồng gia đình cấp» không (sổ đồng ý — không bị dọn). */
export async function coDauFa(client: Client, userId: string): Promise<boolean> {
  const r = await client.sitePolicyAcceptance.findFirst({ where: { userId, policyKey: GIA_DINH_TK_KEY }, select: { id: true } });
  return r !== null;
}

/** Cho nơi gọi không có `tx`: đọc hệ thống. Lỗi DB ⇒ ném (nơi gọi quyết fail-closed). */
export async function coDauFaHeThong(userId: string): Promise<boolean> {
  if (!(await canKiemDauFa())) return false; // L5-3 + N7: cờ TẮT ∧ chưa từng cấp ⇒ như bản gốc (đường đổi SĐT / quên mật khẩu)
  return coDauFa(dbThuong(), userId);
}

/**
 * Cổng đăng nhập bằng mật khẩu — gọi từ `authorize` SAU khi bcrypt khớp, và CHỈ khi PARENT ∧ `mustChangePassword` (đăng nhập khác: 0 truy vấn thêm). Cờ chỉ quyết mức nghiêm (`nghiemNgat`).
 * true = được vào. Lỗi DB ⇒ ném (authorize bắt thành đăng nhập thất bại: fail-closed).
 */
export async function choPhepDangNhapMatKhauKhoiTao(p: { userId: string; hashHienTai: string; now?: Date; nghiemNgat?: boolean }): Promise<boolean> {
  const now = (p.now ?? new Date()).getTime();
  const c = dbThuong();
  // `nghiemNgat` (mặc định true = cờ Góc gia đình BẬT): dấu FA mà không có vé ⇒ CHẶN. Cờ TẮT (`false`, L5-3): CHỈ gác khi có VÉ — tra VÉ trước (1 truy vấn),
  // không vé ⇒ đường cũ (qua), không tra dấu. Mục đích: tắt cờ để rollback không làm mật khẩu khởi tạo đã gửi thành vĩnh viễn, mà PH thường 0 truy vấn dấu.
  const timVe = () => c.verificationToken.findFirst({ where: { identifier: { startsWith: tienToTimVe(p.userId) } }, orderBy: { expires: "desc" } });
  let dong: Awaited<ReturnType<typeof timVe>> = null;
  if (p.nghiemNgat === false) {
    dong = await timVe();
    if (!dong) return true;
  }
  const fa = await coDauFa(c, p.userId);
  if (!fa) return true;
  if (p.nghiemNgat !== false) dong = await timVe();
  const ve = dong ? docVe(dong.identifier, dong.token) : null;
  const q = quyetDinhDangNhapMatKhauKhoiTao({ coDauFa: fa, ve, dauVanTayHienTai: dauVanTayHash(p.hashHienTai), now });
  if (q === "CHAN") return false;
  if (q === "QUA_VA_TIEU" && dong && ve) {
    // CAS: hai lần đăng nhập đua nhau ⇒ chỉ MỘT lượt tiêu được vé, lượt kia bị từ chối.
    const r = await c.verificationToken.updateMany({
      where: { identifier: dong.identifier, token: dong.token },
      data: { identifier: maDinhDanhVe(p.userId, "used", ve.hetHanMs) },
    });
    return r.count === 1;
  }
  return true;
}

/**
 * Vô hiệu mật khẩu khởi tạo của `userId` — W5 gọi CÙNG giao dịch với việc đổi mật khẩu (đổi ở cổng, quên mật khẩu).
 * Idempotent; không ném khi không có vé / tài khoản không do FA cấp. Đây là GHI NHẬN: lớp chặn thật là dấu vân tay hash (đổi mật khẩu bằng bất kỳ
 * đường nào cũng làm vé hết khớp), nên quên gọi hàm này không mở lỗ.
 */
export async function voHieuMatKhauKhoiTao(userId: string, tx?: Prisma.TransactionClient): Promise<void> {
  const c: Client = tx ?? dbThuong();
  const dong = await c.verificationToken.findFirst({ where: { identifier: { startsWith: tienToTimVe(userId) } }, orderBy: { expires: "desc" } });
  if (!dong) return;
  const ve = docVe(dong.identifier, dong.token);
  if (!ve || ve.trangThai === "done") return;
  await c.verificationToken.updateMany({
    where: { identifier: dong.identifier, token: dong.token },
    data: { identifier: maDinhDanhVe(userId, "done", ve.hetHanMs) },
  });
}
