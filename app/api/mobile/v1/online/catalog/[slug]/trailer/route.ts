import type { NextResponse } from "next/server";

import { chayChoPhuHuynh } from "@/lib/mobile-api/cong";
import { phatTrailerKhoa } from "@/lib/mobile-api/dich-vu/online-hoc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET|HEAD /api/mobile/v1/online/catalog/:slug/trailer — PHÁT trailer của khoá đang công khai (Range 206, `no-store`). Phụ huynh đã đăng nhập (`Authorization: Bearer`); chế độ học sinh ⇒ 403. Không URL ký, không lộ khoá lưu trữ. */
async function phat(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  return chayChoPhuHuynh(req, async () => (await phatTrailerKhoa(req, slug)) as unknown as NextResponse);
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return phat(req, ctx);
}

// HEAD tường minh: không có nó Next chạy HEAD bằng GET và luồng R2 không ai đọc ⇒ treo (cùng bài học với đường phát video).
export async function HEAD(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return phat(req, ctx);
}
