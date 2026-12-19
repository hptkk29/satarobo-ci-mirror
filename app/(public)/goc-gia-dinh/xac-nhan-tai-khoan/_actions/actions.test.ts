import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  bat: true,
  phien: null as null | { user: { id: string } },
  xin: vi.fn(async (_p: Record<string, unknown>) => ({ ok: true as const })),
  xacNhan: vi.fn(async () => ({ ok: true as const, chiTiet: "KHONG_CO_YEU_CAU" })),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: () => h.notFound() }));
vi.mock("next/server", () => ({ after: (f: () => unknown) => void f() }));
vi.mock("@/lib/auth", () => ({ auth: async () => h.phien }));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => h.bat }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.9" }) }));
vi.mock("@/lib/parents/cap-tai-khoan-gia-dinh-prisma", () => ({ khoYeuCauThat: { xemYeuCau: vi.fn() }, taoCapDeps: () => ({ choPhepTheoIp: async () => true }) }));
vi.mock("@/lib/parents/thu-cap-tai-khoan-mau", () => ({ sdtBonSoCuoi: (s: string) => s.slice(-4) }));
vi.mock("@/lib/parents/cap-tai-khoan-gia-dinh", () => ({ xinCapTaiKhoanGiaDinh: h.xin, xacNhanCapTaiKhoanGiaDinh: h.xacNhan }));

import { xinCapTaiKhoanGiaDinhAction } from "./actions";

beforeEach(() => {
  vi.useFakeTimers();
  h.bat = true;
  h.phien = null;
  h.xin.mockClear();
  h.notFound.mockClear();
});
afterEach(() => vi.useRealTimers());

async function chay(input: Parameters<typeof xinCapTaiKhoanGiaDinhAction>[0]) {
  const p = xinCapTaiKhoanGiaDinhAction(input);
  await vi.advanceTimersByTimeAsync(1000);
  return p;
}

describe("[FA2-ACT] xinCapTaiKhoanGiaDinhAction", () => {
  it("[FA2-ACT-01] cờ V2 tắt ⇒ 404, lõi không chạy", async () => {
    h.bat = false;
    await expect(xinCapTaiKhoanGiaDinhAction({ sdt: "0900000401", email: "a@b.co", dongY: true })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.xin).not.toHaveBeenCalled();
  });
  it("[FA2-ACT-02] ô bẫy có giá trị ⇒ trả LỜI CHUNG {ok:true}, lõi KHÔNG chạy (không tra cứu, không ghi, không gửi, không tiêu trần)", async () => {
    expect(await chay({ sdt: "0900000401", email: "a@b.co", dongY: true, bay: "http://spam" })).toEqual({ ok: true });
    expect(h.xin).not.toHaveBeenCalled();
  });
  it("[FA2-ACT-03] ô bẫy toàn khoảng trắng / rỗng / vắng ⇒ coi như không điền, lõi chạy bình thường", async () => {
    for (const bay of [undefined, "", "   "]) {
      h.xin.mockClear();
      await chay({ sdt: "0900000401", email: "a@b.co", dongY: true, bay });
      expect(h.xin).toHaveBeenCalledTimes(1);
    }
  });
  it("[FA2-ACT-04] đã đăng nhập ⇒ lõi nhận daDangNhap=true (lõi trả lời chung, không tạo gì)", async () => {
    h.phien = { user: { id: "u1" } };
    await chay({ sdt: "0900000401", email: "a@b.co", dongY: true });
    expect(h.xin.mock.calls[0]![0]).toMatchObject({ daDangNhap: true });
  });
  it("[FA2-ACT-05] chưa đăng nhập ⇒ daDangNhap=false; IP chuyển cho lõi để ghi vết đồng ý", async () => {
    await chay({ sdt: "0900000401", email: "a@b.co", dongY: true });
    expect(h.xin.mock.calls[0]![0]).toMatchObject({ daDangNhap: false, consentIp: "203.0.113.9" });
  });
  it("[FA2-ACT-06] ô bẫy KHÔNG đi vào lõi (lõi không nhận trường `bay`)", async () => {
    await chay({ sdt: "0900000401", email: "a@b.co", dongY: true, bay: "" });
    expect(Object.keys(h.xin.mock.calls[0]![0]).sort()).toEqual(["consentIp", "daDangNhap", "deps", "dongY", "emailRaw", "sdtRaw"]);
  });
  it("[FA2-ACT-07] sàn thời gian: ô bẫy cũng chờ đủ 900 ms (không phân biệt được bằng độ trễ)", async () => {
    let xong = false;
    const p = xinCapTaiKhoanGiaDinhAction({ sdt: "0900000401", email: "a@b.co", dongY: true, bay: "x" }).then((r) => {
      xong = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(800);
    expect(xong).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(await p).toEqual({ ok: true });
  });
});
