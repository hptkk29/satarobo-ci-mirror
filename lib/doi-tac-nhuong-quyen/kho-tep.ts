import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Client, r2DaCauHinh } from "@/lib/storage/r2-client";
import { MIME_TEP_DOI_TAC, TRAN_CO_TEP_DOI_TAC, laKhoaTepDoiTac, vanTayDoiTac, type LoaiTepDoiTac } from "./tep";

// =============================================================================
// KHO GIẤY TỜ ĐỐI TÁC NHƯỢNG QUYỀN — bucket R2 RIÊNG TƯ (Owner 10/12/2026: «làm sẵn, tắt khi chưa có kho»).
//
// Giấy tờ đối tác (hồ sơ năng lực, giấy phép, CCCD người đại diện, hợp đồng) là dữ liệu cá nhân / thương mại ⇒ KHÔNG bao giờ ở bucket
// công khai `R2_BUCKET_NAME` (cdn.satarobo.vn, mọi object tải vô danh). Getter NÉM khi thiếu hoặc trùng bucket module khác — KHÔNG lùi.
// Khuôn: `lib/bao-luu/kho-tep.ts` (đi qua `getR2Client()` chung).
// =============================================================================

export class DoiTacKhoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DoiTacKhoConfigError";
  }
}

const BUCKET_KHAC: readonly (readonly [string, string])[] = [
  ["R2_BUCKET_NAME", "bucket CÔNG KHAI (cdn.satarobo.vn) — giấy tờ sẽ tải được vô danh"],
  ["R2_CHAT_BUCKET_NAME", "bucket ảnh chat"],
  ["R2_ELEARNING_BUCKET_NAME", "bucket đào tạo nội bộ"],
  ["R2_INVOICE_BUCKET_NAME", "bucket hoá đơn điện tử"],
  ["R2_BAOLUU_BUCKET_NAME", "bucket bảo lưu học viên"],
  ["R2_TU_SACH_BUCKET_NAME", "bucket PDF Tủ sách"],
  ["R2_TU_SACH_KHOA_BUCKET_NAME", "bucket khoá Tủ sách"],
];

export function getDoiTacBucket(): string {
  const bucket = (process.env.R2_FRANCHISE_BUCKET_NAME ?? "").trim();
  if (!bucket) throw new DoiTacKhoConfigError("R2_FRANCHISE_BUCKET_NAME chưa đặt — kho giấy tờ đối tác chưa cấu hình");
  for (const [env, nhan] of BUCKET_KHAC) {
    const khac = (process.env[env] ?? "").trim();
    if (khac && khac === bucket) throw new DoiTacKhoConfigError(`R2_FRANCHISE_BUCKET_NAME trùng ${env} — ${nhan}. Phải là bucket riêng.`);
  }
  return bucket;
}

/** KHÔNG ném. Bucket hợp lệ VÀ client R2 chung dựng được. */
export function khoDoiTacDaCauHinh(): boolean {
  try {
    getDoiTacBucket();
  } catch {
    return false;
  }
  return r2DaCauHinh();
}

/** URL PUT ký sẵn — chỉ ký ContentType, TTL bắt buộc; cỡ + loại thật kiểm ở `xacMinhTepDoiTac`. */
export async function kyUrlTaiLenDoiTac(khoa: string, loai: LoaiTepDoiTac, ttlGiay: number): Promise<string> {
  if (!laKhoaTepDoiTac(khoa)) throw new Error("Khoá tệp đối tác không hợp lệ");
  return getSignedUrl(getR2Client(), new PutObjectCommand({ Bucket: getDoiTacBucket(), Key: khoa, ContentType: MIME_TEP_DOI_TAC[loai] }), { expiresIn: ttlGiay });
}

/** URL GET ký sẵn. Người gọi PHẢI đã kiểm quyền + ghi audit TRƯỚC. NÉM khi khoá sai hình dạng (lớp chặn cuối). */
export async function kyUrlTaiVeDoiTac(khoa: string, tenTep: string, ttlGiay: number): Promise<string> {
  if (!laKhoaTepDoiTac(khoa)) throw new Error("Khoá tệp đối tác không hợp lệ — từ chối ký");
  const ten = encodeURIComponent(tenTep);
  return getSignedUrl(
    getR2Client(),
    new GetObjectCommand({ Bucket: getDoiTacBucket(), Key: khoa, ResponseContentDisposition: `attachment; filename*=UTF-8''${ten}` }),
    { expiresIn: ttlGiay },
  );
}

export type KetQuaXacMinhDoiTac = { ok: true; co: number } | { ok: false; thongDiep: string };

/** HEAD lấy cỡ thật → đọc 16 byte đầu → vân tay. Sai ⇒ xoá object (không để rác trong kho) rồi từ chối. */
export async function xacMinhTepDoiTac(khoa: string, loai: LoaiTepDoiTac): Promise<KetQuaXacMinhDoiTac> {
  if (!laKhoaTepDoiTac(khoa)) return { ok: false, thongDiep: "Khoá tệp không hợp lệ" };
  const s3 = getR2Client();
  const Bucket = getDoiTacBucket();
  let co: number;
  try {
    co = Number((await s3.send(new HeadObjectCommand({ Bucket, Key: khoa }))).ContentLength ?? NaN);
  } catch {
    return { ok: false, thongDiep: "Không thấy tệp trên kho — tải lên lại" };
  }
  const tuChoi = async (thongDiep: string): Promise<KetQuaXacMinhDoiTac> => {
    await s3.send(new DeleteObjectCommand({ Bucket, Key: khoa })).catch(() => {});
    return { ok: false, thongDiep };
  };
  if (!Number.isFinite(co)) return tuChoi("Không đọc được cỡ tệp — tải lên lại");
  if (co > TRAN_CO_TEP_DOI_TAC) return tuChoi("Tệp quá lớn (tối đa 15 MB)");
  let dau: Uint8Array;
  try {
    const r = await s3.send(new GetObjectCommand({ Bucket, Key: khoa, Range: "bytes=0-15" }));
    dau = (await r.Body?.transformToByteArray()) ?? new Uint8Array();
  } catch {
    return { ok: false, thongDiep: "Không đọc được tệp — tải lên lại" };
  }
  if (!vanTayDoiTac(loai, dau)) return tuChoi("Nội dung tệp không đúng loại đã khai");
  return { ok: true, co };
}

export async function xoaTepDoiTac(khoa: string): Promise<void> {
  if (!laKhoaTepDoiTac(khoa)) throw new Error("Khoá tệp đối tác không hợp lệ — từ chối xoá");
  await getR2Client().send(new DeleteObjectCommand({ Bucket: getDoiTacBucket(), Key: khoa }));
}
