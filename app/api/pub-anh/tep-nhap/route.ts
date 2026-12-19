import { NextResponse, type NextRequest } from "next/server";
import { requireLiveSession } from "@/lib/auth/live-session";
import { assertPermission } from "@/lib/auth/check-permission";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { PUB_ANH_NHAP_PAGE_KEY } from "@/lib/pub-anh/nhap-thuan";
import { PUB_ANH_VT_NHAP_PAGE_KEY } from "@/lib/pub-anh/vi-tri-thuan";
import { TEP_NHAP_TOI_DA, nhanDangAnh } from "@/lib/pub-anh/tep-nhap-thuan";
import { donTepNhapMoCoi, luuTepNhap } from "@/lib/pub-anh/tep-nhap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KHONG_CACHE = { "Cache-Control": "private, no-store" };

/**
 * POST /api/pub-anh/tep-nhap (multipart: file) — tải ảnh NHÁP của Media Studio vào kho riêng tư (KHÔNG lên bucket công khai).
 * Cổng: phiên còn sống (khoá/xoá/đổi mật khẩu ⇒ 401) → `site-content:edit`. Byte được nhận dạng lại ở máy chủ (WebP/PNG/JPEG),
 * trần `TEP_NHAP_TOI_DA`. Trả `{ url: "/api/pub-anh/tep-nhap/<mã>" }` để client gọi tiếp server action lưu nháp.
 */
export async function POST(req: NextRequest) {
  const session = await requireLiveSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401, headers: KHONG_CACHE });
  try {
    await assertPermission("site-content:edit");
  } catch {
    return NextResponse.json({ error: "Không có quyền" }, { status: 403, headers: KHONG_CACHE });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Body không hợp lệ (cần multipart/form-data)" }, { status: 400, headers: KHONG_CACHE });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Thiếu tệp ảnh" }, { status: 400, headers: KHONG_CACHE });
  if (file.size > TEP_NHAP_TOI_DA) return NextResponse.json({ error: `Ảnh quá lớn (tối đa ${TEP_NHAP_TOI_DA / 1024 / 1024} MB)` }, { status: 413, headers: KHONG_CACHE });
  const byte = new Uint8Array(await file.arrayBuffer());
  const mime = nhanDangAnh(byte);
  if (!mime) return NextResponse.json({ error: "Chỉ nhận ảnh WebP, JPG hoặc PNG" }, { status: 400, headers: KHONG_CACHE });

  const sdb = scopedDb(await resolveActor(session.user.id));
  await donTepNhapMoCoi(sdb, [PUB_ANH_NHAP_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY], new Date()).catch(() => 0);
  const url = await luuTepNhap(sdb, session.user.id, byte, mime);
  return NextResponse.json({ url }, { headers: KHONG_CACHE });
}
