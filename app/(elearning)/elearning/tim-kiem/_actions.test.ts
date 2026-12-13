/**
 * [HTK-A-*] Tìm nhanh: cùng nguồn + bộ lọc với trang Tìm kiếm; không đăng nhập ⇒ từ chối; từ khoá ngắn ⇒ không chạm DB; trả tối đa 30 dòng nhưng ĐẾM trên toàn bộ.
 * Và tệp "use server" chỉ được export hàm async (một `export const` làm sập CẢ khu khi biên dịch — đã gặp thật 05/12/2026).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const h = vi.hoisted(() => ({ auth: vi.fn(), actor: vi.fn(), nap: vi.fn(), scoped: vi.fn(), can: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: h.actor }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: h.scoped }));
vi.mock("@/lib/permissions/can", () => ({ can: h.can }));
vi.mock("@/lib/elearning/tim-kiem-view", () => ({ napNguonTimKiem: h.nap }));

import { timKiemNhanhAction } from "./_actions";

const mot = (i: number, loai: "khoa" | "bai" = "bai") => ({ loai, id: `${loai}-${i}`, tieuDe: `Bài pin số ${i}`, nguCanh: "", href: `/x/${i}` });

beforeEach(() => {
  h.auth.mockReset().mockResolvedValue({ user: { id: "u1" } });
  h.actor.mockReset().mockResolvedValue({ id: "u1" });
  h.scoped.mockReset().mockReturnValue({ db: true });
  h.nap.mockReset().mockResolvedValue([mot(1, "khoa"), mot(2), { ...mot(3), tieuDe: "Không liên quan" }]);
  h.can.mockReset().mockReturnValue(true);
  process.env.ELEARNING_ENABLED = "true";
});
const CO_CU = process.env.ELEARNING_ENABLED;
afterEach(() => {
  if (CO_CU === undefined) delete process.env.ELEARNING_ENABLED;
  else process.env.ELEARNING_ENABLED = CO_CU;
});

describe("[HTK-A-00] cờ ELEARNING_ENABLED + quyền elearning:portal:access (W21-F1)", () => {
  it("🔴 cờ OFF (vắng / khác đúng chuỗi \"true\") ⇒ từ chối; KHÔNG đọc tác nhân, KHÔNG chạm nguồn", async () => {
    for (const v of [undefined, "1", "TRUE", "false", ""]) {
      if (v === undefined) delete process.env.ELEARNING_ENABLED;
      else process.env.ELEARNING_ENABLED = v;
      expect(await timKiemNhanhAction({ q: "pin" }), String(v)).toEqual({ ok: false, loi: "Không tìm thấy" });
    }
    expect(h.actor).not.toHaveBeenCalled();
    expect(h.scoped).not.toHaveBeenCalled();
    expect(h.nap).not.toHaveBeenCalled();
  });
  it("🔴 thiếu quyền ⇒ từ chối, can() hỏi đúng elearning:portal:access, KHÔNG chạm nguồn (cả từ khoá ngắn)", async () => {
    h.can.mockReturnValue(false);
    for (const q of ["pin", "p"]) expect(await timKiemNhanhAction({ q })).toEqual({ ok: false, loi: "Không có quyền" });
    expect(h.can).toHaveBeenCalledWith({ id: "u1" }, "elearning:portal:access");
    expect(h.scoped).not.toHaveBeenCalled();
    expect(h.nap).not.toHaveBeenCalled();
  });
  it("đủ cờ + quyền ⇒ trả kết quả của CHÍNH người đăng nhập", async () => {
    const r = await timKiemNhanhAction({ q: "pin" });
    expect(r).toMatchObject({ ok: true, q: "pin" });
    expect(r.ok && r.ds.map((k) => k.id)).toEqual(["khoa-1", "bai-2"]);
    expect(h.nap.mock.calls[0][1]).toBe("u1");
  });
});

describe("[HTK-A-01] cổng và nguồn", () => {
  it("chưa đăng nhập ⇒ từ chối, KHÔNG chạm nguồn", async () => {
    h.auth.mockResolvedValue(null);
    expect(await timKiemNhanhAction({ q: "pin" })).toEqual({ ok: false, loi: "Chưa đăng nhập" });
    expect(h.nap).not.toHaveBeenCalled();
  });
  it("từ khoá < 2 chữ / đầu vào lạ ⇒ rỗng và không chạm nguồn", async () => {
    for (const v of [{ q: "p" }, { q: "   " }, {}, null, "pin", { q: 5 }]) {
      const r = await timKiemNhanhAction(v);
      expect(r).toMatchObject({ ok: true, ds: [] });
    }
    expect(h.nap).not.toHaveBeenCalled();
  });
  it("khoá theo CHÍNH người đăng nhập: nguồn nhận userId của phiên, không nhận id từ đầu vào", async () => {
    await timKiemNhanhAction({ q: "pin", userId: "nguoi-khac" });
    expect(h.nap).toHaveBeenCalledTimes(1);
    expect(h.nap.mock.calls[0][1]).toBe("u1");
  });
});

describe("[HTK-A-02] lọc, đếm, cắt", () => {
  it("lọc theo tiêu đề (không dấu cũng khớp) và đếm theo loại", async () => {
    const r = await timKiemNhanhAction({ q: "PIN" });
    expect(r.ok && r.ds.map((k) => k.id)).toEqual(["khoa-1", "bai-2"]);
    expect(r.ok && r.dem).toEqual({ "tat-ca": 2, khoa: 1, bai: 1, "chung-nhan": 0 });
  });
  it("trả tối đa 30 dòng nhưng số đếm tính trên TOÀN BỘ kết quả", async () => {
    h.nap.mockResolvedValue(Array.from({ length: 45 }, (_, i) => mot(i)));
    const r = await timKiemNhanhAction({ q: "pin" });
    expect(r.ok && r.ds.length).toBe(30);
    expect(r.ok && r.dem["tat-ca"]).toBe(45);
  });
});

describe("[HTK-A-W] tệp use server", () => {
  it("chỉ export hàm async + kiểu (không `export const`)", () => {
    const src = readFileSync(join(process.cwd(), "app/(elearning)/elearning/tim-kiem/_actions.ts"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(src.match(/^export (?!async function|type )/gm)).toBeNull();
  });
});
