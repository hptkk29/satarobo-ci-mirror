import "server-only";
import { randomBytes } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getPublicUrl, getR2Bucket, getR2Client } from "@/lib/storage/r2-client";
import type { scopedDb } from "@/lib/db-scope";
import {
  PUB_ANH_TEP_NHAP_PAGE_KEY,
  TEP_MO_COI_SAU_MS,
  dongGoiTep,
  khoaKhoKhiXuatBan,
  maTepCuaGiaTriNhap,
  maTepNhap,
  phanTichTep,
  urlTepNhap,
  type MimeAnh,
} from "./tep-nhap-thuan";

// Kho tệp ảnh NHÁP riêng tư — xem `tep-nhap-thuan.ts` (vì sao không dùng bucket công khai). Mọi hàm nhận `sdb` của người gọi
// (đã qua cổng `site-content:edit`); `SitePageContent` là model toàn cục (∉ SCOPED_MODELS), `scopedDb` chỉ giữ nếp ghi admin.

type Sdb = ReturnType<typeof scopedDb>;
/** Client trong `sdb.$transaction(async (tx) => …)` — cùng kiểu với `Tx` của hai tệp action. */
export type Tx = Parameters<Parameters<Sdb["$transaction"]>[0]>[0];

const khoa = (ma: string) => ({ pageKey_contentKey: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: ma } });

/** Lưu byte ảnh (đã nhận dạng) thành tệp nháp; trả URL nội bộ. */
export async function luuTepNhap(sdb: Sdb, uid: string, byte: Uint8Array, mime: MimeAnh): Promise<string> {
  const ma = randomBytes(16).toString("hex");
  await sdb.sitePageContent.create({
    data: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: ma, contentValue: dongGoiTep({ mime, b64: Buffer.from(byte).toString("base64"), luc: new Date().toISOString() }), updatedById: uid },
  });
  return urlTepNhap(ma);
}

export async function tepNhapTonTai(sdb: Tx, url: string): Promise<boolean> {
  const ma = maTepNhap(url);
  if (!ma) return false;
  return (await sdb.sitePageContent.count({ where: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: ma } })) > 0;
}

/** Đọc byte tệp nháp (xuất bản). */
export async function docTepNhap(sdb: Sdb, ma: string): Promise<{ mime: MimeAnh; byte: Buffer } | null> {
  const d = await sdb.sitePageContent.findUnique({ where: khoa(ma), select: { contentValue: true } });
  const t = d ? phanTichTep(d.contentValue) : null;
  return t ? { mime: t.mime, byte: Buffer.from(t.b64, "base64") } : null;
}

/** Xoá tệp nháp mà giá trị nháp CŨ trỏ tới, nếu nó khác tệp của giá trị MỚI (ghi đè / bỏ nháp / về ảnh gốc / xuất bản). */
export async function xoaTepCuaNhapCu(sdb: Tx, giaTriCu: string | null | undefined, giaTriMoi: string | null): Promise<void> {
  const cu = maTepCuaGiaTriNhap(giaTriCu);
  if (!cu || cu === maTepCuaGiaTriNhap(giaTriMoi)) return;
  await sdb.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: cu } });
}

/**
 * Dọn tệp nháp MỒ CÔI (tải lên xong nhưng lưu nháp thất bại / bị bỏ giữa chừng): không nháp nào trỏ tới VÀ cũ hơn
 * `TEP_MO_COI_SAU_MS`. Gọi mỗi lần tải tệp mới (bảng nhỏ: một dòng mỗi nháp đang mở). Trả số dòng đã xoá.
 */
export async function donTepNhapMoCoi(sdb: Sdb, cacPageKeyNhap: readonly string[], bayGio: Date): Promise<number> {
  const tep = await sdb.sitePageContent.findMany({
    where: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, updatedAt: { lt: new Date(bayGio.getTime() - TEP_MO_COI_SAU_MS) } },
    select: { contentKey: true },
  });
  if (!tep.length) return 0;
  const nhap = await sdb.sitePageContent.findMany({ where: { pageKey: { in: [...cacPageKeyNhap] } }, select: { contentValue: true } });
  const dangDung = new Set(nhap.map((n) => maTepCuaGiaTriNhap(n.contentValue)).filter((x): x is string => !!x));
  const xoa = tep.map((t) => t.contentKey).filter((m) => !dangDung.has(m));
  if (!xoa.length) return 0;
  const kq = await sdb.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_TEP_NHAP_PAGE_KEY, contentKey: { in: xoa } } });
  return kq.count;
}

/**
 * XUẤT BẢN: đẩy byte tệp nháp lên bucket công khai, trả `{url CDN, khoá}`. Gọi TRƯỚC giao dịch; giao dịch lỗi ⇒ `goDoiTuongKho(khoa)`
 * (không để lại tệp công khai của một lần xuất bản hỏng).
 */
export async function dayTepNhapLenKho(sdb: Sdb, url: string, nhan: string): Promise<{ url: string; khoa: string } | null> {
  const ma = maTepNhap(url);
  const t = ma ? await docTepNhap(sdb, ma) : null;
  if (!t) return null;
  const k = khoaKhoKhiXuatBan(nhan, t.mime, new Date(), randomBytes(4).toString("hex"));
  await getR2Client().send(new PutObjectCommand({ Bucket: getR2Bucket(), Key: k, Body: t.byte, ContentType: t.mime }));
  return { url: getPublicUrl(k), khoa: k };
}

/** Gỡ đối tượng vừa đẩy (giao dịch xuất bản thất bại). Best-effort: lỗi R2 chỉ để lại một tệp mà sweeper sẽ thấy. */
export async function goDoiTuongKho(k: string): Promise<void> {
  await getR2Client()
    .send(new DeleteObjectCommand({ Bucket: getR2Bucket(), Key: k }))
    .catch((e: unknown) => console.error("[pub-anh] không gỡ được tệp xuất bản hỏng", k, e instanceof Error ? e.message : e));
}
