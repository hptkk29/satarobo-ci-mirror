/**
 * API DUY NHẤT mở được khi máy đang ở tay bé (`lib/portal/khoa-be.ts`). Là route chứ không phải Server Action vì mã action là toàn cục: đang khoá thì
 * proxy chặn mọi action. Bé nào, cách làm nào lấy từ COOKIE ĐÃ KÝ, không từ thân yêu cầu ⇒ không nộp thay hay đọc bài của anh chị em được.
 * Phản hồi không bao giờ có điểm, nhãn hay dữ liệu của người khác: kết quả chỉ hiện ở trang của ba mẹ sau khi nhập đúng PIN.
 */
import { NextResponse } from "next/server";
import { z } from "zod";

import { docPhienDisc } from "@/app/(portal)/portal/disc/_lib/phien-disc";
import { luuNhap, nopBaiSo, xacNhanPin } from "@/lib/disc/so-gia-dinh/ghi";
import { datKhoaBe, docKhoaBe, goKhoaBe } from "@/lib/portal/khoa-be-may-chu";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";

const bai = { ve: z.string().min(1).max(20_000), traLoi: z.record(z.string(), z.number()) };
const thanSchema = z.discriminatedUnion("viec", [
  z.object({ viec: z.literal("luu"), ...bai }),
  z.object({ viec: z.literal("nop"), ...bai }),
  z.object({ viec: z.literal("mo-khoa"), pin: z.string().max(8) }),
]);

const tra = (than: object, status = 200) => NextResponse.json(than, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  const chan = chanYeuCauNgoaiTrang(req.headers, "disc-che-do-be");
  if (chan) return tra({ ok: false }, chan.status);
  const phien = await docPhienDisc({ choBe: true });
  if (!phien.ok) return tra({ ok: false, error: phien.loai === "CO_TAT" ? "Tính năng chưa mở." : "Phiên đăng nhập đã hết. Nhờ ba mẹ đăng nhập lại." }, phien.loai === "CO_TAT" ? 404 : 401);
  const khoa = await docKhoaBe(phien.userId);
  if (!khoa) return tra({ ok: false, error: "Máy không ở chế độ trẻ em." }, 409);
  const p = thanSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return tra({ ok: false, error: "Thông tin chưa hợp lệ." }, 400);

  const bayGio = new Date();
  if (p.data.viec === "mo-khoa") {
    const r = await xacNhanPin(phien.userId, { pin: p.data.pin }, bayGio);
    // Sổ / PIN không còn (xoá từ máy khác) thì không mã nào đúng được nữa ⇒ nhả khoá; dữ liệu gia đình cũng không còn để bảo vệ.
    if (!r.ok && r.loi !== "KHONG_CO_SO" && r.loi !== "CHUA_DAT_PIN") return tra({ ok: false, error: r.thongBao });
    await goKhoaBe();
    const nguoi = encodeURIComponent(khoa.thanhVienId);
    if (khoa.trangThai === "cho-chon") return tra({ ok: true, toi: `/portal/disc/lam-bai?nguoi=${nguoi}&cach=TU_LAM&choChon=1` });
    return tra({ ok: true, toi: khoa.trangThai === "xong" ? `/portal/disc?muc=ca-nhan&nguoi=${nguoi}` : "/portal/disc" });
  }

  if (khoa.trangThai !== "lam") return tra({ ok: false, error: "Bài này đã nộp rồi." }, 409);
  const vao = { thanhVienId: khoa.thanhVienId, cachLam: "TU_LAM", ve: p.data.ve, traLoi: p.data.traLoi };
  const r = p.data.viec === "luu" ? await luuNhap(phien.userId, vao, bayGio) : await nopBaiSo(phien.userId, vao, bayGio);
  // Chưa rõ xu hướng: chưa ghi kết quả, lựa chọn lưu là của ba mẹ. Bé chỉ thấy lời cảm ơn như mọi lần.
  if (!r.ok && r.loi === "CHUA_RO") {
    const giu = await luuNhap(phien.userId, vao, bayGio);
    if (!giu.ok) return tra({ ok: false, error: giu.thongBao });
    await datKhoaBe({ ...khoa, trangThai: "cho-chon" });
    return tra({ ok: true });
  }
  if (!r.ok) return tra({ ok: false, error: r.thongBao });
  if (p.data.viec === "nop") await datKhoaBe({ ...khoa, trangThai: "xong" });
  return tra({ ok: true });
}
