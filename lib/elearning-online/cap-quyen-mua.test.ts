// @vitest-environment node
/**
 * [ONL-MUA-TAY-*] Ghi nhận ĐÃ MUA bằng tay (Owner 13/12/2026, phương án tạm): `MUA` BẮT BUỘC chứng từ thu (mã + số tiền), loại khác KHÔNG được kèm chứng từ;
 * lý do ghi sổ có chứng từ đứng đầu để kế toán đối soát. Ca DB đầy đủ (quyền, cổng đang bán, sổ sự kiện, audit) ở `tests/elearning/onl-actions-db.test.ts` [ONL-ACT-03b].
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { capQuyenSchema, cauHinhCapQuyen, lyDoGhiNhanMua } from "./actions";

const goc = { courseId: "c1", studentId: "s1", idempotencyKey: "ui-12345678" };
const chungTu = { ma: "FT2612130001", soTien: 890000 };

describe("[ONL-MUA-TAY-01] schema", () => {
  it("MUA + chứng từ hợp lệ ⇒ nhận", () => {
    expect(capQuyenSchema.safeParse({ ...goc, loai: "MUA", chungTu }).success).toBe(true);
  });
  for (const [ten, input] of [
    ["MUA thiếu chứng từ", { ...goc, loai: "MUA" }],
    ["MUA mã chứng từ < 3 ký tự", { ...goc, loai: "MUA", chungTu: { ma: "  F ", soTien: 890000 } }],
    ["MUA số tiền 0", { ...goc, loai: "MUA", chungTu: { ma: "FT1", soTien: 0 } }],
    ["MUA số tiền lẻ", { ...goc, loai: "MUA", chungTu: { ma: "FT1", soTien: 1000.5 } }],
    ["MUA chứng từ thừa trường", { ...goc, loai: "MUA", chungTu: { ...chungTu, orderId: "o1" } }],
    ["CAP_MIEN_PHI kèm chứng từ", { ...goc, loai: "CAP_MIEN_PHI", chungTu }],
    ["GIA_HAN kèm chứng từ", { ...goc, loai: "GIA_HAN", chungTu }],
    ["loại lạ", { ...goc, loai: "TANG", chungTu }],
  ] as const) {
    it(`từ chối: ${ten}`, () => {
      expect(capQuyenSchema.safeParse(input).success).toBe(false);
    });
  }
  it("CAP_MIEN_PHI / GIA_HAN không chứng từ vẫn nhận như cũ", () => {
    expect(capQuyenSchema.safeParse({ ...goc, loai: "CAP_MIEN_PHI" }).success).toBe(true);
    expect(capQuyenSchema.safeParse({ ...goc, loai: "GIA_HAN" }).success).toBe(true);
  });
});

describe("[ONL-MUA-TAY-02] quyền + lý do", () => {
  it("vẫn quyền `onl:student:grant` và bắt buộc lý do", () => {
    expect(cauHinhCapQuyen.permission).toBe("onl:student:grant");
    expect(cauHinhCapQuyen.requireReason).toBe(true);
  });
  it("lý do ghi sổ: chứng từ + số tiền đứng đầu, rồi ghi chú", () => {
    expect(lyDoGhiNhanMua(chungTu, "  Sale Lan thu chuyển khoản ")).toBe("[ĐÃ MUA — chứng từ FT2612130001 · đã thu 890.000đ] Sale Lan thu chuyển khoản");
  });
});
