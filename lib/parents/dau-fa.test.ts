import { beforeEach, describe, expect, it, vi } from "vitest";

const kho = vi.hoisted(() => ({
  users: [] as { id: string; phone: string | null; phoneVerifiedAt: Date | null }[],
  dau: new Set<string>(),
  truyVan: 0,
  bat: true,
  daTungCap: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => kho.bat }));
// N7: bộ đệm «đã từng cấp TK gia đình» có test riêng (`co-giam-sat-dau-fa.test.ts`); ở đây chỉ điều khiển kết quả của nó.
vi.mock("./co-giam-sat-dau-fa", () => ({ canKiemDauFa: async () => kho.bat || kho.daTungCap }));
vi.mock("@/lib/phone", () => ({ phoneVariants: (p: string) => (p ? [`84${p.replace(/^(84|0)/, "")}`, `0${p.replace(/^(84|0)/, "")}`] : []) }));

import { coDauFaTheoSdtHeThong, laTkFaChuaXacMinhSdt, tkFaChuaXacMinhSdtTheoEmail, tkFaChuaXacMinhSdtTheoId, tkFaChuaXacMinhSdtTheoSdt } from "./dau-fa";

const client = {
  user: {
    findFirst: async ({ where }: { where: { id?: string; phone?: { in: string[] } } }) =>
      (() => {
        kho.truyVan++;
        return kho.users.find((u) => (where.id ? u.id === where.id : where.phone ? where.phone.in.includes(u.phone ?? "\0") : false)) ?? null;
      })(),
  },
  sitePolicyAcceptance: { findFirst: async ({ where }: { where: { userId: string } }) => (kho.truyVan++, kho.dau.has(where.userId) ? { id: "d" } : null) },
} as never;

describe("[FA-B1] vị từ dùng chung «TK gia đình chưa xác minh SĐT»", () => {
  beforeEach(() => {
    kho.users.length = 0;
    kho.dau.clear();
    kho.truyVan = 0;
    kho.bat = true;
    kho.daTungCap = false;
  });

  it("[FA-L53-03] tkFaChuaXacMinhSdtTheoEmail: cờ TẮT ∧ chưa từng cấp ⇒ false, 0 truy vấn; cờ BẬT ⇒ chỉ TK FA chưa xác minh bị chặn", async () => {
    kho.users.push({ id: "fa", phone: "84900000009", phoneVerifiedAt: null });
    kho.dau.add("fa");
    kho.bat = false;
    expect(await tkFaChuaXacMinhSdtTheoEmail(client, "a@example.invalid")).toBe(false);
    expect(kho.truyVan).toBe(0);
  });

  it("[FA-L53-02] coDauFaTheoSdtHeThong: cờ TẮT ⇒ false mà KHÔNG chạm `db` (db mock = {} sẽ ném nếu chạm) — nhận bài DISC / đổi SĐT y hệt bản gốc", async () => {
    kho.bat = false;
    expect(await coDauFaTheoSdtHeThong("0900000009")).toBe(false);
  });

  it("[FA-L53-01] CỜ TẮT ∧ chưa từng cấp ⇒ cả ba vị từ trả false với ĐÚNG 0 truy vấn (rẽ sớm về hành vi cũ), kể cả khi có TK FA chưa xác minh", async () => {
    kho.users.push({ id: "fa", phone: "84900000009", phoneVerifiedAt: null });
    kho.dau.add("fa");
    kho.bat = false;
    expect(await tkFaChuaXacMinhSdtTheoId(client, "fa")).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "0900000009")).toBe(false);
    expect(kho.truyVan).toBe(0);
  });

  it("[FA2-N7-09] CỜ TẮT ∧ ĐÃ TỪNG cấp ⇒ vị từ VẪN chạy đủ: TK FA chưa xác minh SĐT vẫn bị chặn (tắt cờ không mở lại lỗ B1)", async () => {
    kho.users.push({ id: "fa", phone: "84900000009", phoneVerifiedAt: null });
    kho.dau.add("fa");
    kho.bat = false;
    kho.daTungCap = true;
    expect(await tkFaChuaXacMinhSdtTheoId(client, "fa")).toBe(true);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "0900000009")).toBe(true);
    expect(await tkFaChuaXacMinhSdtTheoEmail(client, "a@example.invalid")).toBe(false); // không có User theo email này ⇒ không chặn
    expect(kho.truyVan).toBeGreaterThan(0);
  });

  it("[FA2-N7-10] CỜ TẮT ∧ ĐÃ TỪNG cấp: tài khoản cũ (không dấu) và FA đã xác minh SĐT KHÔNG bị chặn (không đổi hành vi ngoài TK FA)", async () => {
    kho.users.push({ id: "cu", phone: "84900000001", phoneVerifiedAt: null }, { id: "fa-ok", phone: "84900000002", phoneVerifiedAt: new Date() });
    kho.dau.add("fa-ok");
    kho.bat = false;
    kho.daTungCap = true;
    expect(await tkFaChuaXacMinhSdtTheoId(client, "cu")).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoId(client, "fa-ok")).toBe(false);
  });

  it("[FA-B1-01] thuần: chỉ (có dấu FA ∧ phoneVerifiedAt null) mới chặn", () => {
    expect(laTkFaChuaXacMinhSdt({ coDauFa: true, phoneVerifiedAt: null })).toBe(true);
    expect(laTkFaChuaXacMinhSdt({ coDauFa: true, phoneVerifiedAt: new Date() })).toBe(false);
    expect(laTkFaChuaXacMinhSdt({ coDauFa: false, phoneVerifiedAt: null })).toBe(false);
    expect(laTkFaChuaXacMinhSdt({ coDauFa: false, phoneVerifiedAt: new Date() })).toBe(false);
  });

  it("[FA-B1-02] tài khoản cũ (không dấu, SĐT chưa xác minh) KHÔNG bị chặn — không đổi hành vi", async () => {
    kho.users.push({ id: "cu", phone: "84900000001", phoneVerifiedAt: null });
    expect(await tkFaChuaXacMinhSdtTheoId(client, "cu")).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "0900000001")).toBe(false);
  });

  it("[FA-B1-03] tài khoản FA chưa xác minh SĐT ⇒ chặn, tra theo id lẫn theo SĐT (cả dạng 0… và 84…)", async () => {
    kho.users.push({ id: "fa", phone: "84900000002", phoneVerifiedAt: null });
    kho.dau.add("fa");
    expect(await tkFaChuaXacMinhSdtTheoId(client, "fa")).toBe(true);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "84900000002")).toBe(true);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "0900000002")).toBe(true);
  });

  it("[FA-B1-04] FA đã xác minh SĐT qua Zalo ⇒ thôi chặn", async () => {
    kho.users.push({ id: "fa", phone: "84900000003", phoneVerifiedAt: new Date() });
    kho.dau.add("fa");
    expect(await tkFaChuaXacMinhSdtTheoId(client, "fa")).toBe(false);
  });

  it("[FA-B1-05] không có tài khoản / SĐT rỗng ⇒ false", async () => {
    expect(await tkFaChuaXacMinhSdtTheoId(client, "khong-co")).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "84911111111")).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoSdt(client, "")).toBe(false);
  });
});
