// @vitest-environment node
/**
 * Nháp ảnh RIÊNG TƯ (Owner 05/12/2026 «Giai đoạn sau D2» mục 5). Lỗi đo 04/12: ảnh nháp lên thẳng bucket CÔNG KHAI, «Bỏ nháp» xong
 * tệp vẫn mở vô danh. Nay byte nháp nằm ở dòng `pub-anh-tep-nhap` và chỉ lên bucket công khai khi XUẤT BẢN.
 *
 *  [TNR-01] lưu nháp bằng tệp nháp còn tồn tại ⇒ nháp trỏ URL nội bộ, KHÔNG gọi R2.
 *  [TNR-02] tệp nháp không tồn tại ⇒ từ chối, không ghi.
 *  [TNR-03] ghi đè nháp bằng tệp khác ⇒ tệp CŨ bị xoá, tệp mới giữ.
 *  [TNR-04] bỏ nháp / về ảnh gốc / theo ảnh chung / dùng lại ảnh có sẵn ⇒ tệp nháp bị xoá.
 *  [TNR-05] xuất bản ⇒ đúng MỘT PutObject (uploads/images/…/anh-public-…), bản chạy + lịch sử KHÔNG mang URL nội bộ, nháp + tệp nháp hết.
 *  [TNR-06] giao dịch xuất bản hỏng ⇒ gỡ đúng đối tượng vừa đẩy (DeleteObject cùng khoá), bảng nguyên trạng.
 *  [TNR-07] nháp bị đổi giữa lúc đẩy và giao dịch ⇒ từ chối, gỡ đối tượng vừa đẩy.
 *  [TNR-08] cùng luật cho ảnh THEO VỊ TRÍ (D2).
 *  [TNR-09] nháp CDN cũ (trước bản vá) vẫn xuất bản được, không gọi R2.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  bang: new Map<string, string>(),
  r2: [] as { lenh: string; Key: string }[],
  hongLs: false,
  chenTruocGiaoDich: null as null | (() => void),
}));

const k = (p: string, c: string) => `${p}|${c}`;
type Where = { pageKey_contentKey: { pageKey: string; contentKey: string } };
const sitePageContent = {
  findUnique: async ({ where }: { where: Where }) => {
    const v = m.bang.get(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey));
    return v === undefined ? null : { contentValue: v };
  },
  findMany: async ({ where }: { where: { pageKey: string | { in: string[] } } }) => {
    const ds = typeof where.pageKey === "string" ? [where.pageKey] : where.pageKey.in;
    return [...m.bang].filter(([kk]) => ds.includes(kk.split("|")[0])).map(([kk, v]) => ({ pageKey: kk.split("|")[0], contentKey: kk.split("|")[1], contentValue: v }));
  },
  count: async ({ where }: { where: { pageKey: string; contentKey: string } }) => (m.bang.has(k(where.pageKey, where.contentKey)) ? 1 : 0),
  create: async ({ data }: { data: { pageKey: string; contentKey: string; contentValue: string } }) => {
    m.bang.set(k(data.pageKey, data.contentKey), data.contentValue);
  },
  upsert: async ({ where, update }: { where: Where; update: { contentValue: string } }) => {
    if (m.hongLs && where.pageKey_contentKey.pageKey.endsWith("-ls")) throw new Error("DB hỏng");
    m.bang.set(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey), update.contentValue);
  },
  deleteMany: async ({ where }: { where: { pageKey: string; contentKey: string | { in: string[] } } }) => {
    const ds = typeof where.contentKey === "string" ? [where.contentKey] : where.contentKey.in;
    let n = 0;
    for (const c of ds) if (m.bang.delete(k(where.pageKey, c))) n++;
    return { count: n };
  },
};

vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => ({ user: { id: "u1", name: "Marketing A" } }) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/check-permission", () => ({ assertPermission: async () => {} }));
vi.mock("@/lib/db-scope", () => ({
  scopedDb: () => ({
    sitePageContent,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      m.chenTruocGiaoDich?.();
      const chup = new Map(m.bang);
      try {
        return await fn({ sitePageContent });
      } catch (e) {
        m.bang = chup;
        throw e;
      }
    },
  }),
}));
vi.mock("@/lib/storage/r2-client", () => ({
  getR2Bucket: () => "bucket-cong-khai",
  getPublicUrl: (key: string) => `https://cdn.satarobo.vn/${key}`,
  getR2Client: () => ({
    send: async (c: { constructor: { name: string }; input: { Key: string } }) => {
      m.r2.push({ lenh: c.constructor.name, Key: c.input.Key });
      return {};
    },
  }),
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "test.satarobo.vn" }) }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));

import { boNhapAnhPublicAction, khoiPhucAnhPublicAction, luuNhapAnhPublicAction, nhapVeMacDinhAction, xuatBanAnhPublicAction } from "./actions";
import { boNhapAnhViTriAction, dungLaiAnhViTriAction, khoiPhucAnhViTriAction, luuNhapAnhViTriAction, nhapTheoAnhChungViTriAction, xuatBanAnhViTriAction } from "./actions-vi-tri";
import { LOI_ANH_NGHI } from "@/lib/pub-anh/vi-tri-thuan";

const TEP = "pub-anh-tep-nhap";
const ID = "659c303937fe76b0d2be11b04c59889e"; // 576×768
const CS1 = "lien-he/co-so/anh/cs1"; // mã ae646020 726×682
const M1 = "a".repeat(32);
const M2 = "b".repeat(32);
const tep = (ma: string) => `/api/pub-anh/tep-nhap/${ma}`;
const datTep = (ma: string) => m.bang.set(k(TEP, ma), JSON.stringify({ mime: "image/webp", b64: Buffer.from("RIFF0000WEBPxxxx").toString("base64"), luc: "2026-12-05T00:00:00.000Z" }));
const coTep = (ma: string) => m.bang.has(k(TEP, ma));
const giaTriCoApi = () => [...m.bang].filter(([kk, v]) => !kk.startsWith(TEP) && !kk.includes("-nhap|") && v.includes("/api/"));

beforeEach(() => {
  m.bang = new Map();
  m.r2 = [];
  m.hongLs = false;
  m.chenTruocGiaoDich = null;
});

describe("[TNR] nháp riêng tư — ảnh theo MÃ", () => {
  it("[TNR-01] lưu nháp bằng tệp nháp ⇒ nháp trỏ URL nội bộ, không gọi R2", async () => {
    datTep(M1);
    expect(await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 })).toEqual({ ok: true });
    expect(JSON.parse(m.bang.get(k("pub-anh-nhap", ID))!)).toEqual({ url: tep(M1), w: 1200, h: 1600 });
    expect(m.r2).toEqual([]);
  });

  it("[TNR-02] tệp nháp không tồn tại ⇒ từ chối, không ghi", async () => {
    const kq = await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    expect(kq.ok).toBe(false);
    expect(m.bang.size).toBe(0);
  });

  it("[TNR-03] ghi đè nháp bằng tệp khác ⇒ tệp cũ bị xoá, tệp mới giữ", async () => {
    datTep(M1);
    datTep(M2);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    await luuNhapAnhPublicAction({ id: ID, url: tep(M2), w: 1200, h: 1600 });
    expect(coTep(M1)).toBe(false);
    expect(coTep(M2)).toBe(true);
  });

  it("[TNR-04] bỏ nháp ⇒ nháp + tệp nháp hết; về ảnh gốc ⇒ tệp nháp hết", async () => {
    datTep(M1);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    await boNhapAnhPublicAction({ id: ID });
    expect(m.bang.size).toBe(0);
    datTep(M2);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M2), w: 1200, h: 1600 });
    await nhapVeMacDinhAction({ id: ID });
    expect(coTep(M2)).toBe(false);
    expect(JSON.parse(m.bang.get(k("pub-anh-nhap", ID))!)).toEqual({ macDinh: true });
  });

  it("[TNR-05] xuất bản ⇒ một PutObject vào uploads/images, bản chạy là URL CDN, không còn URL nội bộ ngoài nháp", async () => {
    datTep(M1);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    expect(await xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(m.r2).toHaveLength(1);
    expect(m.r2[0].lenh).toBe("PutObjectCommand");
    expect(m.r2[0].Key).toMatch(/^uploads\/images\/\d{4}-\d{2}\/anh-public-659c3039-[0-9a-f]{8}\.webp$/);
    expect(JSON.parse(m.bang.get(k("pub-anh", ID))!)).toEqual({ url: `https://cdn.satarobo.vn/${m.r2[0].Key}`, w: 1200, h: 1600 });
    expect(m.bang.has(k("pub-anh-nhap", ID))).toBe(false);
    expect(coTep(M1)).toBe(false);
    expect(giaTriCoApi()).toEqual([]);
  });

  it("[TNR-06] giao dịch hỏng ⇒ gỡ đúng đối tượng vừa đẩy, bảng nguyên trạng", async () => {
    datTep(M1);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    const truoc = new Map(m.bang);
    m.hongLs = true;
    await expect(xuatBanAnhPublicAction({ id: ID })).rejects.toThrow();
    expect(m.r2.map((r) => r.lenh)).toEqual(["PutObjectCommand", "DeleteObjectCommand"]);
    expect(m.r2[1].Key).toBe(m.r2[0].Key);
    expect(m.bang).toEqual(truoc);
  });

  it("[TNR-07] nháp đổi giữa lúc đẩy và giao dịch ⇒ từ chối, gỡ đối tượng", async () => {
    datTep(M1);
    datTep(M2);
    await luuNhapAnhPublicAction({ id: ID, url: tep(M1), w: 1200, h: 1600 });
    m.chenTruocGiaoDich = () => {
      m.bang.set(k("pub-anh-nhap", ID), JSON.stringify({ url: tep(M2), w: 1200, h: 1600 }));
      m.chenTruocGiaoDich = null;
    };
    const kq = await xuatBanAnhPublicAction({ id: ID });
    expect(kq.ok).toBe(false);
    expect(m.r2.map((r) => r.lenh)).toEqual(["PutObjectCommand", "DeleteObjectCommand"]);
    expect(m.bang.has(k("pub-anh", ID))).toBe(false);
  });

  it("[TNR-09] nháp CDN cũ vẫn xuất bản, không gọi R2", async () => {
    const cdn = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-659c3039-aaaa.webp";
    await luuNhapAnhPublicAction({ id: ID, url: cdn, w: 1200, h: 1600 });
    expect(await xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(m.r2).toEqual([]);
    expect(JSON.parse(m.bang.get(k("pub-anh", ID))!).url).toBe(cdn);
  });
});

describe("[TNR-08] nháp riêng tư — ảnh THEO VỊ TRÍ", () => {
  it("lưu → xuất bản ⇒ đẩy một lần, bản chạy vị trí là CDN, tệp nháp hết", async () => {
    datTep(M1);
    expect(await luuNhapAnhViTriAction({ vt: CS1, url: tep(M1), w: 1452, h: 1364 })).toEqual({ ok: true });
    expect(await xuatBanAnhViTriAction({ vt: CS1 })).toEqual({ ok: true });
    expect(m.r2).toHaveLength(1);
    expect(m.r2[0].Key).toMatch(/^uploads\/images\/\d{4}-\d{2}\/anh-public-ae646020-[0-9a-f]{8}\.webp$/);
    expect(JSON.parse(m.bang.get(k("pub-anh-vt", CS1))!).url).toBe(`https://cdn.satarobo.vn/${m.r2[0].Key}`);
    expect(coTep(M1)).toBe(false);
    expect(giaTriCoApi()).toEqual([]);
  });

  it("bỏ nháp / theo ảnh chung / dùng lại ảnh có sẵn ⇒ tệp nháp cũ bị xoá", async () => {
    datTep(M1);
    await luuNhapAnhViTriAction({ vt: CS1, url: tep(M1), w: 1452, h: 1364 });
    await boNhapAnhViTriAction({ vt: CS1 });
    expect(m.bang.size).toBe(0);

    datTep(M1);
    await luuNhapAnhViTriAction({ vt: CS1, url: tep(M1), w: 1452, h: 1364 });
    await nhapTheoAnhChungViTriAction({ vt: CS1 });
    expect(coTep(M1)).toBe(false);

    const cdn = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-chung.webp";
    m.bang.set(k("pub-anh", "ae64602080af6eeebb18341c8404c4e4"), JSON.stringify({ url: cdn, w: 1452, h: 1364 }));
    datTep(M2);
    await luuNhapAnhViTriAction({ vt: CS1, url: tep(M2), w: 1452, h: 1364 });
    expect(await dungLaiAnhViTriAction({ vt: CS1, url: cdn })).toEqual({ ok: true });
    expect(coTep(M2)).toBe(false);
  });

  it("giao dịch hỏng ⇒ gỡ đối tượng vừa đẩy", async () => {
    datTep(M1);
    await luuNhapAnhViTriAction({ vt: CS1, url: tep(M1), w: 1452, h: 1364 });
    m.hongLs = true;
    await expect(xuatBanAnhViTriAction({ vt: CS1 })).rejects.toThrow();
    expect(m.r2.map((r) => r.lenh)).toEqual(["PutObjectCommand", "DeleteObjectCommand"]);
    expect(coTep(M1)).toBe(true);
  });
});

/**
 * [ANG] Bốn ảnh gốc chưa rõ nguồn (Owner 05/12 mục 4): KHÔNG đưa ảnh gốc trở lại trang (về ảnh gốc / theo ảnh chung / khôi phục bản gốc).
 * Dữ liệu + lịch sử giữ nguyên (không xoá gì).
 */
describe("[ANG] ảnh gốc chưa duyệt nguồn không được đưa lại lên trang", () => {
  const NGHI = "f71e84fb731737f008e409125c96e7d5"; // 1400×933
  const VT_NGHI = "tuyen-dung/dau/phong-lab"; // mã 13da897c (nghi)
  const CDN = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-f71e84fb-aaaa.webp";
  const CDN_VT = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-13da897c-aaaa.webp";

  it("[ANG-01] theo mã: «về ảnh gốc» bị từ chối, không ghi", async () => {
    expect(await nhapVeMacDinhAction({ id: NGHI })).toEqual({ ok: false, error: LOI_ANH_NGHI });
    expect(m.bang.size).toBe(0);
  });
  it("[ANG-02] theo mã: khôi phục về bản «ảnh gốc» bị từ chối, bảng nguyên trạng; khôi phục bản ảnh thay vẫn được", async () => {
    m.bang.set(k("pub-anh", NGHI), JSON.stringify({ url: CDN, w: 1400, h: 933 }));
    m.bang.set(k("pub-anh-ls", NGHI), JSON.stringify([{ macDinh: true, luc: "2026-12-04T00:00:00.000Z" }, { url: CDN.replace("aaaa", "bbbb"), w: 1400, h: 933, luc: "2026-12-03T00:00:00.000Z" }]));
    const truoc = new Map(m.bang);
    expect(await khoiPhucAnhPublicAction({ id: NGHI, chiSo: 0 })).toEqual({ ok: false, error: LOI_ANH_NGHI });
    expect(m.bang).toEqual(truoc);
    expect(await khoiPhucAnhPublicAction({ id: NGHI, chiSo: 1 })).toEqual({ ok: true });
  });
  it("[ANG-03] theo vị trí: «theo ảnh chung» bị từ chối khi ảnh chung còn là ảnh gốc nghi; được khi mã đã thay ảnh duyệt", async () => {
    expect(await nhapTheoAnhChungViTriAction({ vt: VT_NGHI })).toEqual({ ok: false, error: LOI_ANH_NGHI });
    m.bang.set(k("pub-anh", "13da897c33250d37f7f5ee9047ef2b1b"), JSON.stringify({ url: CDN_VT, w: 1400, h: 933 }));
    expect(await nhapTheoAnhChungViTriAction({ vt: VT_NGHI })).toEqual({ ok: true });
  });
  it("[ANG-04] theo vị trí: khôi phục về «theo ảnh chung» (ảnh gốc nghi) bị từ chối", async () => {
    m.bang.set(k("pub-anh-vt", VT_NGHI), JSON.stringify({ url: CDN_VT, w: 1400, h: 933 }));
    m.bang.set(k("pub-anh-vt-ls", VT_NGHI), JSON.stringify([{ macDinh: true, luc: "2026-12-04T00:00:00.000Z" }]));
    const truoc = new Map(m.bang);
    expect(await khoiPhucAnhViTriAction({ vt: VT_NGHI, chiSo: 0 })).toEqual({ ok: false, error: LOI_ANH_NGHI });
    expect(m.bang).toEqual(truoc);
  });
});
