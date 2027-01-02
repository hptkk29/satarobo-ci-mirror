/**
 * LUẬT THUẦN cho script QA chỉ-TEST `scripts/disc/tao-lien-ket-ho-so-qa.ts` (HF4 D7, 02/12/2026).
 *
 * Mục đích: TEST không gửi email thật ⇒ QA không có liên kết `/disc/xem#token` để mở HỒ SƠ ĐẦY ĐỦ. Script cấp một token hồ sơ cho
 * bài DISC của một SĐT QA (dãy giả), theo ĐÚNG hàm cấp token của luồng email (`taoTokenHoSo`, `hanLienKet` — `email-ho-so.ts`), rồi in liên kết.
 *
 * Chặn (fail-closed, phải có dấu hiệu DƯƠNG của môi trường thử, không chỉ «không phải PROD»):
 *  · SĐT chỉ trong dãy QA 0900000300–0900000399 (không bao giờ chạm bài của phụ huynh thật);
 *  · gốc URL: `--moi-truong=test` ⇒ đúng `https://test.satarobo.vn`; `local` ⇒ `http(s)://localhost|127.0.0.1[:cổng]`; host khác ⇒ từ chối;
 *  · tên DB do chính server trả (`current_database()`) qua `chotMoiTruong` (PROD `satarobo` luôn bị từ chối) — kiểm ở script;
 *  · bài đã xoá / đã nhận vào tài khoản / hết hạn giữ ⇒ từ chối (đúng các điều kiện `moHoSo` sẽ từ chối).
 * KHÔNG gửi thư; KHÔNG đặt `SENT` (không giả «đã gửi»): trạng thái chỉ đổi sang `QUEUED` khi đang khác `SENT/QUEUED` — mức tối thiểu để `moHoSo` mở.
 */
import { CONG_TUNNEL_PROD } from "@/lib/security/url-db-cuc-bo";
import { hanLienKet, taoTokenHoSo } from "./email-ho-so";

export const HOST_TEST = "test.satarobo.vn";
const HOST_LOCAL = ["localhost", "127.0.0.1"];

/** Dãy SĐT QA được cấp cho đợt HF4: 0900000300–0900000399. Ngoài dãy ⇒ từ chối. */
export function laSdtQa(sdt: unknown): sdt is string {
  return typeof sdt === "string" && /^09000003\d\d$/.test(sdt.replace(/[\s.-]/g, ""));
}

export type KetQuaChotGoc = { ok: true; goc: string } | { ok: false; thongBao: string };

export function chotGocQa(moiTruong: "test" | "local", goc: unknown): KetQuaChotGoc {
  if (typeof goc !== "string" || !goc) return { ok: false, thongBao: "Phải khai --goc=<URL gốc> (vd https://test.satarobo.vn)." };
  let u: URL;
  try {
    u = new URL(goc);
  } catch {
    return { ok: false, thongBao: "--goc không phải URL hợp lệ." };
  }
  if (u.pathname !== "/" || u.search || u.hash || u.username || u.password) return { ok: false, thongBao: "--goc chỉ là gốc (không đường dẫn/tham số)." };
  if (moiTruong === "test") {
    return u.protocol === "https:" && u.hostname === HOST_TEST && !u.port
      ? { ok: true, goc: `https://${HOST_TEST}` }
      : { ok: false, thongBao: `--moi-truong=test chỉ nhận --goc=https://${HOST_TEST}.` };
  }
  return (u.protocol === "http:" || u.protocol === "https:") && HOST_LOCAL.includes(u.hostname)
    ? { ok: true, goc: u.origin }
    : { ok: false, thongBao: "--moi-truong=local chỉ nhận --goc=http://localhost[:cổng] hoặc 127.0.0.1." };
}

/**
 * Tín hiệu môi trường thứ hai — ĐO từ env của nơi chạy, không do người chạy khai (tên DB một mình không đủ, REL-12):
 *  · chuỗi DB nào (DATABASE_URL/DIRECT_URL) dùng cổng tunnel PROD (`CONG_TUNNEL_PROD`) ⇒ từ chối;
 *  · test ⇒ gốc ứng dụng của CHÍNH môi trường (`gocUngDungEmail`: NEXTAUTH_URL/AUTH_URL/NEXT_PUBLIC_APP_URL) phải là https://test.satarobo.vn
 *    ⇒ script phải chạy trên hạ tầng TEST; máy dev trỏ tunnel TEST (gốc localhost) bị từ chối;
 *  · local ⇒ DATABASE_URL phải là Postgres trên máy (`laDbCucBo`).
 */
export function chotEnvQa(
  moiTruong: "test" | "local",
  e: { congTunnel: (url: string) => string | null; laDbCucBo: (url: string) => boolean; databaseUrl: string | undefined; directUrl: string | undefined; gocUngDung: string | null },
): { ok: true } | { ok: false; thongBao: string } {
  for (const u of [e.databaseUrl, e.directUrl]) {
    if (u && e.congTunnel(u) === CONG_TUNNEL_PROD) return { ok: false, thongBao: "Chuỗi DB trỏ cổng tunnel PROD." };
  }
  if (!e.databaseUrl) return { ok: false, thongBao: "Thiếu DATABASE_URL." };
  if (moiTruong === "test") {
    return e.gocUngDung === `https://${HOST_TEST}`
      ? { ok: true }
      : { ok: false, thongBao: `Gốc ứng dụng của môi trường này không phải https://${HOST_TEST} — chỉ chạy trên hạ tầng TEST.` };
  }
  return e.laDbCucBo(e.databaseUrl) && (!e.directUrl || e.laDbCucBo(e.directUrl))
    ? { ok: true }
    : { ok: false, thongBao: "--moi-truong=local chỉ chạy với Postgres trên máy (không tunnel)." };
}

export type BaiQa = {
  id: string;
  claimStatus: string;
  deletedAt: Date | null;
  retainUntil: Date;
  emailStatus: "NONE" | "VERIFICATION_REQUIRED" | "QUEUED" | "SENT" | "FAILED";
  emailVerifyTokenHash: string | null;
};

export type KeHoachLienKet =
  | { ok: true; token: string; hash: string; hetHan: Date; emailStatusMoi: "QUEUED" | "SENT"; doiTrangThai: boolean }
  | { ok: false; thongBao: string };

export function keHoachLienKetQa(bai: BaiQa | null, now: Date, ngauNhien?: () => string): KeHoachLienKet {
  if (!bai) return { ok: false, thongBao: "Không có bài DISC nào còn hiệu lực của SĐT QA này (làm khảo sát trên TEST trước; khoá DISC của env nơi chạy phải là của TEST)." };
  if (bai.deletedAt) return { ok: false, thongBao: "Bài đã xoá — không cấp liên kết." };
  if (bai.claimStatus !== "PENDING_CLAIM") return { ok: false, thongBao: "Bài đã nhận vào tài khoản — hồ sơ đọc ở Cổng PH, liên kết email không mở được." };
  if (bai.retainUntil.getTime() <= now.getTime()) return { ok: false, thongBao: "Bài đã hết hạn giữ — không cấp liên kết." };
  const t = taoTokenHoSo(bai.id, ngauNhien);
  const daMoDuoc = bai.emailStatus === "SENT" || bai.emailStatus === "QUEUED";
  return { ok: true, token: t.token, hash: t.hash, hetHan: hanLienKet(now, bai.retainUntil), emailStatusMoi: daMoDuoc ? bai.emailStatus as "SENT" | "QUEUED" : "QUEUED", doiTrangThai: !daMoDuoc };
}

/** Token ở FRAGMENT như thư thật: trình duyệt không gửi phần sau `#` lên máy chủ. */
export const lienKetHoSo = (goc: string, token: string) => `${goc}/disc/xem#${token}`;
