"use server";

import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth/check-permission";
import { khoaMucCuaTrang, kiemNoiDungJson, laTrangNoiDungJson } from "@/lib/public-site/noi-dung-trang";
import { oCuaTrang } from "./trang-cho-phep";

interface SaveInput {
  pageKey: string;
  contentKey: string;
  contentValue: string;
}

/**
 * PHONG BÌ của lời gọi (input Server Action đến từ client — KHÔNG được tin kiểu): parse bằng Zod SAU auth/quyền, TRƯỚC khi đọc bất kỳ thuộc tính nào.
 * `contentValue` không phải chuỗi / thiếu khoá / không phải object ⇒ từ chối (không ném `.trim` trên giá trị lạ). Trần 400 000 ký tự = trần JSON của một mục.
 */
/** pageKey có luồng duyệt riêng — KHÔNG ghi qua `saveSiteContentAction`. */
const laKhoaCoLuongRieng = (pageKey: string): boolean => pageKey === "nhuong-quyen" || pageKey.startsWith("nhuong-quyen-");

const phongBi = z.object({ pageKey: z.string().max(200), contentKey: z.string().max(200), contentValue: z.string().max(400_000) });

// Upsert SitePageContent row. Empty value → delete row (revert to fallback).
export async function saveSiteContentAction(
  input: SaveInput,
): Promise<{ ok: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  try {
    await assertPermission("site-content:edit");
  } catch {
    return { ok: false, error: "Không có quyền" };
  }

  const pb = phongBi.safeParse(input);
  if (!pb.success) return { ok: false, error: "Dữ liệu gửi lên không hợp lệ" };
  const { pageKey, contentKey } = pb.data;
  let { contentValue } = pb.data;

  if (!pageKey || !contentKey) {
    return { ok: false, error: "Thiếu pageKey hoặc contentKey" };
  }

  // Trang nhượng quyền có LUỒNG DUYỆT riêng — cửa ghi thô này không được vòng qua: `/nhuong-quyen` chỉ lên trang khi SUPER_ADMIN duyệt
  // (Owner 10/12/2026, màn `/site-content/nhuong-quyen`).
  if (laKhoaCoLuongRieng(pageKey)) {
    return { ok: false, error: "Trang này sửa ở màn riêng (nháp → duyệt), không sửa ở đây" };
  }
  // ALLOWLIST (11/12/2026): chỉ đúng trang + ô màn này hiển thị. Hero (`pub-hero*`), ảnh public (`pub-anh*`), kiểm ảnh
  // nghi… có luồng nháp → xem trước → xuất bản riêng — cửa ghi thô này KHÔNG được ghi thẳng bản đang chạy của chúng.
  const oHopLe = oCuaTrang(pageKey);
  if (oHopLe === null) {
    return { ok: false, error: "Trang này không sửa ở màn này (hero/ảnh public có luồng nháp → xuất bản riêng)" };
  }
  if (!oHopLe.includes(contentKey)) {
    return { ok: false, error: `Mục «${contentKey}» không có trong trang này` };
  }

  // Trang hợp tác (`nhuong-quyen`, `nha-dau-tu`): mỗi mục là JSON theo schema Zod — khoá lạ hoặc JSON sai schema ⇒ TỪ CHỐI LƯU (rỗng = xoá mục, vẫn cho).
  if (laTrangNoiDungJson(pageKey)) {
    if (!khoaMucCuaTrang(pageKey).includes(contentKey)) return { ok: false, error: `Mục «${contentKey}» không có trong trang này` };
    contentValue = contentValue.trim(); // chỉ khoảng trắng ⇒ coi như để trống (xoá mục)
    if (contentValue) {
      const kq = kiemNoiDungJson(pageKey, contentKey, contentValue);
      if (!kq.ok) return { ok: false, error: kq.error };
    }
  }

  // SitePageContent là model global (∉ SCOPED_MODELS) → sdb pass-through.
  const sdb = scopedDb(await resolveActor(session.user.id));
  if (!contentValue) {
    // Empty → delete row (fallback to default)
    await sdb.sitePageContent.deleteMany({ where: { pageKey, contentKey } });
  } else {
    await sdb.sitePageContent.upsert({
      where: { pageKey_contentKey: { pageKey, contentKey } },
      update: { contentValue, updatedById: session.user.id },
      create: { pageKey, contentKey, contentValue, updatedById: session.user.id },
    });
  }

  // Revalidate matching public path
  const pathMap: Record<string, string> = {
    home: "/",
    "khoa-hoc": "/khoa-hoc",
    "khoa-hoc/laptrinhrobot": "/khoa-hoc/laptrinhrobot",
    "khoa-hoc/luyenthirobosim": "/khoa-hoc/luyenthirobosim",
    "ve-chung-toi": "/ve-chung-toi",
    "tuyen-dung": "/tuyen-dung",
    "lien-he": "/lien-he",
    "lien-he-ban-do": "/lien-he",
    "hoc-cu": "/hoc-cu",
    "nhuong-quyen": "/nhuong-quyen",
    "nha-dau-tu": "/nha-dau-tu",
  };
  const publicPath = pathMap[pageKey];
  if (publicPath) revalidatePath(publicPath);
  revalidatePath("/site-content");

  return { ok: true };
}
