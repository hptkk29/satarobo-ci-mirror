import { withCron } from "@/lib/cron/handler";
import { chotLuotThiHetHan } from "@/lib/lms/chot-luot-het-han";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// MOBILE-25 — chốt lượt thi lớp offline quá hạn mà không client nào nộp. ⚠️ CHƯA LÊN LỊCH ở môi trường nào (khai ở `lib/cron/dang-ky-cron.test.ts`).
// MẶC ĐỊNH CHỈ BÁO CÁO: ghi thật chỉ khi env `LMS_CHOT_LUOT_THI_GHI=1` (xem `lib/lms/chot-luot-het-han.ts`).
// withCron = verifyCronAuth (CRON_SECRET, sai/thiếu → 401 trước mọi việc) + try/catch JSON có cấu trúc.
export const GET = withCron("lms-chot-luot-thi", async () => ({
  ok: true,
  data: await chotLuotThiHetHan(new Date(), { choPhepGhi: process.env.LMS_CHOT_LUOT_THI_GHI === "1" }),
}));
