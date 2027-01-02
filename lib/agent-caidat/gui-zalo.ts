import "server-only";
// Gửi Zalo chủ động tới người nhận đã khai (CEO) bằng nick hotline trên ZaloCRM.
// Ba công tắc phải cùng bật: ZALOCRM_ENABLED, «gửi tin thật» Zalo cá nhân, và công tắc của màn này.
// ZaloCRM vẫn áp luật đồng ý nhận tin + trần chống khoá nick của nó — không lách.

import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { isZalocrmEnabled } from "@/lib/flags";
import { goiZalocrm, guiTinZalocrm, layHoiThoaiZalocrm } from "@/lib/integrations/zalocrm/client";
import { docDanhSachNickTraVe, DUONG_DAN_DANH_SACH_NICK } from "@/lib/integrations/zalocrm/nick-admin";
import { getSetting } from "@/lib/settings/service";
import { docCauHinh } from "./kho";
import { timHoiThoaiTheoSo } from "./hoi-thoai";

export type NickZalo = ReturnType<typeof docDanhSachNickTraVe>[number];

export async function layNickZalo(orgCode: string): Promise<{ ok: true; nick: NickZalo[] } | { ok: false; loi: string }> {
  const kq = await goiZalocrm<unknown>({ orgCode, duongDan: DUONG_DAN_DANH_SACH_NICK });
  return kq.ok ? { ok: true, nick: docDanhSachNickTraVe(kq.data) } : { ok: false, loi: kq.thongDiep };
}

export async function timThreadNguoiNhan(
  orgCode: string,
  so: string,
  nickId: string,
): Promise<{ ok: true; threadId: string; nickId: string } | { ok: false; loi: string }> {
  const kq = await layHoiThoaiZalocrm(orgCode, { limit: 100 });
  if (!kq.ok) return { ok: false, loi: kq.thongDiep };
  const h = timHoiThoaiTheoSo(kq.data?.conversations ?? [], so, nickId);
  return h
    ? { ok: true, ...h }
    : { ok: false, loi: "Chưa thấy hội thoại. Người nhận hãy nhắn một tin tới hotline rồi bấm tìm lại." };
}

export async function guiZaloNguoiNhan(noiDung: string): Promise<{ ok: true; ghiChu: string } | { ok: false; loi: string }> {
  const { zalo } = await docCauHinh();
  if (!zalo.bat) return { ok: false, loi: "Bộ gửi Zalo đang tắt." };
  if (!zalo.orgCode || !zalo.nickId || !zalo.threadId) return { ok: false, loi: "Chưa khai đủ tổ chức, nick hotline và hội thoại người nhận." };
  if (!isZalocrmEnabled()) return { ok: false, loi: "Máy chủ chưa bật ZaloCRM (ZALOCRM_ENABLED)." };
  if ((await getSetting("inbox.zaloCaNhanLive")) !== true) {
    return { ok: false, loi: "Chưa bật «Zalo cá nhân: gửi tin THẬT» ở Cấu hình vận hành." };
  }
  const noi = noiDung.trim();
  if (!noi) return { ok: false, loi: "Nội dung trống." };

  // Khoá chống gửi đôi: cùng nội dung tới cùng hội thoại trong cùng một phút chỉ đi một lần.
  const khoa = createHash("sha256").update(`${zalo.threadId}|${noi}|${Math.floor(Date.now() / 60_000)}`).digest("hex").slice(0, 32);
  const kq = await guiTinZalocrm(zalo.orgCode, { zaloAccountId: zalo.nickId, threadId: zalo.threadId, content: noi, idempotencyKey: `agent-${khoa}` });
  // Cùng luật với provider: thiếu `msgId` thì KHÔNG được coi là đã gửi.
  const daNhan = kq.ok && kq.data?.success !== false;
  const ok = daNhan && Boolean(kq.data?.msgId);

  // Nhật ký KHÔNG chứa số điện thoại hay nội dung tin.
  await db.integrationLog.create({
    data: {
      provider: "ZALO_AGENT",
      action: "SEND",
      status: ok ? "SUCCESS" : daNhan ? "PENDING" : "FAILED",
      requestPayload: { orgCode: zalo.orgCode, soKyTu: noi.length },
      errorMessage: ok ? null : daNhan ? "Không có mã tin — chưa xác nhận." : kq.ok ? "ZaloCRM báo không gửi được." : kq.thongDiep,
    },
  });

  if (ok) return { ok: true, ghiChu: "Đã gửi." };
  if (daNhan) return { ok: false, loi: "Chưa xác nhận được tin đã đi — kiểm tra điện thoại trước khi gửi lại." };
  const loi = kq.ok ? "ZaloCRM báo không gửi được." : kq.thongDiep;
  return { ok: false, loi: !kq.ok && kq.httpStatus === 403 ? `${loi} Thường do người nhận chưa được đánh dấu đồng ý nhận tin.` : loi };
}
