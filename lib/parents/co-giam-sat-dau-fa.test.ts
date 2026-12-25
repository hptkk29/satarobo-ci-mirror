import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => false }));

import { canKiemDauFa, datLaiDemDauFa, HAN_DEM_CHUA_TUNG_MS, type DepsGiamSat } from "./co-giam-sat-dau-fa";

const st = { bat: false, t: 1_000_000, daCap: false, loi: false, truyVan: 0 };
const deps = (): DepsGiamSat => ({
  coBat: () => st.bat,
  now: () => st.t,
  timDau: async () => {
    st.truyVan++;
    if (st.loi) throw new Error("db");
    return st.daCap;
  },
});

beforeEach(() => {
  datLaiDemDauFa();
  st.bat = false;
  st.t = 1_000_000;
  st.daCap = false;
  st.loi = false;
  st.truyVan = 0;
});

describe("[FA2-N7] canKiemDauFa — tắt cờ không được làm mất lớp chặn khi đã cấp tài khoản gia đình", () => {
  it("[FA2-N7-01] cờ BẬT ⇒ true, KHÔNG truy vấn", async () => {
    st.bat = true;
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
    expect(st.truyVan).toBe(0);
  });
  it("[FA2-N7-02] cờ TẮT ∧ CHƯA TỪNG cấp ⇒ false (hành vi cũ — PROD hiện tại)", async () => {
    expect(await canKiemDauFa(undefined, deps())).toBe(false);
  });
  it("[FA2-N7-03] cờ TẮT ∧ ĐÃ TỪNG cấp ⇒ true (vị từ vẫn chạy đủ dù cờ tắt)", async () => {
    st.daCap = true;
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
  });
  it("[FA2-N7-04] «chưa từng» được ĐỆM: nhiều lần gọi trong hạn ⇒ ĐÚNG 1 truy vấn (không chạy trên mọi request); hết hạn ⇒ tra lại", async () => {
    for (let i = 0; i < 50; i++) expect(await canKiemDauFa(undefined, deps())).toBe(false);
    expect(st.truyVan).toBe(1);
    st.t += HAN_DEM_CHUA_TUNG_MS - 1;
    await canKiemDauFa(undefined, deps());
    expect(st.truyVan).toBe(1);
    st.t += 1;
    await canKiemDauFa(undefined, deps());
    expect(st.truyVan).toBe(2);
  });
  it("[FA2-N7-05] hết hạn đệm mà giữa chừng đã có tài khoản ⇒ lần tra lại thấy «đã từng» ⇒ true, và từ đó đệm vĩnh viễn (0 truy vấn thêm)", async () => {
    expect(await canKiemDauFa(undefined, deps())).toBe(false);
    st.daCap = true;
    st.t += HAN_DEM_CHUA_TUNG_MS;
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
    const n = st.truyVan;
    st.daCap = false; // dù dữ liệu «biến mất», đã từng thấy thì vẫn coi là đã từng trong tiến trình
    st.t += 10 * HAN_DEM_CHUA_TUNG_MS;
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
    expect(st.truyVan).toBe(n);
  });
  it("[FA2-N7-06] LỖI tra cứu ⇒ true (fail-closed) và KHÔNG đệm lỗi: lần sau tra lại, hết lỗi ⇒ false", async () => {
    st.loi = true;
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
    expect(await canKiemDauFa(undefined, deps())).toBe(true);
    expect(st.truyVan).toBe(2);
    st.loi = false;
    expect(await canKiemDauFa(undefined, deps())).toBe(false);
  });
  it("[FA2-N7-07] nhiều lời gọi ĐỒNG THỜI lúc đệm trống ⇒ gộp thành MỘT truy vấn", async () => {
    const kq = await Promise.all(Array.from({ length: 20 }, () => canKiemDauFa(undefined, deps())));
    expect(kq.every((x) => x === false)).toBe(true);
    expect(st.truyVan).toBe(1);
  });
  it("[FA2-N7-08] truy vấn dùng client giao dịch được truyền vào (không mượn thêm kết nối khi đang trong giao dịch)", async () => {
    const tx = { marker: 1 } as never;
    const timDau = vi.fn(async () => false);
    await canKiemDauFa(tx, { ...deps(), timDau });
    expect(timDau).toHaveBeenCalledWith(tx);
  });
});
