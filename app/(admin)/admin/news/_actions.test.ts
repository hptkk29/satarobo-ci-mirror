import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const assertPermission = vi.fn();
const transitionNews = vi.fn();
const saveNews = vi.fn();
const createNews = vi.fn();
const restoreVersion = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: () => auth() }));
vi.mock("@/lib/auth/check-permission", () => ({ assertPermission: (a: string) => assertPermission(a) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/news/service", async (orig) => ({
  ...(await orig<typeof import("@/lib/news/service")>()),
  transitionNews: (...a: unknown[]) => transitionNews(...a),
  saveNews: (...a: unknown[]) => saveNews(...a),
  createNews: (...a: unknown[]) => createNews(...a),
  restoreVersion: (...a: unknown[]) => restoreVersion(...a),
}));

import { chuyenTrangThai, khoiPhucPhienBan, luuBai } from "./_actions";

const ket = { id: "n1", slug: "s", slugCu: null, status: "DRAFT", version: 1, from: "DRAFT" };

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "u1", name: "U" } });
  assertPermission.mockResolvedValue(undefined);
  transitionNews.mockResolvedValue(ket);
  saveNews.mockResolvedValue(ket);
  createNews.mockResolvedValue(ket);
  restoreVersion.mockResolvedValue(ket);
});

describe("Server Action tin tức — cổng RBAC ở ĐẦU hàm (AUTH-02, OD-09)", () => {
  it("chưa đăng nhập ⇒ từ chối, không chạm service", async () => {
    auth.mockResolvedValue(null);
    expect((await luuBai(null, {})).ok).toBe(false);
    expect((await chuyenTrangThai({ id: "n1", action: "publish" })).ok).toBe(false);
    expect((await khoiPhucPhienBan("n1", 1)).ok).toBe(false);
    for (const f of [transitionNews, saveNews, createNews, restoreVersion]) expect(f).not.toHaveBeenCalled();
  });

  it("thiếu quyền ⇒ từ chối, service KHÔNG được gọi", async () => {
    assertPermission.mockRejectedValue(new Error("no"));
    expect((await luuBai(null, {})).ok).toBe(false);
    expect((await luuBai("n1", {})).ok).toBe(false);
    expect((await chuyenTrangThai({ id: "n1", action: "approve" })).ok).toBe(false);
    expect((await khoiPhucPhienBan("n1", 1)).ok).toBe(false);
    for (const f of [transitionNews, saveNews, createNews, restoreVersion]) expect(f).not.toHaveBeenCalled();
  });

  it("mỗi thao tác đòi ĐÚNG khoá quyền tách biệt", async () => {
    const can: Array<[string, string]> = [
      ["submit", "news:edit"],
      ["approve", "news:approve"],
      ["request_changes", "news:approve"],
      ["publish", "news:publish"],
      ["unpublish", "news:unpublish"],
      ["delete", "news:delete"],
    ];
    for (const [action, quyen] of can) {
      assertPermission.mockClear();
      await chuyenTrangThai({ id: "n1", action, note: "x" });
      expect(assertPermission).toHaveBeenCalledWith(quyen);
    }
    await luuBai(null, {});
    expect(assertPermission).toHaveBeenLastCalledWith("news:create");
    await luuBai("n1", {});
    expect(assertPermission).toHaveBeenLastCalledWith("news:edit");
  });

  it("[AUTH-02] quyền kiểm TRƯỚC validate: người thiếu quyền gửi đầu vào hỏng chỉ nhận lỗi quyền, không nhận lỗi schema", async () => {
    assertPermission.mockRejectedValue(new Error("no"));
    for (const hong of [{ id: "n1", action: "hack" }, { action: "publish" }, null, { id: "n1", action: "approve" }]) {
      const r = await chuyenTrangThai(hong);
      expect(r).toEqual({ ok: false, error: "Bạn không có quyền thực hiện thao tác này" });
    }
    expect((await khoiPhucPhienBan("n1", -5))).toEqual({ ok: false, error: "Bạn không có quyền thực hiện thao tác này" });
    expect(transitionNews).not.toHaveBeenCalled();
    // chưa đăng nhập: auth() chặn trước tất cả
    auth.mockResolvedValue(null);
    expect(await chuyenTrangThai(null)).toEqual({ ok: false, error: "Chưa đăng nhập" });
  });

  it("có quyền nhưng đầu vào hỏng ⇒ Zod từ chối, không chạm service; action lạ vẫn đòi news:view", async () => {
    assertPermission.mockClear();
    expect((await chuyenTrangThai({ id: "n1", action: "hack" })).ok).toBe(false);
    expect(assertPermission).toHaveBeenCalledWith("news:view");
    expect((await chuyenTrangThai({ action: "publish" })).ok).toBe(false);
    expect((await chuyenTrangThai(null)).ok).toBe(false);
    expect(transitionNews).not.toHaveBeenCalled();
  });

  it("[CẤY-ĐỎ 1] duyệt/đăng BẮT BUỘC expectedVersion; các thao tác khác thì không", async () => {
    for (const action of ["approve", "publish"]) {
      expect((await chuyenTrangThai({ id: "n1", action })).ok, action).toBe(false);
      expect(transitionNews).not.toHaveBeenCalled();
      expect((await chuyenTrangThai({ id: "n1", action, expectedVersion: 3 })).ok, action).toBe(true);
      expect(transitionNews.mock.calls.at(-1)![3]).toMatchObject({ expectedVersion: 3 });
      transitionNews.mockClear();
    }
    expect((await chuyenTrangThai({ id: "n1", action: "unpublish" })).ok).toBe(true);
  });

  it("người thao tác lấy từ session, KHÔNG từ payload", async () => {
    await chuyenTrangThai({ id: "n1", action: "publish", expectedVersion: 1, userId: "ke-gian" });
    expect(transitionNews.mock.calls[0]![0]).toMatchObject({ kind: "user", id: "u1" });
  });
});
