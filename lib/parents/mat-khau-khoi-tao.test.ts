import { beforeEach, describe, expect, it, vi } from "vitest";

type Dong = { identifier: string; token: string; expires: Date };
const kho = vi.hoisted(() => ({ ve: [] as { identifier: string; token: string; expires: Date }[], faMark: new Set<string>(), truyVanVe: 0, truyVanDau: 0, daTungCap: false }));

vi.mock("server-only", () => ({}));
// N7: bộ đệm «đã từng cấp TK gia đình» có test riêng (`co-giam-sat-dau-fa.test.ts`); ở đây điều khiển kết quả: cờ BẬT hoặc đã từng cấp ⇒ chạy đủ.
vi.mock("./co-giam-sat-dau-fa", () => ({ canKiemDauFa: async () => process.env.GOC_GIA_DINH_V2_ENABLED === "true" || kho.daTungCap }));
vi.mock("@/lib/db", () => ({
  db: {
    verificationToken: {
      create: async ({ data }: { data: Dong }) => {
        if (kho.ve.some((d) => d.token === data.token)) throw new Error("unique token");
        kho.ve.push({ ...data });
        return data;
      },
      findFirst: async ({ where }: { where: { identifier: { startsWith: string } } }) => (kho.truyVanVe++, kho.ve).find((d) => d.identifier.startsWith(where.identifier.startsWith)) ?? null,
      updateMany: async ({ where, data }: { where: { identifier: string; token: string }; data: { identifier: string } }) => {
        const d = kho.ve.find((x) => x.identifier === where.identifier && x.token === where.token);
        if (!d) return { count: 0 };
        d.identifier = data.identifier;
        return { count: 1 };
      },
    },
    sitePolicyAcceptance: { findFirst: async ({ where }: { where: { userId: string } }) => (kho.truyVanDau++, kho.faMark.has(where.userId) ? { id: "x" } : null) },
  },
}));

import { dauVanTayHash, docVe, maDinhDanhVe, quyetDinhDangNhapMatKhauKhoiTao, HAN_MAT_KHAU_KHOI_TAO_MS } from "./mat-khau-khoi-tao-luat";
import { choPhepDangNhapMatKhauKhoiTao, coDauFa, coDauFaHeThong, ghiVeMatKhauKhoiTao, voHieuMatKhauKhoiTao } from "./mat-khau-khoi-tao";

const HASH = "$2a$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345";
const NOW = new Date("2026-12-03T03:00:00.000Z");

describe("[FA-MK-LUAT] quyết định đăng nhập bằng mật khẩu khởi tạo (thuần)", () => {
  const fp = dauVanTayHash(HASH);
  const ve = (trangThai: "init" | "used" | "done", hetHanMs: number) => docVe(maDinhDanhVe("u1", trangThai, hetHanMs), fp);
  const q = (p: Partial<Parameters<typeof quyetDinhDangNhapMatKhauKhoiTao>[0]>) =>
    quyetDinhDangNhapMatKhauKhoiTao({ coDauFa: true, ve: ve("init", NOW.getTime() + 1000), dauVanTayHienTai: fp, now: NOW.getTime(), ...p });

  it("[FA-MK-01] KHÔNG dấu FA ⇒ QUA, kể cả khi vé hỏng/thiếu (PH thường, PH bị admin reset không bị gác)", () => {
    expect(q({ coDauFa: false, ve: null })).toBe("QUA");
  });
  it("[FA-MK-02] có dấu FA mà không có vé ⇒ CHAN (fail-closed)", () => {
    expect(q({ ve: null })).toBe("CHAN");
  });
  it("[FA-MK-03] init còn hạn ⇒ QUA_VA_TIEU; init hết hạn (đúng mốc) ⇒ CHAN", () => {
    expect(q({})).toBe("QUA_VA_TIEU");
    expect(q({ ve: ve("init", NOW.getTime()) })).toBe("CHAN");
  });
  it("[FA-MK-04] used ⇒ CHAN; done ⇒ QUA", () => {
    expect(q({ ve: ve("used", NOW.getTime() + 1000) })).toBe("CHAN");
    expect(q({ ve: ve("done", NOW.getTime() + 1000) })).toBe("QUA");
  });
  it("[FA-MK-05] vân tay không khớp mật khẩu hiện tại (đã đổi / admin reset) ⇒ QUA dù vé used/hết hạn", () => {
    const khac = dauVanTayHash("$2a$10$khac");
    expect(q({ ve: ve("used", NOW.getTime() + 1000), dauVanTayHienTai: khac })).toBe("QUA");
    expect(q({ ve: ve("init", 1), dauVanTayHienTai: khac })).toBe("QUA");
  });
  it("[FA-MK-06] docVe: sai khuôn / trạng thái lạ / hạn không phải số ⇒ null", () => {
    expect(docVe("fa-tk:u1:init", fp)).toBeNull();
    expect(docVe("fa-tk:u1:xx:1", fp)).toBeNull();
    expect(docVe("fa-tk:u1:init:abc", fp)).toBeNull();
    expect(docVe("khac:u1:init:1", fp)).toBeNull();
    expect(docVe("fa-tk:u1:init:1", "")).toBeNull();
  });
});

describe("[FA-MK-DB] vé mật khẩu khởi tạo trên kho giả", () => {
  beforeEach(() => {
    kho.ve.length = 0;
    kho.faMark.clear();
  });

  async function capVe(userId = "u1") {
    kho.faMark.add(userId);
    return ghiVeMatKhauKhoiTao((await import("@/lib/db")).db as never, { userId, hashDaBam: HASH, now: NOW });
  }

  it("[FA-MK-07] hạn = đúng 48 giờ tính từ lúc cấp; vé ghi dấu vân tay chứ KHÔNG ghi chuỗi bcrypt/mật khẩu", async () => {
    const { hetHan } = await capVe();
    expect(hetHan.getTime() - NOW.getTime()).toBe(HAN_MAT_KHAU_KHOI_TAO_MS);
    expect(kho.ve).toHaveLength(1);
    expect(kho.ve[0]!.token).toBe(dauVanTayHash(HASH));
    expect(JSON.stringify(kho.ve)).not.toContain(HASH);
  });

  it("[FA-MK-08] đăng nhập lần 1 qua, lần 2 bằng CHÍNH mật khẩu đó bị chặn (một lần đăng nhập)", async () => {
    await capVe();
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW })).toBe(true);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW })).toBe(false);
  });

  it("[FA-MK-09] hết hạn 48h ⇒ chặn dù chưa dùng lần nào", async () => {
    await capVe();
    const sau = new Date(NOW.getTime() + HAN_MAT_KHAU_KHOI_TAO_MS + 1);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: sau })).toBe(false);
  });

  it("[FA-MK-10] tài khoản KHÔNG có dấu FA ⇒ qua, không đụng kho vé", async () => {
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u-thuong", hashHienTai: HASH, now: NOW })).toBe(true);
    expect(kho.ve).toHaveLength(0);
  });

  it("[FA-MK-11] admin reset sau khi đã dùng (hash mới) ⇒ mật khẩu mới vào được, không bị vé cũ chặn", async () => {
    await capVe();
    await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW });
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: "$2a$10$admin-vua-dat", now: NOW })).toBe(true);
  });

  it("[FA-MK-12] dấu FA có mà vé bị dọn mất ⇒ chặn (fail-closed), không mở lại mật khẩu khởi tạo", async () => {
    await capVe();
    kho.ve.length = 0;
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW })).toBe(false);
  });

  it("[FA-MK-13] voHieuMatKhauKhoiTao: idempotent, không ném khi không có vé; sau đó mật khẩu không bị gác", async () => {
    await expect(voHieuMatKhauKhoiTao("khong-co")).resolves.toBeUndefined();
    await capVe();
    await voHieuMatKhauKhoiTao("u1");
    await voHieuMatKhauKhoiTao("u1");
    expect(kho.ve[0]!.identifier).toMatch(/^fa-tk:u1:done:/);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW })).toBe(true);
  });

  it("[FA-MK-14] coDauFa đọc đúng sổ đồng ý", async () => {
    const c = (await import("@/lib/db")).db as never;
    expect(await coDauFa(c, "u1")).toBe(false);
    kho.faMark.add("u1");
    expect(await coDauFa(c, "u1")).toBe(true);
  });
});

describe("[FA-MK-L5] cờ Góc gia đình TẮT (nghiemNgat=false) — rẽ sớm về hành vi cũ (L5-3 của Coordinator)", () => {
  beforeEach(() => {
    kho.ve.length = 0;
    kho.faMark.clear();
    kho.truyVanVe = 0;
    kho.truyVanDau = 0;
    kho.daTungCap = false;
  });

  it("[FA2-N7-11] coDauFaHeThong: cờ TẮT ∧ ĐÃ TỪNG cấp ⇒ VẪN tra dấu FA (tắt cờ không mất lớp chặn đổi SĐT / quên mật khẩu)", async () => {
    kho.faMark.add("u1");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    kho.daTungCap = true;
    expect(await coDauFaHeThong("u1")).toBe(true);
    expect(kho.truyVanDau).toBe(1);
    vi.unstubAllEnvs();
  });

  it("[FA-MK-L5-0] coDauFaHeThong (đổi SĐT / quên mật khẩu): cờ TẮT ∧ chưa từng cấp ⇒ false, ĐÚNG 0 truy vấn dù có dấu FA; cờ BẬT ⇒ tra dấu", async () => {
    kho.faMark.add("u1");
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(await coDauFaHeThong("u1")).toBe(false);
    expect(kho.truyVanDau).toBe(0);
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    expect(await coDauFaHeThong("u1")).toBe(true);
    expect(kho.truyVanDau).toBe(1);
    vi.unstubAllEnvs();
  });

  it("[FA-MK-L5-1] PH thường (không vé): qua; ĐÚNG 1 truy vấn vé, 0 truy vấn dấu FA", async () => {
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u-thuong", hashHienTai: HASH, now: NOW, nghiemNgat: false })).toBe(true);
    expect(kho.truyVanVe).toBe(1);
    expect(kho.truyVanDau).toBe(0);
  });

  it("[FA-MK-L5-2] có dấu FA mà vé bị dọn: cờ TẮT ⇒ qua (đường cũ); cờ BẬT ⇒ vẫn chặn (FA-MK-12)", async () => {
    kho.faMark.add("u1");
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW, nghiemNgat: false })).toBe(true);
    expect(kho.truyVanDau).toBe(0);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW })).toBe(false);
  });

  it("[FA-MK-L5-3] CÓ vé + dấu FA: cờ TẮT vẫn gác một-lần và hết-hạn (F-B: tắt cờ không biến mật khẩu khởi tạo thành vĩnh viễn)", async () => {
    kho.faMark.add("u1");
    await ghiVeMatKhauKhoiTao(kho as never, { userId: "u1", hashDaBam: HASH, now: NOW }).catch(() => {});
    if (kho.ve.length === 0) kho.ve.push({ identifier: maDinhDanhVe("u1", "init", NOW.getTime() + HAN_MAT_KHAU_KHOI_TAO_MS), token: dauVanTayHash(HASH), expires: new Date(NOW.getTime() + 1e12) });
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW, nghiemNgat: false })).toBe(true);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: NOW, nghiemNgat: false })).toBe(false);
    const sau = new Date(NOW.getTime() + HAN_MAT_KHAU_KHOI_TAO_MS + 1);
    kho.ve[0]!.identifier = maDinhDanhVe("u1", "init", NOW.getTime() + HAN_MAT_KHAU_KHOI_TAO_MS);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: "u1", hashHienTai: HASH, now: sau, nghiemNgat: false })).toBe(false);
  });
});
