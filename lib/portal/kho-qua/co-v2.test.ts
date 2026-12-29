// @vitest-environment node
/**
 * [KHO-V2-*] FLAG-AUDIT-0512 L1 — kho quà Cổng PH thuộc Góc gia đình V2: cờ `GOC_GIA_DINH_V2_ENABLED` TẮT ⇒ mọi bộ đóng, không cấp quyền, KHÔNG chạm thẻ `sr_qua`/DB.
 * Chạy qua `@/lib/flags` THẬT (đặt env), mock chỉ phần đọc dữ liệu — để gỡ cổng V2 khỏi `quyen.ts` làm test này ĐỎ.
 * Không DB, không mạng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const h = vi.hoisted(() => ({
  timUser: vi.fn(async () => ({ phone: "84905123456", phoneVerifiedAt: new Date("2026-12-01T00:00:00Z") })),
  timLead: vi.fn(async () => [{ familyGifts: ["disc"] }]),
  theQua: vi.fn(async () => ["tu-sach"]),
  timDaCap: vi.fn(async () => [{ giftSet: "suc-khoe" }, { giftSet: "rac" }]),
  boChoNguoiDaNhan: vi.fn(),
}));
const { timUser, timLead, theQua, timDaCap, boChoNguoiDaNhan } = h;
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: h.timUser }, lead: { findMany: h.timLead }, familyGiftEntitlement: { findMany: h.timDaCap } } }));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ boQuaDaNhan: () => h.theQua() }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaChoNguoiDaNhan: (n: string) => h.boChoNguoiDaNhan(n) }));

import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { CO_TINH_NANG_QUA, boQuaTrongKho, docQuyenKhoQua } from "./quyen";

const CO = ["DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"] as const;
const cu = Object.fromEntries(CO.map((k) => [k, process.env[k]]));
/** Trạng thái PROD hiện tại theo Owner: ba cờ tính năng bật, V2 vắng. */
function datProdHienTai() {
  process.env.DISC_ENABLED = "true";
  process.env.SUC_KHOE_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  delete process.env.GOC_GIA_DINH_V2_ENABLED;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  boChoNguoiDaNhan.mockReset().mockImplementation(async (n: "disc" | "suc-khoe" | "tu-sach") => boQuaDangBat(n));
  theQua.mockClear();
  timUser.mockClear();
  timLead.mockClear();
  timDaCap.mockClear();
});
afterEach(() => {
  for (const k of CO) {
    if (cu[k] === undefined) delete process.env[k];
    else process.env[k] = cu[k];
  }
  vi.restoreAllMocks();
});

describe("[KHO-V2-01] CO_TINH_NANG_QUA = V2 ∧ cờ tính năng", () => {
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"], ["1", "1"], ["rỗng", ""]])("V2 %s + cả ba tính năng bật ⇒ cả ba bộ ĐÓNG", (_ten, v2) => {
    datProdHienTai();
    if (v2 !== undefined) process.env.GOC_GIA_DINH_V2_ENABLED = v2;
    for (const n of NGUON_QUA) expect(CO_TINH_NANG_QUA[n](), n).toBe(false);
  });
  it("V2 bật ⇒ mỗi bộ mở đúng theo cờ tính năng của nó", () => {
    datProdHienTai();
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    for (const n of NGUON_QUA) expect(CO_TINH_NANG_QUA[n](), n).toBe(true);
    delete process.env.SUC_KHOE_ENABLED;
    expect(CO_TINH_NANG_QUA["suc-khoe"]()).toBe(false);
    expect(CO_TINH_NANG_QUA.disc()).toBe(true);
    expect(CO_TINH_NANG_QUA["tu-sach"]()).toBe(true);
  });
});

describe("[KHO-V2-02] V2 TẮT ⇒ kho rỗng, không cấp quyền, không chạm dữ liệu", () => {
  it("boQuaTrongKho() = {} và không đọc cấu hình quà của bộ nào", async () => {
    datProdHienTai();
    expect(await boQuaTrongKho()).toEqual({});
    expect(boChoNguoiDaNhan).not.toHaveBeenCalled();
  });
  it("docQuyenKhoQua() = không bộ nào, chưa xác minh; KHÔNG đọc thẻ sr_qua, KHÔNG truy vấn User/Lead.familyGifts/FamilyGiftEntitlement (kể cả khi bên gọi đã có `bo`)", async () => {
    datProdHienTai();
    const bo = { disc: boQuaDangBat("disc") ?? undefined };
    expect(await docQuyenKhoQua("u1")).toEqual({ duocCap: [], daXacMinhSdt: false });
    expect(await docQuyenKhoQua("u1", bo)).toEqual({ duocCap: [], daXacMinhSdt: false });
    expect(theQua).not.toHaveBeenCalled();
    expect(timUser).not.toHaveBeenCalled();
    expect(timLead).not.toHaveBeenCalled();
    expect(timDaCap).not.toHaveBeenCalled();
  });
});

describe("[KHO-V2-03] V2 BẬT ⇒ hành vi cũ nguyên vẹn (hồi quy luồng ON)", () => {
  it("boQuaTrongKho() có đủ ba bộ; docQuyenKhoQua() hợp thẻ máy ∪ lead theo SĐT đã xác minh ∪ bộ ghi cho tài khoản", async () => {
    datProdHienTai();
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    const bo = await boQuaTrongKho();
    expect(Object.keys(bo).sort()).toEqual([...NGUON_QUA].sort());
    const q = await docQuyenKhoQua("u1", bo);
    expect(q.daXacMinhSdt).toBe(true);
    expect([...q.duocCap].sort()).toEqual(["disc", "suc-khoe", "tu-sach"]);
    expect(theQua).toHaveBeenCalledTimes(1);
    expect(timUser).toHaveBeenCalledTimes(1);
    expect(timDaCap).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "u1" } }));
  });
});
