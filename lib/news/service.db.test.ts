// lib/news/service.db.test.ts — CA DB THẬT cho lõi duyệt tin tức (PS-v3 NW-1).
// Chạy: `pnpm test:news-db` (vitest.db.config.ts bật ALLOW_DB_RESET; Postgres cục bộ, KHÔNG tunnel).
// Test chỉ TẠO RỒI XOÁ hàng của chính nó (tiền tố slug riêng) — không TRUNCATE, không resetDb.
import { afterAll, describe, expect, it } from "vitest";
import { RUN_DB_TESTS } from "../../tests/_helpers/db-gate";
import { db } from "@/lib/db";
import {
  NewsServiceError,
  createNews,
  restoreVersion,
  saveNews,
  transitionNews,
  type Principal,
} from "./service";

const RUN = `tnews-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const nguoi: Principal = { kind: "user", id: "test-user-1", name: "Người Soạn" };
const duyetVien: Principal = { kind: "user", id: "test-user-2", name: "Người Duyệt" };
const agentA: Principal = { kind: "agent", agentId: "ag-a", name: "agent-a" };
const agentB: Principal = { kind: "agent", agentId: "ag-b", name: "agent-b" };

const noiDung = (text = "Nội dung thử") => ({
  version: 1,
  blocks: [{ type: "paragraph", children: [{ type: "text", text }] }],
});
const bai = (suffix: string, extra: Record<string, unknown> = {}) => ({
  title: `Bài ${suffix}`,
  slug: `${RUN}-${suffix}`,
  excerpt: "Tóm tắt",
  content: noiDung(),
  ...extra,
});

const ids: string[] = [];
async function tao(suffix: string, p: Principal = nguoi, extra: Record<string, unknown> = {}) {
  const r = await createNews(p, bai(suffix, extra));
  ids.push(r.id);
  return r;
}
async function loi(fn: () => Promise<unknown>): Promise<NewsServiceError> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof NewsServiceError) return e;
    throw e;
  }
  throw new Error("Đáng lẽ phải ném NewsServiceError");
}
/** Duyệt/đăng PHẢI kèm expectedVersion — helper đọc phiên bản hiện tại như người duyệt vừa mở bài. */
async function tt(p: Principal, action: "approve" | "publish", id: string) {
  const v = (await db.news.findUniqueOrThrow({ where: { id }, select: { currentVersion: true } })).currentVersion;
  return transitionNews(p, action, id, { expectedVersion: v });
}
async function duaDen(id: string, den: "IN_REVIEW" | "APPROVED" | "PUBLISHED") {
  await transitionNews(nguoi, "submit", id);
  if (den === "IN_REVIEW") return;
  await tt(duyetVien, "approve", id);
  if (den === "APPROVED") return;
  await tt(duyetVien, "publish", id);
}

describe.skipIf(!RUN_DB_TESTS)("News service — DB thật", () => {
  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { entityType: "News", entityId: { in: ids } } });
    await db.news.deleteMany({ where: { slug: { startsWith: RUN } } });
    await db.$disconnect();
  });

  it("tạo bài: luôn DRAFT, v1, khối + bản chiếu Markdown, có NewsVersion và audit", async () => {
    const r = await tao("tao");
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id }, include: { versions: true } });
    expect(n.status).toBe("DRAFT");
    expect(n.isPublished).toBe(false);
    expect(n.currentVersion).toBe(1);
    expect(n.nguonTao).toBe("ADMIN"); // đóng dấu nguồn (Owner 11/12); AGENT_CEO chỉ trigger DB đặt
    expect(n.contentSchemaVersion).toBe(1);
    expect(n.content).toBe("Nội dung thử");
    expect(n.versions.map((v) => v.version)).toEqual([1]);
    expect(await db.auditLog.count({ where: { entityId: r.id, action: "news.create" } })).toBe(1);
  });

  it("[CẤY-ĐỎ 3] `status`/`isPublished`/`publishedAt` trong payload bị TỪ CHỐI, không bị lờ đi", async () => {
    for (const k of ["status", "isPublished", "publishedAt", "approvedVersion"]) {
      const e = await loi(() => createNews(nguoi, bai(`x-${k}`, { [k]: k === "status" ? "PUBLISHED" : true })));
      expect(e.code, k).toBe("INVALID");
    }
    const e2 = await loi(() => createNews(agentA, bai("x-agent-status", { status: "PUBLISHED" })));
    expect(e2.code).toBe("INVALID");
    expect(await db.news.count({ where: { slug: { startsWith: `${RUN}-x-` } } })).toBe(0);
  });

  it("[CẤY-ĐỎ 1] không bypass duyệt: đăng từ DRAFT / IN_REVIEW bị từ chối, trạng thái không đổi", async () => {
    const r = await tao("bypass");
    expect((await loi(() => tt(duyetVien, "publish", r.id))).code).toBe("STATE");
    await transitionNews(nguoi, "submit", r.id);
    expect((await loi(() => tt(duyetVien, "publish", r.id))).code).toBe("STATE");
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([n.status, n.isPublished]).toEqual(["IN_REVIEW", false]);
  });

  it("[CẤY-ĐỎ 2] đăng đòi approvedVersion === currentVersion; sửa sau duyệt thì phải duyệt lại", async () => {
    const r = await tao("ver");
    await duaDen(r.id, "APPROVED");
    // Lách: tăng currentVersion thẳng DB (như một đường ghi lén) — đăng phải bị chặn.
    await db.news.update({ where: { id: r.id }, data: { currentVersion: 2 } });
    expect((await loi(() => tt(duyetVien, "publish", r.id))).code).toBe("STATE");
    // Đường hợp lệ: sửa nội dung → IN_REVIEW, dấu duyệt bị xoá.
    const r2 = await tao("ver2");
    await duaDen(r2.id, "APPROVED");
    const s = await saveNews(nguoi, r2.id, bai("ver2", { content: noiDung("Đã sửa") }), 1);
    expect(s.status).toBe("IN_REVIEW");
    expect(s.version).toBe(2);
    const n = await db.news.findUniqueOrThrow({ where: { id: r2.id } });
    expect([n.approvedVersion, n.approvedById]).toEqual([null, null]);
    expect((await loi(() => tt(duyetVien, "publish", r2.id))).code).toBe("STATE");
  });

  it("luồng đầy đủ: nháp → duyệt → đăng → gỡ (giữ ngày đăng) → đăng lại; bài đang đăng không sửa được", async () => {
    const r = await tao("flow");
    await duaDen(r.id, "PUBLISHED");
    const dang = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([dang.status, dang.isPublished]).toEqual(["PUBLISHED", true]);
    expect(dang.publishedAt).not.toBeNull();
    expect(dang.approvedVersion).toBe(dang.currentVersion);
    expect((await loi(() => saveNews(nguoi, r.id, bai("flow", { title: "Lén sửa" })))).code).toBe("STATE");
    expect((await loi(() => transitionNews(duyetVien, "delete", r.id))).code).toBe("STATE");

    await transitionNews(duyetVien, "unpublish", r.id);
    const go = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([go.status, go.isPublished]).toEqual(["UNPUBLISHED", false]);
    expect(go.publishedAt?.getTime()).toBe(dang.publishedAt?.getTime()); // KHÔNG mất ngày đăng gốc

    await tt(duyetVien, "publish", r.id); // nội dung chưa đổi ⇒ đăng lại được
    const lai = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect(lai.publishedAt?.getTime()).toBe(dang.publishedAt?.getTime());

    // Gỡ → sửa → KHÔNG đăng thẳng được nữa.
    await transitionNews(duyetVien, "unpublish", r.id);
    const s = await saveNews(nguoi, r.id, bai("flow", { title: "Đã sửa sau gỡ" }));
    expect(s.status).toBe("DRAFT");
    expect((await loi(() => tt(duyetVien, "publish", r.id))).code).toBe("STATE");
    expect(await db.auditLog.count({ where: { entityId: r.id, action: { startsWith: "news." } } })).toBeGreaterThanOrEqual(7);
  });

  it("[CẤY-ĐỎ 1] duyệt/đăng KHÔNG kèm expectedVersion ⇒ INVALID; kèm phiên bản lệch ⇒ CONFLICT (409), trạng thái không đổi", async () => {
    const r = await tao("exp");
    await transitionNews(nguoi, "submit", r.id);
    expect((await loi(() => transitionNews(duyetVien, "approve", r.id))).code).toBe("INVALID");
    expect((await loi(() => transitionNews(duyetVien, "approve", r.id, { expectedVersion: 9 }))).code).toBe("CONFLICT");
    expect((await db.news.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("IN_REVIEW");
    await tt(duyetVien, "approve", r.id);
    expect((await loi(() => transitionNews(duyetVien, "publish", r.id))).code).toBe("INVALID");
    expect((await loi(() => transitionNews(duyetVien, "publish", r.id, { expectedVersion: 2 }))).code).toBe("CONFLICT");
    expect((await db.news.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("APPROVED");
  });

  it("[CẤY-ĐỎ 1] CHECK ở DB: PUBLISHED chỉ khi approvedVersion = currentVersion — ghi lệch phiên bản bị từ chối", async () => {
    const r = await tao("check-ver");
    await duaDen(r.id, "PUBLISHED");
    // bài đang đăng: tăng currentVersion (đi vòng service) ⇒ lệch bản đã duyệt ⇒ DB từ chối
    await expect(db.news.update({ where: { id: r.id }, data: { currentVersion: { increment: 1 } } })).rejects.toThrow();
    await expect(db.news.update({ where: { id: r.id }, data: { approvedVersion: 99 } })).rejects.toThrow();
    // và ghi PUBLISHED với phiên bản duyệt cũ trên một bài đã sửa
    const k = await tao("check-ver2");
    await transitionNews(nguoi, "submit", k.id);
    await tt(duyetVien, "approve", k.id);
    await db.news.update({ where: { id: k.id }, data: { currentVersion: 2 } }); // APPROVED, lệch: DB cho (chưa đăng)
    await expect(
      db.news.update({ where: { id: k.id }, data: { status: "PUBLISHED", isPublished: true, publishedAt: new Date() } }),
    ).rejects.toThrow();
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([n.status, n.currentVersion, n.approvedVersion]).toEqual(["PUBLISHED", 1, 1]);
  });

  it("CHECK ở DB: ghi thẳng isPublished=true (đi vòng service) bị từ chối", async () => {
    const r = await tao("check");
    await expect(db.news.update({ where: { id: r.id }, data: { isPublished: true } })).rejects.toThrow();
    await expect(db.news.update({ where: { id: r.id }, data: { status: "PUBLISHED" } })).rejects.toThrow();
    await expect(db.news.update({ where: { id: r.id }, data: { status: "PUBLISHED", isPublished: true, publishedAt: new Date() } })).rejects.toThrow();
  });

  it("trả về nháp cần góp ý; góp ý lưu lại cho người/agent đọc", async () => {
    const r = await tao("tra");
    await transitionNews(nguoi, "submit", r.id);
    expect((await loi(() => transitionNews(duyetVien, "request_changes", r.id))).code).toBe("INVALID");
    await transitionNews(duyetVien, "request_changes", r.id, { note: "Thiếu nguồn ảnh" });
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id }, include: { notes: true } });
    expect(n.status).toBe("DRAFT");
    expect(n.notes.map((x) => [x.kind, x.body])).toEqual([["REQUEST_CHANGES", "Thiếu nguồn ảnh"]]);
  });

  it("[CẤY-ĐỎ 4] agent chỉ sửa NHÁP CỦA CHÍNH NÓ; bài người khác/agent khác không thấy; không duyệt/đăng", async () => {
    const mine = await tao("agent-a", agentA);
    const ofHuman = await tao("nguoi");
    const ofB = await tao("agent-b", agentB);
    // sửa bài của người / agent khác → NOT_FOUND (không lộ sự tồn tại)
    expect((await loi(() => saveNews(agentA, ofHuman.id, bai("nguoi", { title: "Chiếm bài" })))).code).toBe("NOT_FOUND");
    expect((await loi(() => saveNews(agentA, ofB.id, bai("agent-b", { title: "Chiếm bài" })))).code).toBe("NOT_FOUND");
    expect((await loi(() => transitionNews(agentA, "submit", ofB.id))).code).toBe("NOT_FOUND");
    // sửa bài của mình OK
    const s = await saveNews(agentA, mine.id, bai("agent-a", { title: "Đã sửa" }), 1);
    expect(s.version).toBe(2);
    // agent không được featured/displayOrder, không được duyệt/đăng/gỡ/xoá
    expect((await loi(() => saveNews(agentA, mine.id, bai("agent-a", { isFeatured: true })))).code).toBe("INVALID");
    for (const a of ["approve", "publish", "unpublish", "delete", "archive", "restore", "request_changes", "withdraw_approval"] as const) {
      expect((await loi(() => transitionNews(agentA, a, mine.id, { note: "x" }))).code, a).toBe("FORBIDDEN");
    }
    // gửi duyệt OK, sau đó agent KHÔNG sửa tiếp được (IN_REVIEW là việc của người)
    await transitionNews(agentA, "submit", mine.id);
    expect((await loi(() => saveNews(agentA, mine.id, bai("agent-a", { title: "Lén sửa" })))).code).toBe("STATE");
    // agent không tạo được khối legacy_markdown
    const e = await loi(() =>
      createNews(agentA, bai("agent-legacy", { content: { version: 1, blocks: [{ type: "legacy_markdown", markdown: "| a |" }] } })),
    );
    expect(e.code).toBe("INVALID");
  });

  it("khoá lạc quan: sửa với phiên bản cũ → CONFLICT; hai lần duyệt đồng thời chỉ một thắng", async () => {
    const r = await tao("race");
    await saveNews(nguoi, r.id, bai("race", { title: "v2" }), 1);
    expect((await loi(() => saveNews(nguoi, r.id, bai("race", { title: "v3" }), 1))).code).toBe("CONFLICT");
    await transitionNews(nguoi, "submit", r.id);
    const kq = await Promise.allSettled([tt(duyetVien, "approve", r.id), tt(duyetVien, "approve", r.id)]);
    expect(kq.filter((k) => k.status === "fulfilled")).toHaveLength(1);
    expect(await db.newsReviewNote.count({ where: { newsId: r.id } })).toBe(0);
  });

  it("xoá mềm: về ARCHIVED + deletedAt, không công khai; khôi phục về DRAFT", async () => {
    const r = await tao("xoa");
    await transitionNews(duyetVien, "delete", r.id);
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([n.status, n.isPublished, n.deletedAt !== null]).toEqual(["ARCHIVED", false, true]);
    expect((await loi(() => saveNews(nguoi, r.id, bai("xoa")))).code).toBe("STATE");
    await transitionNews(nguoi, "restore", r.id);
    const k = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    expect([k.status, k.deletedAt]).toEqual(["DRAFT", null]);
  });

  it("slug: tiêu đề toàn ký hiệu không ra slug rỗng; trùng tự thêm hậu tố; slug tường minh trùng bị từ chối; đổi slug báo slug cũ", async () => {
    const a = await createNews(nguoi, { title: "!!!", excerpt: "x", content: noiDung() });
    ids.push(a.id);
    expect(a.slug).toMatch(/^bai-viet-[0-9a-f]{6}$/);
    const base = `${RUN}-trung`;
    const t1 = await createNews(nguoi, { title: base, excerpt: "x", content: noiDung() });
    const t2 = await createNews(nguoi, { title: base, excerpt: "x", content: noiDung() });
    ids.push(t1.id, t2.id);
    expect(t2.slug).toBe(`${t1.slug}-2`);
    expect((await loi(() => createNews(nguoi, bai("trung", { slug: t1.slug })))).code).toBe("SLUG_TAKEN");
    const s = await saveNews(nguoi, t1.id, { title: base, excerpt: "x", content: noiDung(), slug: `${RUN}-moi` });
    expect([s.slug, s.slugCu]).toEqual([`${RUN}-moi`, t1.slug]);
  });

  it("khôi phục phiên bản tạo phiên bản MỚI, không ghi đè lịch sử", async () => {
    const r = await tao("khoiphuc");
    await saveNews(nguoi, r.id, bai("khoiphuc", { content: noiDung("bản hai") }));
    const kq = await restoreVersion(nguoi, r.id, 1);
    expect(kq.version).toBe(3);
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id }, include: { versions: { orderBy: { version: "asc" } } } });
    expect(n.content).toBe("Nội dung thử");
    expect(n.versions.map((v) => v.version)).toEqual([1, 2, 3]);
    expect((await loi(() => restoreVersion(agentA, r.id, 1))).code).toBe("FORBIDDEN");
  });
});
