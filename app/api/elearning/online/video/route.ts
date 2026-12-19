import { type NextRequest } from "next/server";
import { randomUUID } from "crypto";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { can } from "@/lib/auth/can";
import { fail, ok } from "@/lib/api/response";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { getR2Client } from "@/lib/storage/r2-client";
import { getElearningBucket } from "@/lib/storage/elearning-storage";
import { chanApiKhiTat, chanApiOnlineKhiTat } from "@/lib/elearning/api-gate";
import { ghepPhan, hanLinkKy } from "@/lib/elearning/multipart";
import { docMp4, kiemCodec, THONG_BAO_CODEC } from "@/lib/elearning/mp4-probe";
import { khoaVideoOnline } from "@/lib/elearning-online/video-khoa";
import {
  DINH_DANG_VIDEO_ONLINE,
  VIDEO_ONLINE_CO_PHAN,
  VIDEO_ONLINE_TOI_DA_PHAN,
  duoiVideoOnline,
  khoaThuocBai,
  kiemSoDoVideoOnline,
  kiemTepVideoOnline,
  laDauWebm,
} from "@/lib/elearning-online/video-tai-len";
import { baiNhapDeTaiVideo, khoaDangDuocDung } from "@/lib/elearning-online/video-tai-len-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * E-LEARNING ONLINE — TẢI VIDEO BÀI HỌC (Owner 13/12/2026). Tải NHIỀU PHẦN thẳng từ trình duyệt lên R2 bằng link ký: máy chủ không thấy byte nào
 * (trần body Vercel ~4.5 MB; tệp tới 1 GB). Khuôn giao thức chép từ `app/api/elearning/media/upload` + `xac-minh` (nội bộ), nhưng KHÁC miền:
 * cờ Online, quyền `onl:course:manage`, bài `OnlLesson` thuộc bản NHÁP, khoá trong vùng `online/video/<khoá>/<bài>/`.
 *
 * Gác: cờ chung → cờ Online → phiên SỐNG → `onl:course:manage` → giới hạn tần suất → bài nháp VIDEO → khoá thuộc ĐÚNG bài (mọi bước nhận khoá từ client).
 * Kho: bucket RIÊNG e-learning (`getElearningBucket`, không công khai) — quyết định Owner 13/12, xem `lib/elearning-online/video-tai-len.ts`.
 * Route KHÔNG lưu khoá vào bài: client điền khoá vào ô «Khoá media video» rồi lưu qua `suaBaiAction` (audit + kiểm vùng ở `noi-dung.ts`).
 */

const lessonId = z.string().min(1).max(64);
const khoa = z.string().min(1).max(300);
const uploadId = z.string().min(1).max(1024);

const schema = z.discriminatedUnion("buoc", [
  z.object({
    buoc: z.literal("tao"),
    lessonId,
    filename: z.string().min(1).max(255),
    mime: z.string().max(100),
    sizeBytes: z.number().int().positive(),
    durationSec: z.number().positive().nullable().optional(),
    rong: z.number().int().positive().nullable().optional(),
    cao: z.number().int().positive().nullable().optional(),
  }),
  z.object({ buoc: z.literal("ky-phan"), lessonId, khoa, uploadId, soPhan: z.number().int().min(1).max(VIDEO_ONLINE_TOI_DA_PHAN) }),
  z.object({
    buoc: z.literal("hoan-tat"),
    lessonId,
    khoa,
    uploadId,
    parts: z.array(z.object({ partNumber: z.number().int(), etag: z.string().min(1).max(200) })).min(1).max(VIDEO_ONLINE_TOI_DA_PHAN),
  }),
  z.object({ buoc: z.literal("huy"), lessonId, khoa, uploadId }),
  z.object({ buoc: z.literal("xac-minh"), lessonId, khoa }),
]);

/** Trần lượt đọc header: tệp dị dạng không được làm hàm chạy mãi (cùng trần với nội bộ). */
const TRAN_LUOT_DOC = 6;

export async function POST(req: NextRequest) {
  const chanCo = chanApiKhiTat();
  if (chanCo) return chanCo;
  const chanOnline = chanApiOnlineKhiTat(); // cờ ELEARNING_ONLINE_ENABLED: OFF ⇒ 404 trước mọi thao tác
  if (chanOnline) return chanOnline;
  const session = await requireLiveSession();
  if (!session?.user?.id) return fail("UNAUTHENTICATED", "Chưa đăng nhập", { status: 401 });
  const actor = await resolveActor(session.user.id);
  if (!can(actor, "onl:course:manage")) return fail("PERMISSION_DENIED", "Không có quyền quản lý khoá online", { status: 403 });

  const gioiHan = await rateLimit({ key: `onl-video-upload:${session.user.id}`, max: 200, windowMs: 60 * 60 * 1000 });
  if (!gioiHan.success) return fail("RATE_LIMITED", "Tải quá nhiều lần, thử lại sau ít phút", { status: 429 });

  const than: unknown = await req.json().catch(() => null);
  const parsed = schema.safeParse(than);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return fail("VALIDATION_FAILED", i?.message ?? "Dữ liệu không hợp lệ", { status: 400, field: i?.path.join(".") });
  }
  const input = parsed.data;

  const bai = await baiNhapDeTaiVideo(db, input.lessonId);
  if (!bai.ok) return fail(bai.ma, bai.thongBao, { status: bai.ma === "BAI_KHONG_TON_TAI" ? 404 : 409 });
  // Mọi bước sau "tao" nhận khoá từ client ⇒ khoá phải thuộc ĐÚNG bài này (cùng mã 404: không lộ khoá khác có tồn tại).
  if (input.buoc !== "tao" && !khoaThuocBai(input.khoa, bai.courseId, bai.lessonStableId)) {
    return fail("NOT_FOUND", "Không tìm thấy tệp", { status: 404 });
  }

  let bucket: string;
  try {
    bucket = getElearningBucket();
  } catch {
    return fail("STORAGE_UNCONFIGURED", "Kho media chưa được cấu hình", { status: 503 });
  }
  const s3 = getR2Client();
  const khoaClient = input.buoc === "tao" ? null : input.khoa;
  /**
   * Xoá tệp KHÔNG đạt. Chỉ xoá khi không bài Online nào trỏ tới khoá này: `stableId` giữ nguyên qua các bản nên vùng khoá của bài nháp
   * cũng là vùng của bài đang phát hành — xác minh lại một `mediaRef` đang chạy mà xoá là mất video của học viên. Không đọc được DB ⇒ KHÔNG xoá.
   */
  const xoa = async () => {
    if (!khoaClient) return;
    const dangDung = await khoaDangDuocDung(db, khoaClient).catch(() => true);
    if (dangDung) return;
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: khoaClient })).catch(() => undefined);
  };

  if (input.buoc === "tao") {
    const kt = kiemTepVideoOnline({ filename: input.filename, mime: input.mime, sizeBytes: input.sizeBytes, durationSec: input.durationSec, rong: input.rong, cao: input.cao });
    if (!kt.ok) return fail(kt.ma, kt.thongBao, { status: 400, field: "filename" });
    const k = khoaVideoOnline(bai.courseId, bai.lessonStableId, randomUUID(), kt.duoi);
    if (!khoaThuocBai(k, bai.courseId, bai.lessonStableId)) return fail("INTERNAL", "Không tạo được khoá video cho bài này", { status: 500 });
    const soPhan = Math.max(1, Math.ceil(input.sizeBytes / VIDEO_ONLINE_CO_PHAN));
    const kq = await s3.send(new CreateMultipartUploadCommand({ Bucket: bucket, Key: k, ContentType: DINH_DANG_VIDEO_ONLINE[kt.duoi] }));
    return ok({ khoa: k, uploadId: kq.UploadId, soPhan, partSize: VIDEO_ONLINE_CO_PHAN, hanGiay: hanLinkKy({ soPhan }) });
  }

  if (input.buoc === "ky-phan") {
    const han = hanLinkKy({ soPhan: input.soPhan });
    const links: { partNumber: number; url: string }[] = [];
    for (let n = 1; n <= input.soPhan; n += 1) {
      links.push({
        partNumber: n,
        url: await getSignedUrl(s3, new UploadPartCommand({ Bucket: bucket, Key: input.khoa, UploadId: input.uploadId, PartNumber: n }), { expiresIn: han }),
      });
    }
    return ok({ links, hanGiay: han });
  }

  if (input.buoc === "hoan-tat") {
    // Sắp lại + kiểm liên tục TRƯỚC khi gọi R2: thiếu/sai thứ tự phần thì R2 vẫn ghép ra một tệp hỏng nội dung mà không báo lỗi.
    const ghep = ghepPhan(input.parts);
    if (!ghep.ok) return fail(ghep.code, ghep.message, { status: 400, field: "parts" });
    await s3.send(
      new CompleteMultipartUploadCommand({
        Bucket: bucket,
        Key: input.khoa,
        UploadId: input.uploadId,
        MultipartUpload: { Parts: ghep.parts.map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })) },
      }),
    );
    // Link ký phần KHÔNG giới hạn cỡ mỗi phần ⇒ cỡ THẬT chỉ biết sau khi ghép. Ép trần dung lượng NGAY ở đây (không chờ bước xác minh do client gọi).
    const dau = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: input.khoa }));
    const co = kiemSoDoVideoOnline({ sizeBytes: Number(dau.ContentLength ?? 0) });
    if (!co.ok) {
      await xoa();
      return fail(co.ma, co.thongBao, { status: 400 });
    }
    return ok({ khoa: input.khoa, canXacMinh: true });
  }

  if (input.buoc === "huy") {
    await s3.send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: input.khoa, UploadId: input.uploadId }));
    return ok({ daHuy: true });
  }

  // ── xác minh: đọc LẠI tệp đã ghép bằng Range (cỡ, thời lượng, khung, codec THẬT). Tệp không đạt ⇒ xoá (qua `xoa`: bỏ qua khoá đang được bài nào dùng).
  const docKhoang = async (tu: number, dai: number) => {
    const r = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: input.khoa, Range: `bytes=${tu}-${tu + dai - 1}` }));
    const b = await (r.Body as { transformToByteArray: () => Promise<Uint8Array> }).transformToByteArray();
    return { b, coTep: Number(r.ContentRange?.split("/")[1] ?? 0) };
  };
  const duoi = duoiVideoOnline(input.khoa);

  try {
    if (duoi === "webm") {
      const { b, coTep } = await docKhoang(0, 64);
      if (!laDauWebm(b)) {
        await xoa();
        return fail("SAI_DINH_DANG", "Tệp không phải WebM thật — đổi tên đuôi tệp không đổi được định dạng", { status: 400 });
      }
      const so = kiemSoDoVideoOnline({ sizeBytes: coTep });
      if (!so.ok) {
        await xoa();
        return fail(so.ma, so.thongBao, { status: 400 });
      }
      // WebM: thời lượng/codec KHÔNG đọc được ở máy chủ (Owner chấp nhận 13/12) ⇒ `durationSec: null`, client giữ số trình duyệt đọc.
      return ok({ khoa: input.khoa, sizeBytes: coTep, durationSec: null, rong: null, cao: null, daXacMinhThoiLuong: false });
    }

    let tu = 0;
    let dai = 65536;
    let coTep = 0;
    let kq: ReturnType<typeof docMp4> | null = null;
    for (let i = 0; i < TRAN_LUOT_DOC; i += 1) {
      const r = await docKhoang(tu, dai);
      if (r.coTep) coTep = r.coTep;
      kq = docMp4(r.b, tu, coTep);
      if (kq.xong || "loi" in kq) break;
      tu = kq.canDoc.tu;
      dai = Math.min(kq.canDoc.dai, 4 * 1024 * 1024);
    }
    if (!kq || !kq.xong) {
      await xoa();
      const ma = kq && "loi" in kq ? kq.loi : "HONG";
      return fail(ma, ma === "KHONG_PHAI_MP4" ? "Tệp không phải MP4/MOV thật — đổi tên đuôi tệp không đổi được định dạng" : "Không đọc được thông tin video trong tệp — thử xuất lại tệp", { status: 400 });
    }
    // Codec H.264 (+ AAC nếu có tiếng): định dạng phát được trên mọi trình duyệt. MOV quay bằng iPhone thường là HEVC ⇒ bị từ chối kèm hướng dẫn.
    const codec = kiemCodec(kq);
    if (!codec.ok) {
      await xoa();
      return fail(codec.code, THONG_BAO_CODEC[codec.code], { status: 400 });
    }
    const so = kiemSoDoVideoOnline({ sizeBytes: coTep, durationSec: kq.durationSec, rong: kq.rong, cao: kq.cao });
    if (!so.ok) {
      await xoa();
      return fail(so.ma, so.thongBao, { status: 400 });
    }
    return ok({ khoa: input.khoa, sizeBytes: coTep, durationSec: kq.durationSec, rong: kq.rong, cao: kq.cao, daXacMinhThoiLuong: kq.durationSec !== null });
  } catch {
    return fail("NOT_FOUND", "Không đọc được tệp vừa tải", { status: 404 });
  }
}
