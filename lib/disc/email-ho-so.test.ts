// @vitest-environment node
/**
 * [DISC-HS-*] Lõi gửi/mở HỒ SƠ DISC qua liên kết bảo mật. Kho giả có ngữ nghĩa CAS thật (mọi điều kiện kiểm trong chính phép ghi); cổng gửi giả.
 * Dữ liệu GIẢ. Không DB, không mạng.
 */
import { describe, expect, it, vi } from "vitest";
import { bamToken, taoTokenXacMinh } from "./email";
import {
  COOLDOWN_GUI_LAI_GIAY,
  khoaLuotSchema,
  xacDinhLuot,
  HAN_GIU_LUOT_PHUT,
  HAN_LIEN_KET_HO_SO_NGAY,
  bamTokenHoSo,
  guiHoSo,
  hanLienKet,
  moHoSo,
  phanTichTokenHoSo,
  taoTokenHoSo,
  type BaiGuiHoSo,
  type CongGuiThu,
  type GioiHanHoSo,
  type HoSoStore,
  type MauThuHoSo,
  type MoHoSoStore,
  type TrangThaiTruoc,
} from "./email-ho-so";
import { mauThuHoSo } from "./email-ho-so-mau";

vi.mock("server-only", () => ({}));

const NOW = new Date("2026-12-02T03:00:00Z");
const sau = (ms: number) => new Date(NOW.getTime() + ms);
const GOC = "https://test.satarobo.vn";
const TEN_TRE = "Nguyễn Minh An";
const TEN_BO_ME = "Trần Thị Mai";

type Dong = BaiGuiHoSo & { duLieuTre: { ten: string; diem: number } };
function khoGia(khoiDau: Partial<Dong> = {}) {
  const dong: Dong = {
    id: "sub1",
    emailTo: null,
    emailStatus: "NONE",
    emailVerifiedAt: null,
    emailVerifyTokenHash: null,
    emailVerifyExpiresAt: null,
    claimStatus: "PENDING_CLAIM",
    deletedAt: null,
    retainUntil: sau(60 * 86_400_000),
    capNhatLuc: sau(-3_600_000),
    duLieuTre: { ten: TEN_TRE, diem: 87 },
    ...khoiDau,
  };
  let dongHo = NOW;
  const chamUpdated = () => (dong.capNhatLuc = dongHo);
  const store: HoSoStore = {
    layBai: async () => ({ ...dong }),
    // Ngữ nghĩa CAS: kiểm và ghi KHÔNG có điểm await xen giữa ⇒ nguyên tử như `updateMany`.
    gianhLuot: async (p) => {
      dongHo = p.now;
      if (dong.deletedAt || dong.claimStatus !== "PENDING_CLAIM" || dong.retainUntil.getTime() <= p.now.getTime()) return false;
      // SNAPSHOT: trạng thái + `updatedAt` phải còn nguyên kể từ lúc lượt này ĐỌC; lượt giữ (QUEUED) chỉ giành lại khi quá hạn.
      if (dong.emailStatus !== p.truoc.emailStatus || dong.capNhatLuc.getTime() !== p.truoc.capNhatLuc.getTime()) return false;
      if (p.truoc.emailStatus === "QUEUED" && !(dong.capNhatLuc.getTime() < p.capNhatTruoc.getTime())) return false;
      dong.emailTo = p.email;
      dong.emailStatus = "QUEUED";
      dong.emailVerifyTokenHash = p.tokenHash;
      dong.emailVerifyExpiresAt = p.hetHan;
      if (p.xoaXacMinh) dong.emailVerifiedAt = null;
      chamUpdated();
      return true;
    },
    danhDauDaGui: async (_id, h) => {
      if (dong.emailStatus !== "QUEUED" || dong.emailVerifyTokenHash !== h) return false;
      dong.emailStatus = "SENT";
      chamUpdated();
      return true;
    },
    danhDauLoi: async (_id, h) => {
      if (dong.emailStatus !== "QUEUED" || dong.emailVerifyTokenHash !== h) return false;
      dong.emailStatus = "FAILED";
      dong.emailVerifyTokenHash = null;
      dong.emailVerifyExpiresAt = null;
      chamUpdated();
      return true;
    },
    hoanTac: async (_id, h, t: TrangThaiTruoc) => {
      if (dong.emailStatus !== "QUEUED" || dong.emailVerifyTokenHash !== h) return false;
      Object.assign(dong, t);
      chamUpdated();
      return true;
    },
  };
  return { dong, store, datDongHo: (d: Date) => (dongHo = d) };
}

const gioiHanMo: GioiHanHoSo = { theoDiaChi: async () => true, theoBai: async () => true };
const guiOk = () => vi.fn<CongGuiThu>(async () => ({ ok: true }));

function chay(k: ReturnType<typeof khoGia>, o: { store?: HoSoStore; email?: unknown; choPhep?: (e: string) => { ok: boolean }; guiThu?: CongGuiThu; gioiHan?: GioiHanHoSo; goc?: string | null; now?: Date } = {}) {
  return guiHoSo({
    submissionId: "sub1",
    email: "email" in o ? o.email : "phu.huynh@example.com",
    goc: o.goc === undefined ? GOC : o.goc,
    now: o.now ?? NOW,
    store: o.store ?? k.store,
    gioiHan: o.gioiHan ?? gioiHanMo,
    guiThu: o.guiThu ?? guiOk(),
    choPhep: o.choPhep ?? (() => ({ ok: true })),
    dungMau: (m) => mauThuHoSo({ ...m, goc: GOC }),
  });
}

describe("[DISC-HS-01] gửi thành công: nói thật + token băm + hạn", () => {
  it("DA_GUI chỉ sau khi nhà cung cấp OK; trạng thái SENT; MỘT thư tới đúng địa chỉ (chữ thường)", async () => {
    const k = khoGia();
    const gui = guiOk();
    const r = await chay(k, { email: "  Phu.Huynh@Example.COM ", guiThu: gui });
    expect(r).toEqual({ ok: true, trangThai: "DA_GUI", trungLan: false });
    expect(gui).toHaveBeenCalledTimes(1);
    expect(gui.mock.calls[0]![0].to).toBe("phu.huynh@example.com");
    expect(k.dong.emailStatus).toBe("SENT");
    expect(k.dong.emailTo).toBe("phu.huynh@example.com");
  });
  it("liên kết `/disc/xem#v2.<id>.<ngẫu nhiên>` (token ở FRAGMENT): DB chỉ giữ HASH, không giữ token; hash mở được đúng bài", async () => {
    const k = khoGia();
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const mau = gui.mock.calls[0]![0].mau;
    const link = /https:\/\/test\.satarobo\.vn\/disc\/xem#(v2\.[A-Za-z0-9_.-]+)/.exec(mau.text)!;
    const token = link[1]!;
    expect(token.startsWith("v2.sub1.")).toBe(true);
    expect(k.dong.emailVerifyTokenHash).toBe(bamTokenHoSo(token));
    expect(JSON.stringify(k.dong)).not.toContain(token);
    expect(phanTichTokenHoSo(token)).toMatchObject({ submissionId: "sub1", hash: k.dong.emailVerifyTokenHash });
  });
  it("hạn liên kết = 14 ngày, nhưng KHÔNG vượt retainUntil của bài", async () => {
    const k1 = khoGia();
    await chay(k1);
    expect(k1.dong.emailVerifyExpiresAt!.getTime()).toBe(NOW.getTime() + HAN_LIEN_KET_HO_SO_NGAY * 86_400_000);
    const k2 = khoGia({ retainUntil: sau(3 * 86_400_000) });
    await chay(k2);
    expect(k2.dong.emailVerifyExpiresAt!.getTime()).toBe(sau(3 * 86_400_000).getTime());
    expect(hanLienKet(NOW, sau(1000)).getTime()).toBe(sau(1000).getTime());
  });
  it("bản LƯU log đã che liên kết; bản gửi thật vẫn có liên kết (EmailLog không chứa token)", async () => {
    const k = khoGia();
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const { mau, mauLog } = gui.mock.calls[0]![0];
    const token = /\/disc\/xem#(v2\.[A-Za-z0-9_.-]+)/.exec(mau.html)![1]!;
    expect(mau.html).toContain(token);
    expect(mau.text).toContain(token);
    for (const s of [mauLog.html, mauLog.text]) {
      expect(s).not.toContain(token);
      expect(s).not.toContain("/disc/xem#");
    }
  });
});

describe("[DISC-HS-02] thân thư KHÔNG chứa dữ liệu của trẻ", () => {
  it("không tên trẻ/phụ huynh, không điểm, không năm sinh/lớp — cả HTML lẫn text, cả đầu thư", async () => {
    const k = khoGia({ duLieuTre: { ten: TEN_TRE, diem: 87 } });
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const { mau } = gui.mock.calls[0]![0];
    // Token liên kết là chuỗi NGẪU NHIÊN base64url: có thể chứa «87»/«2016» tình cờ ⇒ che token trước khi quét (ci-guong đỏ ngẫu nhiên 03/12, ~2%/lượt).
    const tatCa = `${mau.tieuDe}\n${mau.preheader}\n${mau.html}\n${mau.text}`.replace(/disc\/xem#[^"'\s<]+/g, "disc/xem#TOKEN");
    for (const cam of [TEN_TRE, TEN_BO_ME, "Minh An", "87", "2016", "Lớp ", "Năm sinh", "Điểm"]) expect(tatCa).not.toContain(cam);
    expect(tatCa).toContain("Góc gia đình Sata Robo"); // lời mời cuối thư
    // HF5 §3: CTA quà vào Cổng PH (gốc TEST ⇒ /login?callbackUrl=/portal/qua-tang), không về /goc-gia-dinh.
    expect(mau.html).toContain('href="https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang"');
    expect(mau.html).not.toMatch(/<script/i);
  });
  it("mẫu E01 của W3 chỉ nhận liên kết + hạn + gốc URL: không có đường nào đưa dữ liệu của bài vào thư; hạn in bằng chữ rõ", () => {
    const m: MauThuHoSo = mauThuHoSo({ link: "https://x.test/disc/xem#v2.a.bbbbbbbbbbbbbbbbbbbb", hetHan: new Date("2026-12-16T16:59:00Z"), goc: "https://x.test" });
    expect(m.text).toContain("https://x.test/disc/xem#v2.a.bbbbbbbbbbbbbbbbbbbb");
    expect(m.text).toContain("23:59 ngày 16/12/2026");
    expect(m.text).toContain("Khám phá bộ quà tặng: https://x.test/goc-gia-dinh");
  });
  it("gốc không phải https (máy dev) ⇒ THIEU_GOC, KHÔNG đụng trạng thái bài, KHÔNG gửi, KHÔNG tiêu hạn mức", async () => {
    const k = khoGia();
    const gui = guiOk();
    const dem = vi.fn(async () => true);
    const r = await chay(k, { goc: "http://localhost:3000", guiThu: gui, gioiHan: { theoBai: dem, theoDiaChi: dem } });
    expect(r).toMatchObject({ ok: false, loi: "THIEU_GOC" });
    expect(gui).not.toHaveBeenCalled();
    expect(dem).not.toHaveBeenCalled();
    expect(k.dong).toMatchObject({ emailStatus: "NONE", emailTo: null, emailVerifyTokenHash: null });
  });
});

describe("[DISC-HS-03] gửi lỗi: kết quả bài không mất, gửi lại/sửa email được", () => {
  it("nhà cung cấp lỗi ⇒ CHUA_GUI_DUOC + coTheGuiLai; KHÔNG DA_GUI; trạng thái FAILED; token bị gỡ", async () => {
    const k = khoGia();
    const r = await chay(k, { guiThu: async () => ({ ok: false, lyDo: "NHA_CUNG_CAP" }) });
    expect(r).toMatchObject({ ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true });
    expect(k.dong.emailStatus).toBe("FAILED");
    expect(k.dong.emailVerifyTokenHash).toBeNull();
    expect(k.dong.duLieuTre).toEqual({ ten: TEN_TRE, diem: 87 }); // kết quả nguyên vẹn
    expect(k.dong.deletedAt).toBeNull();
  });
  it("thiếu khoá nhà cung cấp (TEST) ⇒ lỗi, KHÔNG BAO GIỜ DA_GUI", async () => {
    const k = khoGia();
    const r = await chay(k, { guiThu: async () => ({ ok: false, lyDo: "CHUA_CAU_HINH" }) });
    expect(r.ok).toBe(false);
    expect(r).toMatchObject({ loi: "CHUA_GUI_DUOC", lyDo: "CHUA_CAU_HINH" });
    expect(k.dong.emailStatus).not.toBe("SENT");
  });
  it("cổng gửi NÉM ⇒ vẫn là lỗi có thể gửi lại (không nuốt thành công giả)", async () => {
    const k = khoGia();
    const r = await chay(k, {
      guiThu: async () => {
        throw new Error("mạng đứt");
      },
    });
    expect(r).toMatchObject({ ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true });
    expect(k.dong.emailStatus).toBe("FAILED");
  });
  it("sau lỗi: gửi lại (cùng địa chỉ hoặc SỬA địa chỉ) thành công, không cần làm lại bài", async () => {
    const k = khoGia();
    await chay(k, { email: "sai@example.com", guiThu: async () => ({ ok: false, lyDo: "NHA_CUNG_CAP" }) });
    const gui = guiOk();
    const r = await chay(k, { email: "dung@example.com", guiThu: gui, now: sau(5_000) });
    expect(r).toMatchObject({ ok: true, trangThai: "DA_GUI", trungLan: false });
    expect(gui).toHaveBeenCalledTimes(1);
    expect(k.dong.emailTo).toBe("dung@example.com");
    expect(k.dong.emailStatus).toBe("SENT");
  });
  it("gửi LẠI lỗi khi bản gửi trước còn hiệu lực ⇒ khôi phục SENT + liên kết cũ vẫn mở được", async () => {
    const k = khoGia();
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const hashCu = k.dong.emailVerifyTokenHash;
    const r = await chay(k, { email: "khac@example.com", guiThu: async () => ({ ok: false, lyDo: "NHA_CUNG_CAP" }), now: sau((COOLDOWN_GUI_LAI_GIAY + 5) * 1000) });
    expect(r).toMatchObject({ ok: false, loi: "CHUA_GUI_DUOC" });
    expect(k.dong.emailStatus).toBe("SENT");
    expect(k.dong.emailTo).toBe("phu.huynh@example.com");
    expect(k.dong.emailVerifyTokenHash).toBe(hashCu);
  });
});

describe("[DISC-HS-04] bấm đúp / đua: không gửi hai thư", () => {
  it("hai lượt ĐỒNG THỜI ⇒ đúng MỘT thư; lượt kia DANG_GUI (không phải DA_GUI)", async () => {
    const k = khoGia();
    let thaGui!: () => void;
    const chan = new Promise<void>((r) => (thaGui = r));
    const gui = vi.fn<CongGuiThu>(async () => {
      await chan;
      return { ok: true };
    });
    const a = chay(k, { guiThu: gui });
    const b = chay(k, { guiThu: gui });
    await new Promise((r) => setTimeout(r, 5));
    thaGui();
    const kq = await Promise.all([a, b]);
    expect(gui).toHaveBeenCalledTimes(1);
    expect(kq.filter((x) => x.ok)).toHaveLength(1);
    expect(kq.find((x) => !x.ok)).toMatchObject({ ok: false, loi: "DANG_GUI" });
    expect(k.dong.emailStatus).toBe("SENT");
  });
  it("bấm liên tiếp NGAY sau khi xong (cùng địa chỉ, < cooldown) ⇒ DA_GUI idempotent, không thêm thư", async () => {
    const k = khoGia();
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const r2 = await chay(k, { guiThu: gui, now: sau(10_000) });
    expect(r2).toEqual({ ok: true, trangThai: "DA_GUI", trungLan: true });
    expect(gui).toHaveBeenCalledTimes(1);
  });
  it("sau cooldown, gửi lại được và token ĐỔI (liên kết cũ chết)", async () => {
    const k = khoGia();
    const gui = guiOk();
    await chay(k, { guiThu: gui });
    const h1 = k.dong.emailVerifyTokenHash;
    await chay(k, { guiThu: gui, now: sau((COOLDOWN_GUI_LAI_GIAY + 1) * 1000) });
    expect(gui).toHaveBeenCalledTimes(2);
    expect(k.dong.emailVerifyTokenHash).not.toBe(h1);
  });
  it("lượt ĐANG GIỮ chưa quá hạn ⇒ DANG_GUI; quá HAN_GIU_LUOT_PHUT (tiến trình chết) ⇒ giành lại được", async () => {
    const k = khoGia({ emailStatus: "QUEUED", emailTo: "x@example.com", emailVerifyTokenHash: "h", emailVerifyExpiresAt: sau(1e9), capNhatLuc: sau(-30_000) });
    expect(await chay(k)).toMatchObject({ ok: false, loi: "DANG_GUI" });
    const kKet = khoGia({ emailStatus: "QUEUED", emailTo: "x@example.com", emailVerifyTokenHash: "h", emailVerifyExpiresAt: sau(1e9), capNhatLuc: sau(-(HAN_GIU_LUOT_PHUT * 60_000 + 1000)) });
    const gui = guiOk();
    expect(await chay(kKet, { guiThu: gui })).toMatchObject({ ok: true });
    expect(gui).toHaveBeenCalledTimes(1);
  });
});

describe("[DISC-HS-05] trần chống lạm dụng (theo địa chỉ · theo bài) + đầu vào", () => {
  it("vượt trần địa chỉ ⇒ QUA_HAN_MUC, KHÔNG gửi, trạng thái được hoàn tác", async () => {
    const k = khoGia({ emailStatus: "FAILED", emailTo: "cu@example.com" });
    const gui = guiOk();
    const r = await chay(k, { guiThu: gui, gioiHan: { theoBai: async () => true, theoDiaChi: async () => false } });
    expect(r).toMatchObject({ ok: false, loi: "QUA_HAN_MUC", coTheGuiLai: false });
    expect(gui).not.toHaveBeenCalled();
    expect(k.dong).toMatchObject({ emailStatus: "FAILED", emailTo: "cu@example.com", emailVerifyTokenHash: null });
  });
  it("vượt trần theo bài ⇒ QUA_HAN_MUC; hạ tầng đếm NÉM ⇒ fail-closed (không gửi)", async () => {
    const gui = guiOk();
    expect(await chay(khoGia(), { guiThu: gui, gioiHan: { theoBai: async () => false, theoDiaChi: async () => true } })).toMatchObject({ loi: "QUA_HAN_MUC" });
    expect(
      await chay(khoGia(), {
        guiThu: gui,
        gioiHan: {
          theoBai: async () => {
            throw new Error("redis chết");
          },
          theoDiaChi: async () => true,
        },
      }),
    ).toMatchObject({ loi: "QUA_HAN_MUC" });
    expect(gui).not.toHaveBeenCalled();
  });
  it("khoá trần theo địa chỉ là BĂM của địa chỉ chuẩn hoá — không email thô trong bộ đếm; A@x và a@X là MỘT địa chỉ", async () => {
    const khoa: string[] = [];
    const gh: GioiHanHoSo = { theoBai: async () => true, theoDiaChi: async (kh) => (khoa.push(kh), true) };
    await chay(khoGia(), { email: "A@Example.com", gioiHan: gh });
    await chay(khoGia(), { email: " a@example.COM ", gioiHan: gh });
    expect(khoa[0]).toBe(khoa[1]);
    expect(khoa[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(khoa[0]).not.toContain("example");
  });
  it.each([["không-phải-email"], [""], [null], [123], ["a@b"], ["a@example.com\r\nBcc: x@y.z"], ["a".repeat(300) + "@example.com"]])("email hỏng %j ⇒ EMAIL_KHONG_HOP_LE, không gửi", async (email) => {
    const gui = guiOk();
    const k = khoGia();
    expect(await chay(k, { email, guiThu: gui })).toMatchObject({ ok: false, loi: "EMAIL_KHONG_HOP_LE", coTheGuiLai: true });
    expect(gui).not.toHaveBeenCalled();
    expect(k.dong.emailStatus).toBe("NONE");
  });
  it("thiếu gốc URL ứng dụng ⇒ THIEU_GOC, không đoán tên miền, không gửi", async () => {
    const gui = guiOk();
    expect(await chay(khoGia(), { goc: null, guiThu: gui })).toMatchObject({ ok: false, loi: "THIEU_GOC" });
    expect(gui).not.toHaveBeenCalled();
  });
  it.each([
    ["đã xoá", { deletedAt: NOW }],
    ["đã nhận vào tài khoản", { claimStatus: "CLAIMED" as const }],
    ["đã thu hồi", { claimStatus: "REVOKED" as const }],
    ["hết hạn lưu", { retainUntil: sau(-1) }],
  ])("bài %s ⇒ KHONG_TIM_THAY_BAI, không gửi", async (_t, ghi) => {
    const gui = guiOk();
    expect(await chay(khoGia(ghi), { guiThu: gui })).toMatchObject({ ok: false, loi: "KHONG_TIM_THAY_BAI", coTheGuiLai: false });
    expect(gui).not.toHaveBeenCalled();
  });
});

// ── mở hồ sơ ─────────────────────────────────────────────────────────────────

function khoMo(ghi: Partial<{ emailStatus: BaiGuiHoSo["emailStatus"]; claimStatus: BaiGuiHoSo["claimStatus"]; deletedAt: Date | null; het: Date | null; retainUntil: Date; verifiedAt: Date | null; hash: string | null }> = {}) {
  const t = taoTokenHoSo("sub1", () => "A".repeat(32));
  const ghiXacMinh = vi.fn(async (_id: string, _now: Date) => undefined);
  const store: MoHoSoStore<{ ten: string }> = {
    layBaiDeMo: async (id) =>
      id !== "sub1"
        ? null
        : {
            id,
            emailStatus: ghi.emailStatus ?? "SENT",
            emailVerifiedAt: ghi.verifiedAt ?? null,
            emailVerifyTokenHash: ghi.hash === undefined ? t.hash : ghi.hash,
            emailVerifyExpiresAt: ghi.het === undefined ? sau(86_400_000) : ghi.het,
            claimStatus: ghi.claimStatus ?? "PENDING_CLAIM",
            deletedAt: ghi.deletedAt ?? null,
            retainUntil: ghi.retainUntil ?? sau(30 * 86_400_000),
            duLieu: { ten: TEN_TRE },
          },
    ghiDaXacMinh: ghiXacMinh,
  };
  return { t, store, ghiXacMinh };
}

describe("[DISC-HS-06] mở hồ sơ bằng liên kết", () => {
  it("token đúng ⇒ mở đúng hồ sơ + ghi emailVerifiedAt; KHÔNG đòi OTP/mã nhận/năm sinh", async () => {
    const m = khoMo();
    const r = await moHoSo({ token: m.t.token, now: NOW, store: m.store });
    expect(r).toEqual({ ok: true, submissionId: "sub1", duLieu: { ten: TEN_TRE } });
    expect(m.ghiXacMinh).toHaveBeenCalledWith("sub1", NOW);
  });
  it("mở LẠI nhiều lần (trình quét thư mở trước bằng GET) vẫn mở được; chỉ ghi xác minh khi còn null", async () => {
    const m = khoMo();
    expect((await moHoSo({ token: m.t.token, now: NOW, store: m.store })).ok).toBe(true);
    expect((await moHoSo({ token: m.t.token, now: sau(1000), store: m.store })).ok).toBe(true);
    const daXm = khoMo({ verifiedAt: NOW });
    await moHoSo({ token: daXm.t.token, now: NOW, store: daXm.store });
    expect(daXm.ghiXacMinh).not.toHaveBeenCalled();
  });
  it("ghi xác minh LỖI không chặn việc xem hồ sơ", async () => {
    const m = khoMo();
    m.ghiXacMinh.mockRejectedValueOnce(new Error("db"));
    expect((await moHoSo({ token: m.t.token, now: NOW, store: m.store })).ok).toBe(true);
  });
  const TU_CHOI = { ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" };
  it("hết hạn (theo CỘT) ⇒ từ chối; hết hạn lưu bài ⇒ từ chối; thiếu cột hạn ⇒ fail-closed", async () => {
    const h = khoMo({ het: sau(-1) });
    expect(await moHoSo({ token: h.t.token, now: NOW, store: h.store })).toEqual(TU_CHOI);
    const m = khoMo({ retainUntil: sau(-1) });
    expect(await moHoSo({ token: m.t.token, now: NOW, store: m.store })).toEqual(TU_CHOI);
    const k = khoMo({ het: null });
    expect(await moHoSo({ token: k.t.token, now: NOW, store: k.store })).toEqual(TU_CHOI);
  });
  it("token SAI (đổi một ký tự) / token của bài KHÁC / hash cột null ⇒ cùng một lỗi", async () => {
    const m = khoMo();
    expect(await moHoSo({ token: m.t.token.slice(0, -1) + "B", now: NOW, store: m.store })).toEqual(TU_CHOI);
    expect(await moHoSo({ token: taoTokenHoSo("sub2", () => "A".repeat(32)).token, now: NOW, store: m.store })).toEqual(TU_CHOI);
    const k = khoMo({ hash: null });
    expect(await moHoSo({ token: k.t.token, now: NOW, store: k.store })).toEqual(TU_CHOI);
    expect(m.ghiXacMinh).not.toHaveBeenCalled();
  });
  it("token hỏng hình dạng ⇒ từ chối trước khi chạm kho", async () => {
    const layBaiDeMo = vi.fn();
    const store = { layBaiDeMo, ghiDaXacMinh: vi.fn() } as unknown as MoHoSoStore<unknown>;
    for (const tk of [undefined, null, 42, "", "v2", "v2.a.b", "v3.sub1." + "A".repeat(32), "v2.sub1." + "A".repeat(300), "v2.su/b1." + "A".repeat(32), "v2.sub1.." + "A".repeat(32)]) {
      expect(await moHoSo({ token: tk, now: NOW, store })).toEqual(TU_CHOI);
    }
    expect(layBaiDeMo).not.toHaveBeenCalled();
  });
  it("token xác minh CŨ `v1.` (luồng xác minh email) KHÔNG mở được hồ sơ", async () => {
    const m = khoMo();
    const cu = taoTokenXacMinh("sub1", NOW);
    expect(await moHoSo({ token: cu.token, now: NOW, store: m.store })).toEqual(TU_CHOI);
    // Dù ai đó đặt hash của token v1 vào cột, miền băm khác nhau ⇒ vẫn không khớp.
    const k = khoMo({ hash: bamToken(cu.token) });
    expect(await moHoSo({ token: cu.token, now: NOW, store: k.store })).toEqual(TU_CHOI);
    expect(bamToken(m.t.token)).not.toBe(bamTokenHoSo(m.t.token));
  });
  it.each([
    ["FAILED (thư chưa từng đi)", { emailStatus: "FAILED" as const }],
    ["NONE", { emailStatus: "NONE" as const }],
    ["VERIFICATION_REQUIRED (luồng cũ)", { emailStatus: "VERIFICATION_REQUIRED" as const }],
    ["bài đã xoá", { deletedAt: NOW }],
    ["bài đã nhận vào tài khoản", { claimStatus: "CLAIMED" as const }],
    ["bài đã thu hồi", { claimStatus: "REVOKED" as const }],
  ])("%s ⇒ từ chối, không ghi xác minh", async (_t, ghi) => {
    const m = khoMo(ghi);
    expect(await moHoSo({ token: m.t.token, now: NOW, store: m.store })).toEqual(TU_CHOI);
    expect(m.ghiXacMinh).not.toHaveBeenCalled();
  });
  it("`QUEUED` (thư có thể đã tới nơi, ghi SENT chưa xong) vẫn mở được", async () => {
    const m = khoMo({ emailStatus: "QUEUED" });
    expect((await moHoSo({ token: m.t.token, now: NOW, store: m.store })).ok).toBe(true);
  });
});

describe("[DISC-HS-07] mở liên kết KHÔNG chạm CRM (Owner 02/12: email chỉ ở DiscSubmission.emailTo; vào CRM chính chỉ qua đường xác minh sẵn có của bài CLAIMED)", () => {
  it("cổng MoHoSoStore chỉ có đọc bài + ghi emailVerifiedAt — không có đường nào tới Lead/Student", async () => {
    const m = khoMo();
    expect(Object.keys(m.store).sort()).toEqual(["ghiDaXacMinh", "layBaiDeMo"]);
    expect((await moHoSo({ token: m.t.token, now: NOW, store: m.store })).ok).toBe(true);
  });
  it("mã nguồn đường mở hồ sơ không nhắc Lead/Student/CRM", async () => {
    const { readFileSync } = await import("node:fs");
    for (const f of ["lib/disc/email-ho-so.ts", "lib/disc/email-ho-so-prisma.ts"]) {
      const t = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/).map((d) => d.replace(/(^|[^:"'`])\/\/.*$/, "$1")).join("\n");
      expect(t, f).not.toMatch(/\bdb\.lead\b|tx\.lead|\.student\b|dongBoTuLead|crm-email|gatEmail|familyJourney/);
    }
  });
});

describe("[DISC-HS-08] chưa được phép gửi thư thật (chưa cấu hình / ngoài allowlist) ⇒ nói thật, không chạm gì", () => {
  it("choPhep không ⇒ CHUA_BAT_GUI + coTheGuiLai:false; KHÔNG đọc bài, KHÔNG giành lượt, KHÔNG tiêu hạn mức, KHÔNG gửi, trạng thái bài nguyên vẹn", async () => {
    const k = khoGia();
    const layBai = vi.spyOn(k.store, "layBai");
    const gianh = vi.spyOn(k.store, "gianhLuot");
    const gui = guiOk();
    const dem = vi.fn(async () => true);
    const r = await chay(k, { choPhep: () => ({ ok: false }), guiThu: gui, gioiHan: { theoBai: dem, theoDiaChi: dem } });
    expect(r).toEqual({ ok: false, loi: "CHUA_BAT_GUI", coTheGuiLai: false });
    expect(layBai).not.toHaveBeenCalled();
    expect(gianh).not.toHaveBeenCalled();
    expect(dem).not.toHaveBeenCalled();
    expect(gui).not.toHaveBeenCalled();
    expect(k.dong).toMatchObject({ emailStatus: "NONE", emailTo: null, emailVerifyTokenHash: null });
  });
  it("cổng được hỏi với email ĐÃ chuẩn hoá (chữ thường)", async () => {
    const choPhep = vi.fn(() => ({ ok: true }));
    await chay(khoGia(), { email: "  Phu.Huynh@EXAMPLE.com ", choPhep });
    expect(choPhep).toHaveBeenCalledWith("phu.huynh@example.com");
  });
  it("email hỏng được báo TRƯỚC (người dùng sửa được) — cổng không bị hỏi", async () => {
    const choPhep = vi.fn(() => ({ ok: false }));
    expect(await chay(khoGia(), { email: "khong-phai-email", choPhep })).toMatchObject({ loi: "EMAIL_KHONG_HOP_LE" });
    expect(choPhep).not.toHaveBeenCalled();
  });
  it("cổng ok ⇒ gửi bình thường (đối chứng)", async () => {
    expect(await chay(khoGia(), { choPhep: () => ({ ok: true }) })).toMatchObject({ ok: true, trangThai: "DA_GUI" });
  });
});

describe("[DISC-HS-09] CAS khoá SNAPSHOT: lượt đọc cũ không thắng sau khi lượt khác đã ghi xong (W7 #2)", () => {
  it("hai yêu cầu cùng ĐỌC trước khi bên nào ghi; lượt thứ hai giành lượt SAU KHI lượt đầu đã SENT ⇒ chỉ MỘT thư, lượt kia thua (DANG_GUI)", async () => {
    const k = khoGia();
    let n = 0;
    let moCong!: () => void;
    const cong = new Promise<void>((r) => (moCong = r));
    const store: HoSoStore = {
      ...k.store,
      gianhLuot: async (p) => {
        n++;
        if (n === 2) await cong; // lượt hai CHỜ tới khi lượt một xong hẳn (đã SENT) rồi mới giành lượt — đúng kịch bản «đọc cũ, ghi muộn»
        return k.store.gianhLuot(p);
      },
    };
    const gui = guiOk();
    const a = chay(k, { store, guiThu: gui });
    const b = chay(k, { store, guiThu: gui });
    const ra = await a;
    expect(ra).toMatchObject({ ok: true, trangThai: "DA_GUI" });
    expect(k.dong.emailStatus).toBe("SENT");
    moCong();
    const rb = await b;
    expect(rb).toMatchObject({ ok: false, loi: "DANG_GUI" });
    expect(gui).toHaveBeenCalledTimes(1);
    expect(k.dong.emailStatus).toBe("SENT");
  });
  it("snapshot cũ nhưng trạng thái ĐÃ ĐỔI sang FAILED/đã mở liên kết (emailVerifiedAt) ⇒ cũng thua (updatedAt đổi)", async () => {
    const k = khoGia();
    const gui = guiOk();
    let moCong!: () => void;
    const cong = new Promise<void>((r) => (moCong = r));
    const store: HoSoStore = {
      ...k.store,
      gianhLuot: async (p) => {
        await cong;
        return k.store.gianhLuot(p);
      },
    };
    const b = chay(k, { store, guiThu: gui });
    await new Promise((r) => setTimeout(r, 0)); // b đã ĐỌC snapshot
    k.dong.emailVerifiedAt = new Date(NOW.getTime() + 5); // lượt khác ghi (vd. người nhận mở liên kết) ⇒ cập nhật updatedAt
    k.dong.capNhatLuc = new Date(NOW.getTime() + 5);
    moCong();
    expect(await b).toMatchObject({ ok: false, loi: "DANG_GUI" });
    expect(gui).not.toHaveBeenCalled();
  });
  it("lượt giữ QUEUED còn hạn ⇒ DANG_GUI KHÔNG cần chạm DB (gianhLuot không được gọi)", async () => {
    const k = khoGia({ emailStatus: "QUEUED", emailTo: "x@example.com", emailVerifyTokenHash: "h", emailVerifyExpiresAt: sau(1e9), capNhatLuc: sau(-30_000) });
    const gianh = vi.spyOn(k.store, "gianhLuot");
    expect(await chay(k)).toMatchObject({ ok: false, loi: "DANG_GUI" });
    expect(gianh).not.toHaveBeenCalled();
  });
});

describe("[DISC-HS-10] đúng LƯỢT làm bài: hai tab không gửi nhầm hồ sơ của nhau (W7 #1)", () => {
  const A = { id: "baiA", leadId: "lead1" };
  const B = { id: "baiB", leadId: "lead1" };
  it("kịch bản W7: tab A xong, tab B xong sau ⇒ cookie hs = B. Gửi ở tab A (khoá của A) ⇒ vẫn ra bài A (cookie lead dùng chung chứng «cùng trình duyệt»), KHÔNG ra bài B", () => {
    expect(xacDinhLuot({ bai: A, cookieBaiId: "baiB", cookieLeadId: "lead1" })).toEqual({ ok: true, submissionId: "baiA" });
    expect(xacDinhLuot({ bai: B, cookieBaiId: "baiB", cookieLeadId: "lead1" })).toEqual({ ok: true, submissionId: "baiB" });
  });
  it("bài của khoá thuộc lead KHÁC và cookie hs không trỏ nó ⇒ LUOT_KHONG_KHOP (không gửi)", () => {
    expect(xacDinhLuot({ bai: { id: "baiX", leadId: "leadKhac" }, cookieBaiId: "baiB", cookieLeadId: "lead1" })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
  });
  it("bài không có lead: chỉ cookie hs trỏ ĐÚNG bài đó mới được; hs đã bị tab khác đè ⇒ LUOT_KHONG_KHOP (nói thật, không gửi nhầm)", () => {
    const khongLead = { id: "baiA", leadId: null };
    expect(xacDinhLuot({ bai: khongLead, cookieBaiId: "baiA", cookieLeadId: null })).toEqual({ ok: true, submissionId: "baiA" });
    expect(xacDinhLuot({ bai: khongLead, cookieBaiId: "baiB", cookieLeadId: null })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
    expect(xacDinhLuot({ bai: khongLead, cookieBaiId: "baiB", cookieLeadId: "lead1" })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
  });
  it("khoá không có bài ⇒ LUOT_KHONG_KHOP; không cookie hợp lệ nào ⇒ PHIEN_KHONG_HOP_LE (kể cả khi khoá đúng — chỉ biết khoá là KHÔNG đủ)", () => {
    expect(xacDinhLuot({ bai: null, cookieBaiId: "baiB", cookieLeadId: null })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
    expect(xacDinhLuot({ bai: A, cookieBaiId: null, cookieLeadId: null })).toEqual({ ok: false, loi: "PHIEN_KHONG_HOP_LE" });
    expect(xacDinhLuot({ bai: null, cookieBaiId: null, cookieLeadId: null })).toEqual({ ok: false, loi: "PHIEN_KHONG_HOP_LE" });
  });
  it("cookie lead không khớp lead của bài VÀ cookie hs không khớp ⇒ từ chối; null không bao giờ «khớp» null", () => {
    expect(xacDinhLuot({ bai: { id: "baiA", leadId: null }, cookieBaiId: null, cookieLeadId: "lead1" })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
    expect(xacDinhLuot({ bai: { id: "baiA", leadId: "lead1" }, cookieBaiId: null, cookieLeadId: "lead2" })).toEqual({ ok: false, loi: "LUOT_KHONG_KHOP" });
  });
  it.each([[undefined], [null], [""], ["ngan"], ["a".repeat(21)], ["a".repeat(129)], ["co khoang trang " + "a".repeat(10)], ["dau.cham." + "a".repeat(20)], [123]])("khoá lượt hỏng %j ⇒ schema từ chối", (v) => {
    expect(khoaLuotSchema.safeParse(v).success).toBe(false);
  });
  it.each([["a".repeat(22)], ["A1_-".repeat(10)], ["a".repeat(128)]])("khoá hợp lệ %j ⇒ nhận", (v) => {
    expect(khoaLuotSchema.safeParse(v).success).toBe(true);
  });
});
