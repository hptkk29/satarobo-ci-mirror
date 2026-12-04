import { fail } from "@/lib/api/response";
import { chayDaDangNhap, chayDaDangNhapCoThan, traThanhCong } from "@/lib/mobile-api/cong";
import { guiTin, guiTinSchema, layTinNhan, locTinSchema } from "@/lib/mobile-api/dich-vu/chat";

export const dynamic = "force-dynamic";

/** GET /api/mobile/v1/chat/conversations/:id/messages[?truoc=&soLuong=] — tin nhắn (MỚI → CŨ), cuộn lên bằng con trỏ `truoc` (= `conTro` trang trước). Không phải thành viên ⇒ 404.
 * `?khoaGuiLai=<uuid>` = đọc trạng thái một lượt gửi (chỉ tin của chính mình, thêm `khoa.daGhiNhan`) — dùng sau khi mất phản hồi (MOBILE-15). */
export async function GET(req: Request, ctx: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await ctx.params;
  const loc = locTinSchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  return chayDaDangNhap(req, async (nguoi) => {
    if (!loc.success) {
      const dau = loc.error.issues[0];
      return fail("VALIDATION", dau?.message || "Tham số không hợp lệ.", { status: 400, field: dau?.path.join(".") || undefined, headers: { "Cache-Control": "no-store" } });
    }
    return traThanhCong(await layTinNhan(nguoi, conversationId, loc.data));
  });
}

/**
 * POST { noiDung, khoaGuiLai: UUID, traLoiId?: UUID, tepDinhKem?: [...] } — gửi tin. Idempotent theo `khoaGuiLai`: gửi lại y hệt ⇒ đúng tin đã lưu, `trungLap:true`; cùng khoá khác nội dung ⇒ 409 `IDEMPOTENCY_CONFLICT`.
 * Giới hạn 20 tin MỚI/phút (web). Hội thoại đã lưu trữ/khoá ⇒ tin mới 409 `CHAT_KHONG_GUI_DUOC`. Hợp đồng: `docs/mobile-integration/HOP-DONG-TOAN-VEN-TIN-NHAN-CHAT-MOB15-2911.md`.
 */
export async function POST(req: Request, ctx: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await ctx.params;
  return chayDaDangNhapCoThan(req, guiTinSchema, async (nguoi, _ctx, thanDl) => traThanhCong(await guiTin(nguoi, conversationId, thanDl)));
}
