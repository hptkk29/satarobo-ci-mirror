// lib/news/service.ts — ĐƯỜNG GHI DUY NHẤT của `News.status` / `News.isPublished` (PS-v3 NW-1).
//
// Mọi Server Action / route (admin, và Agent API ở C2) PHẢI đi qua đây. Lưới tĩnh
// `lib/news/khong-ghi-thang.test.ts` đỏ nếu tệp nào ngoài `lib/news/**` ghi hai cột này.
//
// ⚠️ Hàm ở đây KHÔNG kiểm quyền RBAC (không có session) — lớp gọi phải `assertPermission(quyenCuaThaoTac(action))`
// ngay đầu (AUTH-02). Chỗ này giữ các bất biến NGHIỆP VỤ mà quyền không thay được:
//  - máy trạng thái (state-machine.ts), khoá lạc quan theo `currentVersion`;
//  - agent chỉ tạo / sửa NHÁP CỦA CHÍNH NÓ / gửi duyệt;
//  - đăng chỉ khi `approvedVersion === currentVersion`;
//  - mọi thay đổi ghi `NewsVersion` + `AuditLog` TRONG CÙNG giao dịch.
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit/audit-log";
import { blocksToMarkdown } from "./blocks-to-text";
import { NewsServiceError, type NewsErrorCode } from "./loi";
import { chuanHoaAnh, dongBoThamChieu } from "./media-ref";
import { NEWS_CONTENT_SCHEMA_VERSION, type NewsContent } from "./content-schema";
import { newsInputAdminSchema, newsInputAgentSchema } from "./input-schema";
import { chonSlugChuaDung, slugTuTieuDe } from "./slug";
import {
  ChuyenTrangThaiBiTuChoi,
  TRANG_THAI_AGENT_SUA_DUOC,
  agentDuocLam,
  canExpectedVersion,
  canGhiChu,
  trangThaiSauKhiSua,
  yeuCauChuyen,
  type NewsAction,
  type NewsStatusValue,
} from "./state-machine";

export type Principal =
  | { kind: "user"; id: string; name: string }
  | { kind: "agent"; agentId: string; name: string };

export { NewsServiceError, type NewsErrorCode };

/** Khoá người tạo lưu ở `News.createdById`: id người dùng, hoặc `agent:<id>` (C2 gắn bảng khoá). */
export const khoaNguoiTao = (p: Principal): string => (p.kind === "user" ? p.id : `agent:${p.agentId}`);
const auditActor = (p: Principal) =>
  p.kind === "user" ? { id: p.id, name: p.name } : { id: null, name: `agent:${p.name}` };

export type NewsSaved = {
  id: string;
  slug: string;
  /** Slug trước khi sửa (khác `slug` ⇒ phải revalidate cả đường cũ). */
  slugCu: string | null;
  status: NewsStatusValue;
  version: number;
};

export type Tx = Prisma.TransactionClient;

/** Chạy trong giao dịch NGOÀI nếu được truyền (Agent API gộp nghiệp vụ + audit + ghi kết quả idempotency vào MỘT giao dịch); không thì tự mở. */
const trongGiaoDich = <T>(tx: Tx | undefined, fn: (t: Tx) => Promise<T>): Promise<T> => (tx ? fn(tx) : db.$transaction(fn));

/** Slug do MÁY CHỦ đặt cho agent: luôn thêm hậu tố ngẫu nhiên ⇒ agent không dò được slug nào đã bị chiếm (kể cả bởi nháp của người khác). */
const slugChoAgent = (goiY: string): string => `${goiY.slice(0, 100).replace(/-+$/g, "")}-${randomBytes(3).toString("hex")}`;

const nhanNgauNhien = () => randomBytes(3).toString("hex");

async function slugDaCo(tx: Tx, base: string, boQua?: string): Promise<Set<string>> {
  const rows = await tx.news.findMany({
    where: { slug: { startsWith: base }, ...(boQua ? { id: { not: boQua } } : {}) },
    select: { slug: true },
    take: 500,
  });
  return new Set(rows.map((r) => r.slug));
}

function loiZod(e: { issues: readonly { message: string; path: readonly PropertyKey[] }[] }): NewsServiceError {
  const i = e.issues[0];
  const where = i && i.path.length ? ` (${i.path.map(String).join(".")})` : "";
  return new NewsServiceError("INVALID", `${i?.message ?? "Dữ liệu không hợp lệ"}${where}`);
}

function phanTichDauVao(p: Principal, raw: unknown) {
  const r = p.kind === "agent" ? newsInputAgentSchema.safeParse(raw) : newsInputAdminSchema.safeParse(raw);
  if (!r.success) throw loiZod(r.error);
  return r.data as typeof r.data & { isFeatured?: boolean; displayOrder?: number };
}

const toJson = (c: NewsContent) => c as unknown as Prisma.InputJsonValue;

async function chupPhienBan(tx: Tx, news: { id: string }, version: number, p: Principal, note?: string | null) {
  const n = await tx.news.findUniqueOrThrow({ where: { id: news.id } });
  await tx.newsVersion.create({
    data: {
      newsId: n.id,
      version,
      slug: n.slug,
      title: n.title,
      excerpt: n.excerpt,
      content: n.content,
      blocks: n.blocks === null ? undefined : (n.blocks as Prisma.InputJsonValue),
      contentSchemaVersion: n.contentSchemaVersion,
      coverImage: n.coverImage,
      category: n.category,
      tags: n.tags,
      seoTitle: n.seoTitle,
      seoDescription: n.seoDescription,
      changeNote: note ?? null,
      createdById: khoaNguoiTao(p),
    },
  });
}

/** Tạo bài MỚI — luôn là DRAFT. `status`/`isPublished` trong `raw` bị từ chối (strictObject). */
export async function createNews(p: Principal, raw: unknown, ngoai?: Tx): Promise<NewsSaved> {
  const input = phanTichDauVao(p, raw);
  const content = input.content as NewsContent;
  try {
    return await trongGiaoDich(ngoai, async (tx) => {
      const base = input.slug ?? slugTuTieuDe(input.title, nhanNgauNhien);
      let slug: string;
      if (p.kind === "agent") {
        slug = slugChoAgent(base);
      } else if (input.slug) {
        if (await tx.news.findUnique({ where: { slug: base }, select: { id: true } })) {
          throw new NewsServiceError("SLUG_TAKEN", "Slug đã tồn tại");
        }
        slug = base;
      } else {
        slug = chonSlugChuaDung(base, await slugDaCo(tx, base));
      }
      const anh = await chuanHoaAnh(tx, content, input.coverImage ?? null);
      const n = await tx.news.create({
        data: {
          slug,
          title: input.title,
          excerpt: input.excerpt,
          content: blocksToMarkdown(anh.content),
          blocks: toJson(anh.content),
          contentSchemaVersion: NEWS_CONTENT_SCHEMA_VERSION,
          coverImage: input.coverImage ?? null,
          category: input.category ?? null,
          tags: input.tags ?? [],
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null,
          isFeatured: p.kind === "user" ? (input.isFeatured ?? false) : false,
          displayOrder: p.kind === "user" ? (input.displayOrder ?? 0) : 0,
          status: "DRAFT",
          isPublished: false,
          currentVersion: 1,
          // Nguồn tạo (Owner 11/12). AGENT_CEO chỉ do lớp DB đóng dấu (cổng nội bộ, không ở app).
          nguonTao: p.kind === "user" ? "ADMIN" : "AGENT_API",
          createdById: khoaNguoiTao(p),
          updatedById: khoaNguoiTao(p),
        },
      });
      await dongBoThamChieu(tx, n.id, anh.keys);
      await chupPhienBan(tx, n, 1, p, input.changeNote ?? "Tạo bài");
      await writeAudit({
        actor: auditActor(p),
        module: "news",
        entityType: "News",
        entityId: n.id,
        action: "news.create",
        newValues: { status: "DRAFT", slug, version: 1, byAgent: p.kind === "agent" },
        tx,
      });
      return { id: n.id, slug, slugCu: null, status: "DRAFT" as const, version: 1 };
    });
  } catch (e) {
    throw chuyenLoiDb(e);
  }
}

function chuyenLoiDb(e: unknown): unknown {
  if (e instanceof NewsServiceError) return e;
  if ((e as { code?: string } | null)?.code === "P2002") return new NewsServiceError("SLUG_TAKEN", "Slug đã tồn tại");
  return e;
}

/**
 * Sửa nội dung bài. Tạo phiên bản mới (`currentVersion + 1`), XOÁ dấu duyệt, đưa bài về trạng thái hợp lệ
 * (APPROVED → IN_REVIEW, UNPUBLISHED → DRAFT). `PUBLISHED`/`ARCHIVED` bị từ chối.
 * Agent: chỉ bài DRAFT do chính nó tạo.
 */
export async function saveNews(p: Principal, id: string, raw: unknown, expectedVersion?: number, ngoai?: Tx): Promise<NewsSaved> {
  const input = phanTichDauVao(p, raw);
  const content = input.content as NewsContent;
  try {
    return await trongGiaoDich(ngoai, async (tx) => {
      const cur = await tx.news.findUnique({ where: { id } });
      if (!cur) throw new NewsServiceError("NOT_FOUND", "Bài viết không tồn tại");
      const from = cur.status as NewsStatusValue;
      if (p.kind === "agent") {
        // Bài của người khác: trả NOT_FOUND (không tiết lộ sự tồn tại).
        if (cur.createdById !== khoaNguoiTao(p)) throw new NewsServiceError("NOT_FOUND", "Bài viết không tồn tại");
        if (!TRANG_THAI_AGENT_SUA_DUOC.includes(from)) {
          throw new NewsServiceError("STATE", "Agent chỉ được sửa bài đang ở trạng thái nháp (DRAFT).");
        }
      }
      if (expectedVersion !== undefined && expectedVersion !== cur.currentVersion) {
        throw new NewsServiceError("CONFLICT", "Bài vừa được người khác thay đổi — tải lại rồi sửa tiếp.");
      }
      let to: NewsStatusValue;
      try {
        to = trangThaiSauKhiSua(from);
      } catch (e) {
        throw new NewsServiceError("STATE", (e as Error).message);
      }

      let slug = cur.slug;
      // Agent KHÔNG đổi slug (slug do máy chủ đặt, người duyệt chỉnh): tránh vừa là oracle dò slug vừa đổi URL bài.
      if (p.kind === "user" && input.slug && input.slug !== cur.slug) {
        const dup = await tx.news.findUnique({ where: { slug: input.slug }, select: { id: true } });
        if (dup) throw new NewsServiceError("SLUG_TAKEN", "Slug đã tồn tại");
        slug = input.slug;
      }
      const version = cur.currentVersion + 1;
      const anh = await chuanHoaAnh(tx, content, input.coverImage === undefined ? cur.coverImage : input.coverImage);
      const r = await tx.news.updateMany({
        where: { id, status: from, currentVersion: cur.currentVersion },
        data: {
          slug,
          title: input.title,
          excerpt: input.excerpt,
          content: blocksToMarkdown(anh.content),
          blocks: toJson(anh.content),
          contentSchemaVersion: NEWS_CONTENT_SCHEMA_VERSION,
          coverImage: input.coverImage === undefined ? cur.coverImage : input.coverImage,
          category: input.category === undefined ? cur.category : input.category,
          tags: input.tags ?? cur.tags,
          seoTitle: input.seoTitle === undefined ? cur.seoTitle : input.seoTitle,
          seoDescription: input.seoDescription === undefined ? cur.seoDescription : input.seoDescription,
          ...(p.kind === "user" && input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
          ...(p.kind === "user" && input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
          status: to,
          isPublished: false,
          approvedVersion: null,
          approvedById: null,
          approvedAt: null,
          currentVersion: version,
          updatedById: khoaNguoiTao(p),
        },
      });
      if (r.count !== 1) throw new NewsServiceError("CONFLICT", "Bài vừa được người khác thay đổi — tải lại rồi sửa tiếp.");
      await dongBoThamChieu(tx, id, anh.keys);
      await chupPhienBan(tx, { id }, version, p, input.changeNote ?? null);
      await writeAudit({
        actor: auditActor(p),
        module: "news",
        entityType: "News",
        entityId: id,
        action: "news.edit",
        oldValues: { status: from, version: cur.currentVersion, slug: cur.slug },
        newValues: { status: to, version, slug, byAgent: p.kind === "agent" },
        tx,
      });
      return { id, slug, slugCu: slug !== cur.slug ? cur.slug : null, status: to, version };
    });
  } catch (e) {
    throw chuyenLoiDb(e);
  }
}

export type TransitionOpts = { note?: string; expectedVersion?: number; tx?: Tx };

const CHON_LOAI_GHI_CHU: Partial<Record<NewsAction, "REQUEST_CHANGES" | "APPROVE">> = {
  request_changes: "REQUEST_CHANGES",
  approve: "APPROVE",
};

/** Chuyển trạng thái theo máy trạng thái. Trả `{from,to}`. */
export async function transitionNews(
  p: Principal,
  action: NewsAction,
  id: string,
  opts: TransitionOpts = {},
): Promise<NewsSaved & { from: NewsStatusValue }> {
  if (p.kind === "agent" && !agentDuocLam(action)) {
    throw new NewsServiceError("FORBIDDEN", "Agent không được thực hiện thao tác này.");
  }
  const note = opts.note?.trim() ?? "";
  if (canExpectedVersion(action) && opts.expectedVersion === undefined) {
    throw new NewsServiceError("INVALID", "Thiếu expectedVersion: duyệt/đăng phải chỉ rõ phiên bản đã đọc.");
  }
  if (canGhiChu(action) && note.length === 0) {
    throw new NewsServiceError("INVALID", "Cần nhập lý do/góp ý khi trả bài về nháp.");
  }
  if (note.length > 2000) throw new NewsServiceError("INVALID", "Ghi chú tối đa 2000 ký tự.");

  return trongGiaoDich(opts.tx, async (tx) => {
    const cur = await tx.news.findUnique({ where: { id } });
    if (!cur) throw new NewsServiceError("NOT_FOUND", "Bài viết không tồn tại");
    if (p.kind === "agent" && cur.createdById !== khoaNguoiTao(p)) {
      throw new NewsServiceError("NOT_FOUND", "Bài viết không tồn tại");
    }
    if (opts.expectedVersion !== undefined && opts.expectedVersion !== cur.currentVersion) {
      throw new NewsServiceError("CONFLICT", "Bài vừa được người khác thay đổi — tải lại rồi thử lại.");
    }
    const from = cur.status as NewsStatusValue;
    let to: NewsStatusValue;
    try {
      to = yeuCauChuyen(action, from);
    } catch (e) {
      if (e instanceof ChuyenTrangThaiBiTuChoi) throw new NewsServiceError("STATE", e.message);
      throw e;
    }

    const now = new Date();
    const data: Prisma.NewsUncheckedUpdateManyInput = { status: to, updatedById: khoaNguoiTao(p) };
    const xoaDauDuyet = () => {
      data.approvedVersion = null;
      data.approvedById = null;
      data.approvedAt = null;
    };

    if (action === "submit" && cur.blocks === null && p.kind === "agent") {
      throw new NewsServiceError("INVALID", "Bài chưa có nội dung dạng khối.");
    }
    if (action === "approve") {
      data.approvedVersion = cur.currentVersion;
      data.approvedById = khoaNguoiTao(p);
      data.approvedAt = now;
    } else if (action === "request_changes" || action === "withdraw_approval" || action === "restore") {
      xoaDauDuyet();
    } else if (action === "publish") {
      // Đăng đúng phiên bản đã duyệt — chặn "duyệt xong rồi sửa lén rồi đăng".
      if (cur.approvedVersion === null || cur.approvedVersion !== cur.currentVersion) {
        throw new NewsServiceError("STATE", "Nội dung chưa được duyệt ở phiên bản hiện tại — cần duyệt lại trước khi đăng.");
      }
      data.isPublished = true;
      data.publishedAt = cur.publishedAt ?? now; // giữ NGÀY ĐĂNG GỐC khi đăng lại
      data.publishedById = khoaNguoiTao(p);
    } else if (action === "unpublish") {
      data.isPublished = false; // KHÔNG xoá publishedAt (ngày đăng gốc)
    } else if (action === "delete") {
      data.isPublished = false;
      data.deletedAt = now;
    }
    if (action === "restore") data.deletedAt = null;

    const r = await tx.news.updateMany({
      where: { id, status: from, currentVersion: cur.currentVersion },
      data,
    });
    if (r.count !== 1) throw new NewsServiceError("CONFLICT", "Bài vừa được người khác thay đổi — tải lại rồi thử lại.");

    const kind = CHON_LOAI_GHI_CHU[action] ?? (note ? "COMMENT" : null);
    if (kind && note) {
      await tx.newsReviewNote.create({
        data: { newsId: id, version: cur.currentVersion, kind, body: note, authorId: p.kind === "user" ? p.id : null, authorName: p.name },
      });
    }
    await writeAudit({
      actor: auditActor(p),
      module: "news",
      entityType: "News",
      entityId: id,
      action: `news.${action}`,
      oldValues: { status: from },
      newValues: { status: to, version: cur.currentVersion, byAgent: p.kind === "agent" },
      reason: note || undefined,
      tx,
    });
    return { id, slug: cur.slug, slugCu: null, status: to, version: cur.currentVersion, from };
  });
}

/** Khôi phục nội dung một phiên bản cũ thành phiên bản MỚI (không ghi đè lịch sử). Chỉ người. */
export async function restoreVersion(p: Principal, id: string, version: number): Promise<NewsSaved> {
  if (p.kind !== "user") throw new NewsServiceError("FORBIDDEN", "Agent không được khôi phục phiên bản.");
  const v = await db.newsVersion.findUnique({ where: { newsId_version: { newsId: id, version } } });
  if (!v) throw new NewsServiceError("NOT_FOUND", "Không có phiên bản này");
  const content: NewsContent =
    v.blocks !== null
      ? (v.blocks as unknown as NewsContent)
      : { version: NEWS_CONTENT_SCHEMA_VERSION, blocks: [{ type: "legacy_markdown", markdown: v.content }] };
  return saveNews(
    p,
    id,
    {
      title: v.title,
      excerpt: v.excerpt,
      content,
      coverImage: v.coverImage,
      category: v.category,
      tags: v.tags,
      seoTitle: v.seoTitle,
      seoDescription: v.seoDescription,
      changeNote: `Khôi phục từ phiên bản ${version}`,
    },
    undefined,
  );
}
