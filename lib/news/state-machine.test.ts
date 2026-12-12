import { describe, expect, it } from "vitest";
import {
  ChuyenTrangThaiBiTuChoi,
  NEWS_ACTIONS,
  NEWS_PERM,
  NEWS_STATUSES,
  NEWS_TRANSITIONS,
  agentDuocLam,
  duocChuyen,
  quyenCuaThaoTac,
  trangThaiSauKhiSua,
  yeuCauChuyen,
} from "./state-machine";
import { chonSlugChuaDung, slugTuTieuDe, slugify } from "./slug";

describe("máy trạng thái tin tức", () => {
  it("MA TRẬN: đúng tập (action,from) được phép, mọi cặp khác bị từ chối", () => {
    const allowed = new Set<string>();
    for (const a of NEWS_ACTIONS) for (const f of NEWS_TRANSITIONS[a].from) allowed.add(`${a}:${f}`);
    expect([...allowed].sort()).toEqual(
      [
        "submit:DRAFT",
        "request_changes:IN_REVIEW",
        "approve:IN_REVIEW",
        "withdraw_approval:APPROVED",
        "publish:APPROVED",
        "publish:UNPUBLISHED",
        "unpublish:PUBLISHED",
        "archive:DRAFT",
        "archive:IN_REVIEW",
        "archive:APPROVED",
        "archive:UNPUBLISHED",
        "restore:ARCHIVED",
        "delete:DRAFT",
        "delete:IN_REVIEW",
        "delete:APPROVED",
        "delete:UNPUBLISHED",
        "delete:ARCHIVED",
      ].sort(),
    );
    for (const a of NEWS_ACTIONS) for (const f of NEWS_STATUSES) expect(duocChuyen(a, f)).toBe(allowed.has(`${a}:${f}`));
  });
  it("KHÔNG có đường tới PUBLISHED từ DRAFT/IN_REVIEW (chặn bypass duyệt)", () => {
    for (const f of ["DRAFT", "IN_REVIEW", "ARCHIVED"] as const) {
      expect(() => yeuCauChuyen("publish", f)).toThrow(ChuyenTrangThaiBiTuChoi);
    }
    for (const a of NEWS_ACTIONS) {
      if (NEWS_TRANSITIONS[a].to === "PUBLISHED") expect(NEWS_TRANSITIONS[a].from).not.toContain("DRAFT");
    }
  });
  it("bài đang PUBLISHED không xoá/lưu trữ/sửa trực tiếp", () => {
    expect(duocChuyen("delete", "PUBLISHED")).toBe(false);
    expect(duocChuyen("archive", "PUBLISHED")).toBe(false);
    expect(() => trangThaiSauKhiSua("PUBLISHED")).toThrow();
    expect(() => trangThaiSauKhiSua("ARCHIVED")).toThrow();
  });
  it("sửa nội dung: APPROVED→IN_REVIEW, UNPUBLISHED→DRAFT, còn lại giữ", () => {
    expect(trangThaiSauKhiSua("APPROVED")).toBe("IN_REVIEW");
    expect(trangThaiSauKhiSua("UNPUBLISHED")).toBe("DRAFT");
    expect(trangThaiSauKhiSua("DRAFT")).toBe("DRAFT");
    expect(trangThaiSauKhiSua("IN_REVIEW")).toBe("IN_REVIEW");
  });
  it("agent chỉ được gửi duyệt; quyền tách theo OD-09", () => {
    expect(NEWS_ACTIONS.filter(agentDuocLam)).toEqual(["submit"]);
    expect(quyenCuaThaoTac("approve")).toBe(NEWS_PERM.approve);
    expect(quyenCuaThaoTac("publish")).toBe(NEWS_PERM.publish);
    expect(quyenCuaThaoTac("unpublish")).toBe(NEWS_PERM.unpublish);
    expect(quyenCuaThaoTac("delete")).toBe(NEWS_PERM.delete);
    expect(new Set(NEWS_ACTIONS.map(quyenCuaThaoTac)).size).toBeGreaterThanOrEqual(5);
  });
});

describe("slug", () => {
  it("không bao giờ rỗng (vá 'slug rỗng')", () => {
    expect(slugTuTieuDe("!!! ???", () => "abc123")).toBe("bai-viet-abc123");
    expect(slugTuTieuDe("Robot đầu tiên", () => "x")).toBe("robot-dau-tien");
    expect(slugify("  -- A  B -- ")).toBe("a-b");
  });
  it("chọn slug chưa dùng", () => {
    expect(chonSlugChuaDung("a", new Set(["a", "a-2"]))).toBe("a-3");
    expect(chonSlugChuaDung("b", new Set(["a"]))).toBe("b");
  });
});
