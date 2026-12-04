// [HF4-D7] Luật thuần của script QA chỉ-TEST tạo liên kết /disc/xem#token — fail-closed.
import { describe, expect, it } from "vitest";
import { moHoSo, phanTichTokenHoSo } from "./email-ho-so";
import { CONG_TUNNEL_PROD, CONG_TUNNEL_TEST, congTunnelVps, laDbCucBo } from "@/lib/security/url-db-cuc-bo";
import { chotEnvQa, chotGocQa, keHoachLienKetQa, laSdtQa, lienKetHoSo, type BaiQa } from "./lien-ket-ho-so-qa";

const NOW = new Date("2026-12-02T05:00:00Z");
const bai = (p: Partial<BaiQa> = {}): BaiQa => ({
  id: "cmabc123",
  claimStatus: "PENDING_CLAIM",
  deletedAt: null,
  retainUntil: new Date("2027-01-01T00:00:00Z"),
  emailStatus: "NONE",
  emailVerifyTokenHash: null,
  ...p,
});

describe("[HF4-D7] laSdtQa — chỉ dãy 0900000300–0900000399", () => {
  it.each(["0900000300", "0900000399", "0900 000 350"])("nhận %s", (s) => expect(laSdtQa(s)).toBe(true));
  it.each(["0900000299", "0900000400", "0912345678", "+84900000300", "", null, 900000300])("từ chối %s", (s) => expect(laSdtQa(s)).toBe(false));
});

describe("[HF4-D7] chotGocQa — dấu TEST dương tính", () => {
  it("test ⇒ chỉ https://test.satarobo.vn", () => {
    expect(chotGocQa("test", "https://test.satarobo.vn")).toEqual({ ok: true, goc: "https://test.satarobo.vn" });
    expect(chotGocQa("test", "https://test.satarobo.vn/")).toEqual({ ok: true, goc: "https://test.satarobo.vn" });
    for (const g of ["https://satarobo.vn", "https://www.satarobo.vn", "https://hocvien.satarobo.vn", "http://test.satarobo.vn", "https://test.satarobo.vn:8443", "https://test.satarobo.vn.evil.com", "https://test.satarobo.vn/disc", "http://localhost:3000", "", undefined]) {
      expect(chotGocQa("test", g).ok, String(g)).toBe(false);
    }
  });
  it("local ⇒ chỉ localhost/127.0.0.1", () => {
    expect(chotGocQa("local", "http://localhost:3000")).toEqual({ ok: true, goc: "http://localhost:3000" });
    for (const g of ["https://satarobo.vn", "https://test.satarobo.vn", "http://10.0.0.5:3000"]) expect(chotGocQa("local", g).ok, g).toBe(false);
  });
});

describe("[HF4-D7] chotEnvQa — tín hiệu đo từ env", () => {
  const coSo = { congTunnel: congTunnelVps, laDbCucBo, databaseUrl: "postgresql://u:p@127.0.0.1:5432/satarobo_test", directUrl: undefined, gocUngDung: "https://test.satarobo.vn" };
  it("test: chỉ khi gốc ứng dụng của môi trường là test.satarobo.vn và không cổng tunnel PROD", () => {
    expect(chotEnvQa("test", coSo).ok).toBe(true);
    expect(chotEnvQa("test", { ...coSo, gocUngDung: "https://satarobo.vn" }).ok).toBe(false);
    expect(chotEnvQa("test", { ...coSo, gocUngDung: "http://localhost:3000", databaseUrl: `postgresql://u:p@127.0.0.1:${CONG_TUNNEL_TEST}/satarobo_test` }).ok).toBe(false);
    expect(chotEnvQa("test", { ...coSo, gocUngDung: null }).ok).toBe(false);
    expect(chotEnvQa("test", { ...coSo, databaseUrl: `postgresql://u:p@127.0.0.1:${CONG_TUNNEL_PROD}/satarobo_test` }).ok).toBe(false);
    expect(chotEnvQa("test", { ...coSo, directUrl: `postgresql://u:p@127.0.0.1:${CONG_TUNNEL_PROD}/satarobo` }).ok).toBe(false);
    expect(chotEnvQa("test", { ...coSo, databaseUrl: undefined }).ok).toBe(false);
  });
  it("local: chỉ Postgres trên máy, không tunnel", () => {
    expect(chotEnvQa("local", { ...coSo, gocUngDung: null, databaseUrl: "postgresql://u:p@localhost:5432/satarobo_lamviec" }).ok).toBe(true);
    expect(chotEnvQa("local", { ...coSo, databaseUrl: `postgresql://u:p@127.0.0.1:${CONG_TUNNEL_TEST}/satarobo_test` }).ok).toBe(false);
    expect(chotEnvQa("local", { ...coSo, databaseUrl: "postgresql://u:p@10.0.0.5:5432/satarobo" }).ok).toBe(false);
  });
});

describe("[HF4-D7] keHoachLienKetQa", () => {
  it("bài vắng / đã xoá / đã nhận / hết hạn giữ ⇒ từ chối", () => {
    expect(keHoachLienKetQa(null, NOW).ok).toBe(false);
    expect(keHoachLienKetQa(bai({ deletedAt: NOW }), NOW).ok).toBe(false);
    expect(keHoachLienKetQa(bai({ claimStatus: "CLAIMED" }), NOW).ok).toBe(false);
    expect(keHoachLienKetQa(bai({ retainUntil: NOW }), NOW).ok).toBe(false);
  });
  it("KHÔNG đặt SENT giả: NONE/FAILED ⇒ QUEUED; SENT/QUEUED giữ nguyên", () => {
    const a = keHoachLienKetQa(bai({ emailStatus: "NONE" }), NOW);
    expect(a.ok && a.emailStatusMoi).toBe("QUEUED");
    expect(a.ok && a.doiTrangThai).toBe(true);
    const b = keHoachLienKetQa(bai({ emailStatus: "SENT" }), NOW);
    expect(b.ok && b.emailStatusMoi).toBe("SENT");
    expect(b.ok && b.doiTrangThai).toBe(false);
  });
  it("token cấp bằng đúng hàm của luồng email ⇒ moHoSo mở được; hạn ≤ 14 ngày và ≤ retainUntil", async () => {
    const k = keHoachLienKetQa(bai(), NOW);
    if (!k.ok) throw new Error("phai ok");
    expect(phanTichTokenHoSo(k.token)?.hash).toBe(k.hash);
    expect(k.hetHan.getTime()).toBe(NOW.getTime() + 14 * 86_400_000);
    const sauGhi = { ...bai(), emailStatus: k.emailStatusMoi, emailVerifyTokenHash: k.hash, emailVerifyExpiresAt: k.hetHan, emailVerifiedAt: null, duLieu: 1 };
    const r = await moHoSo({ token: k.token, now: NOW, store: { layBaiDeMo: async () => sauGhi as never, ghiDaXacMinh: async () => {} } });
    expect(r.ok).toBe(true);
    expect(lienKetHoSo("https://test.satarobo.vn", k.token)).toBe(`https://test.satarobo.vn/disc/xem#${k.token}`);
  });
});
