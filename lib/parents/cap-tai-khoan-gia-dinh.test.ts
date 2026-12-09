import { describe, expect, it, vi } from "vitest";
import {
  BANG_KY_TU_MAT_KHAU,
  DO_DAI_MAT_KHAU_KHOI_TAO,
  TB_CHUA_THE_GUI,
  TB_DA_NHAN_YEU_CAU,
  chuanEmail,
  sinhMatKhauKhoiTao,
  xacNhanCapTaiKhoanGiaDinh,
  xinCapTaiKhoanGiaDinh,
  type CapDeps,
  type TkTim,
  type YeuCauDaTieu,
} from "./cap-tai-khoan-gia-dinh";

const NOW = new Date("2026-12-03T03:00:00.000Z");
const SDT = "0912345678";
const SDT_CHUAN = "84912345678";
const EMAIL = "ph@example.test";

function dung(over: { sdt?: TkTim | null; email?: TkTim | null; yeuCau?: YeuCauDaTieu | null; cauHinh?: boolean; ip?: boolean; gui?: boolean; matKhauKq?: "DA_GUI" | "CHAN" | "LOI"; taoLoi?: boolean } = {}) {
  const goi = {
    guiXacNhan: vi.fn(async () => true),
    guiDaCo: vi.fn(async () => true),
    guiMatKhau: vi.fn(async () => over.matKhauKq ?? ("DA_GUI" as const)),
    taoTaiKhoan: vi.fn(async (_p: Record<string, unknown>) => {
      if (over.taoLoi) throw new Error("unique");
      return { userId: "u-moi", hanDung: new Date(NOW.getTime() + 48 * 3600_000) };
    }),
    xoa: vi.fn(async () => {}),
    datYeuCau: vi.fn(async () => ({ token: "T".repeat(43) })),
    huyYeuCau: vi.fn(async () => {}),
    ghiNhatKy: vi.fn(async () => {}),
    choPhepGui: vi.fn(async () => over.gui ?? true),
    bam: vi.fn(async (m: string) => `HASH(${m.length})`),
  };
  const deps: CapDeps = {
    now: NOW,
    cauHinhGuiDuoc: () => over.cauHinh ?? true,
    choPhepTheoIp: async () => over.ip ?? true,
    choPhepGui: goi.choPhepGui,
    timTheoSdt: async () => over.sdt ?? null,
    timTheoEmail: async () => over.email ?? null,
    kho: {
      datYeuCau: goi.datYeuCau,
      huyYeuCau: goi.huyYeuCau,
      tieuYeuCau: async () => (over.yeuCau === undefined ? { phone: SDT_CHUAN, email: EMAIL, consentAt: NOW, consentIp: "1.2.3.4", consentVersion: "v" } : over.yeuCau),
    },
    thu: { guiXacNhan: goi.guiXacNhan, guiDaCo: goi.guiDaCo, guiMatKhau: goi.guiMatKhau },
    tai: { taoTaiKhoan: goi.taoTaiKhoan, xoaTaiKhoanVuaTao: goi.xoa, ghiNhatKy: goi.ghiNhatKy },
    sinhMatKhau: () => "ABCD-EFGH-JKMN",
    bam: goi.bam,
  };
  return { deps, goi };
}

const xin = (deps: CapDeps, o: Partial<{ sdtRaw: unknown; emailRaw: unknown; dongY: unknown; daDangNhap: boolean }> = {}) =>
  xinCapTaiKhoanGiaDinh({ sdtRaw: SDT, emailRaw: EMAIL, dongY: true, daDangNhap: false, consentIp: "1.2.3.4", deps, ...o });

describe("[FA-CAP] mật khẩu khởi tạo", () => {
  it("[FA-CAP-01] 12 ký tự dạng XXXX-XXXX-XXXX, chỉ trong bảng 31 ký tự (không 0 O 1 I L)", () => {
    for (let i = 0; i < 200; i++) {
      const m = sinhMatKhauKhoiTao();
      expect(m).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(m).not.toMatch(/[01OIL]/);
      expect(m.replace(/-/g, "")).toHaveLength(DO_DAI_MAT_KHAU_KHOI_TAO);
    }
    expect(BANG_KY_TU_MAT_KHAU).toHaveLength(31);
    expect(new Set(BANG_KY_TU_MAT_KHAU).size).toBe(31);
  });
  it("[FA-CAP-02] dùng bộ ngẫu nhiên tiêm vào đúng cận (max = 31), không modulo", () => {
    const max: number[] = [];
    sinhMatKhauKhoiTao((m) => (max.push(m), 0));
    expect(new Set(max)).toEqual(new Set([31]));
    expect(max).toHaveLength(12);
  });
  it("[FA-CAP-03] chuanEmail", () => {
    expect(chuanEmail("  A@B.vn ")).toBe("a@b.vn");
    for (const x of ["", "a", "a@b", "a b@c.vn", 5, null]) expect(chuanEmail(x)).toBeNull();
  });
});

describe("[FA-CAP] xin cấp (bước 1)", () => {
  it("[FA-CAP-10] đầu vào sai / chưa đồng ý ⇒ lỗi rõ, KHÔNG tra cứu, KHÔNG gửi", async () => {
    const { deps, goi } = dung();
    expect((await xin(deps, { sdtRaw: "123" })).ok).toBe(false);
    expect((await xin(deps, { emailRaw: "x" })).ok).toBe(false);
    expect(await xin(deps, { dongY: false })).toMatchObject({ ok: false, loi: "CHUA_DONG_Y" });
    expect(goi.guiXacNhan).not.toHaveBeenCalled();
    expect(goi.datYeuCau).not.toHaveBeenCalled();
  });

  it("[FA-CAP-11] SĐT+email chưa ai giữ ⇒ đặt yêu cầu + gửi thư XÁC NHẬN tới email vừa gõ; KHÔNG tạo tài khoản, KHÔNG sinh mật khẩu", async () => {
    const { deps, goi } = dung();
    expect(await xin(deps)).toEqual({ ok: true });
    expect(goi.datYeuCau).toHaveBeenCalledWith(expect.objectContaining({ phone: SDT_CHUAN, email: EMAIL }));
    expect(goi.guiXacNhan).toHaveBeenCalledWith({ email: EMAIL, token: "T".repeat(43), phone: SDT_CHUAN });
    expect(goi.taoTaiKhoan).not.toHaveBeenCalled();
    expect(goi.guiMatKhau).not.toHaveBeenCalled();
    expect(goi.bam).not.toHaveBeenCalled();
  });

  it("[FA-CAP-L55] L5-5: lỗi nuốt trong phần chạy sau phản hồi để lại MỘT dòng cảnh báo MÃ CỐ ĐỊNH — không SĐT/email/token", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const a = dung();
      a.goi.guiXacNhan.mockRejectedValueOnce(new Error(`lỗi nhà cung cấp ${EMAIL} ${SDT_CHUAN}`));
      expect(await xin(a.deps)).toEqual({ ok: true }); // phản hồi KHÔNG đổi
      const b = dung();
      b.goi.guiXacNhan.mockResolvedValueOnce(false);
      await xin(b.deps);
      const c = dung();
      c.deps.timTheoSdt = async () => {
        throw new Error("db");
      };
      await xin(c.deps);
      const dong = warn.mock.calls.map((x) => String(x[0]));
      expect(dong).toEqual(["[fa-tai-khoan] XIN_GUI_LOI", "[fa-tai-khoan] XIN_GUI_THU_THAT_BAI", "[fa-tai-khoan] XIN_TRA_CUU_LOI"]);
      for (const d of dong) expect(d).not.toMatch(/@|\d{6,}|T{10}/);
    } finally {
      warn.mockRestore();
    }
  });

  it("[FA-CAP-12] chưa cấu hình gửi ⇒ nói thật «chưa thể gửi» NGAY, trước mọi tra cứu tài khoản (mọi nhánh)", async () => {
    const tim = vi.fn();
    const { deps } = dung({ cauHinh: false, sdt: { id: "x", emailChuan: EMAIL, emailDaXacMinh: true } });
    deps.timTheoSdt = async (p) => (tim(p), null);
    expect(await xin(deps)).toEqual({ ok: false, loi: "CHUA_THE_GUI", thongBao: TB_CHUA_THE_GUI });
    expect(tim).not.toHaveBeenCalled();
  });

  it("[FA-CAP-13] quá trần IP / hạ tầng giới hạn ném lỗi ⇒ từ chối (fail-closed), không gửi", async () => {
    const a = dung({ ip: false });
    expect(await xin(a.deps)).toMatchObject({ ok: false, loi: "QUA_NHIEU" });
    const b = dung();
    b.deps.choPhepTheoIp = async () => {
      throw new Error("redis down");
    };
    expect(await xin(b.deps)).toMatchObject({ ok: false, loi: "QUA_NHIEU" });
    expect(a.goi.guiXacNhan).not.toHaveBeenCalled();
    expect(b.goi.guiXacNhan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-14] ĐỒNG NHẤT: mọi nhánh phụ thuộc đích trả cùng một phản hồi", async () => {
    const chua = await xin(dung().deps);
    const daCoSdt = await xin(dung({ sdt: { id: "a", emailChuan: "khac@x.vn", emailDaXacMinh: true } }).deps);
    const daCoEmail = await xin(dung({ email: { id: "b", emailChuan: EMAIL, emailDaXacMinh: true } }).deps);
    const daCoDung = await xin(dung({ sdt: { id: "c", emailChuan: EMAIL, emailDaXacMinh: true } }).deps);
    const quaTran = await xin(dung({ gui: false }).deps);
    const guiHong = dung();
    guiHong.goi.guiXacNhan.mockRejectedValue(new Error("boom"));
    const hong = await xin(guiHong.deps);
    for (const r of [daCoSdt, daCoEmail, daCoDung, quaTran, hong]) expect(r).toEqual(chua);
    expect(TB_DA_NHAN_YEU_CAU.length).toBeGreaterThan(10);
  });

  it("[FA-CAP-15] SĐT/email đã có chủ ⇒ KHÔNG đặt yêu cầu, KHÔNG gửi XÁC NHẬN, KHÔNG gửi tới email lạ", async () => {
    for (const o of [{ sdt: { id: "a", emailChuan: "chu@x.vn", emailDaXacMinh: true } }, { email: { id: "b", emailChuan: EMAIL, emailDaXacMinh: true } }, { sdt: { id: "a", emailChuan: "chu@x.vn", emailDaXacMinh: false } }]) {
      const { deps, goi } = dung(o);
      await xin(deps);
      expect(goi.datYeuCau).not.toHaveBeenCalled();
      expect(goi.guiXacNhan).not.toHaveBeenCalled();
      expect(goi.guiDaCo).not.toHaveBeenCalled();
      expect(goi.taoTaiKhoan).not.toHaveBeenCalled();
    }
  });

  it("[FA-CAP-16] «da-co» CHỈ khi email gõ = email ĐÃ XÁC MINH của chính tài khoản khớp SĐT", async () => {
    const ok = dung({ sdt: { id: "a", emailChuan: EMAIL, emailDaXacMinh: true } });
    await xin(ok.deps);
    expect(ok.goi.guiDaCo).toHaveBeenCalledWith({ email: EMAIL });
    const chuaXm = dung({ sdt: { id: "a", emailChuan: EMAIL, emailDaXacMinh: false } });
    await xin(chuaXm.deps);
    expect(chuaXm.goi.guiDaCo).not.toHaveBeenCalled();
    const emailChoKhac = dung({ email: { id: "z", emailChuan: EMAIL, emailDaXacMinh: true }, sdt: { id: "a", emailChuan: "khac@x.vn", emailDaXacMinh: true } });
    await xin(emailChoKhac.deps);
    expect(emailChoKhac.goi.guiDaCo).not.toHaveBeenCalled();
  });

  it("[FA-CAP-17] chạm trần email/cặp/toàn cục ⇒ không đặt yêu cầu, không gửi; phản hồi vẫn chung", async () => {
    const { deps, goi } = dung({ gui: false });
    expect(await xin(deps)).toEqual({ ok: true });
    expect(goi.datYeuCau).not.toHaveBeenCalled();
    expect(goi.guiXacNhan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-18] gửi thư xác nhận THẤT BẠI ⇒ huỷ yêu cầu vừa đặt (không để token chết nằm lại)", async () => {
    const { deps, goi } = dung();
    goi.guiXacNhan.mockResolvedValue(false);
    await xin(deps);
    expect(goi.huyYeuCau).toHaveBeenCalledWith("T".repeat(43));
  });

  it("[FA-CAP-19] đã đăng nhập ⇒ phản hồi chung, không làm gì", async () => {
    const { deps, goi } = dung();
    expect(await xin(deps, { daDangNhap: true })).toEqual({ ok: true });
    expect(goi.guiXacNhan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-20] tra cứu lỗi ⇒ phản hồi chung, thà không gửi", async () => {
    const { deps, goi } = dung();
    deps.timTheoSdt = async () => {
      throw new Error("db");
    };
    expect(await xin(deps)).toEqual({ ok: true });
    expect(goi.guiXacNhan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-21] choPhepGui gọi đúng 1 lần cho mỗi lượt (không cộng dồn trần)", async () => {
    const { deps, goi } = dung();
    await xin(deps);
    expect(goi.choPhepGui).toHaveBeenCalledTimes(1);
  });
});

describe("[FA-CAP] xác nhận (bước 2)", () => {
  const TOKEN = "T".repeat(43);
  const xn = (deps: CapDeps, token: unknown = TOKEN) => xacNhanCapTaiKhoanGiaDinh({ token, deps });

  it("[FA-CAP-30] link hợp lệ ⇒ tạo tài khoản + gửi mật khẩu tới ĐÚNG email đã chứng minh; mật khẩu không vào chỗ nào khác", async () => {
    const { deps, goi } = dung();
    const r = await xn(deps);
    expect(r).toEqual({ ok: true, chiTiet: "TAO_VA_GUI" });
    expect(goi.taoTaiKhoan).toHaveBeenCalledTimes(1);
    const tao = goi.taoTaiKhoan.mock.calls[0]![0] as Record<string, unknown>;
    expect(JSON.stringify(tao)).not.toContain("ABCD-EFGH-JKMN"); // chỉ có hash
    expect(tao.hashMatKhau).toBe("HASH(14)");
    expect(goi.guiMatKhau).toHaveBeenCalledWith(expect.objectContaining({ email: EMAIL, tenDangNhap: SDT_CHUAN, matKhau: "ABCD-EFGH-JKMN" }));
    expect(JSON.stringify(goi.ghiNhatKy.mock.calls)).not.toContain("ABCD");
    expect(JSON.stringify(goi.datYeuCau.mock.calls)).not.toContain("ABCD");
  });

  it("[FA-CAP-31] không đặt phoneVerifiedAt: hàm tạo KHÔNG nhận/không có trường đó", async () => {
    const { deps, goi } = dung();
    await xn(deps);
    const tao = goi.taoTaiKhoan.mock.calls[0]![0] as Record<string, unknown>;
    expect(Object.keys(tao).sort()).toEqual(["consentAt", "consentIp", "consentVersion", "email", "hashMatKhau", "now", "phone"]);
  });

  it("[FA-CAP-32] token sai/thiếu/ngoài khuôn / yêu cầu đã dùng-hết hạn ⇒ không tạo gì, phản hồi vẫn {ok:true}", async () => {
    for (const t of [null, 5, "", "ngan", "x".repeat(201)]) {
      const { deps, goi } = dung();
      expect((await xn(deps, t)).ok).toBe(true);
      expect(goi.taoTaiKhoan).not.toHaveBeenCalled();
    }
    const thieu = dung();
    expect((await xacNhanCapTaiKhoanGiaDinh({ token: undefined, deps: thieu.deps })).chiTiet).toBe("KHONG_CO_YEU_CAU");
    expect(thieu.goi.taoTaiKhoan).not.toHaveBeenCalled();
    const { deps, goi } = dung({ yeuCau: null });
    expect(await xn(deps)).toEqual({ ok: true, chiTiet: "KHONG_CO_YEU_CAU" });
    expect(goi.taoTaiKhoan).not.toHaveBeenCalled();
    expect(goi.guiMatKhau).not.toHaveBeenCalled();
  });

  it("[FA-CAP-33] SĐT đã có chủ giữa lúc xin và lúc bấm ⇒ KHÔNG tạo/ghi gì lên tài khoản đó; chỉ «da-co» tới email của chính chủ", async () => {
    const a = dung({ sdt: { id: "a", emailChuan: "chu@x.vn", emailDaXacMinh: true } });
    expect((await xn(a.deps)).chiTiet).toBe("DA_CO_TAI_KHOAN");
    expect(a.goi.taoTaiKhoan).not.toHaveBeenCalled();
    expect(a.goi.guiDaCo).not.toHaveBeenCalled();
    expect(a.goi.guiMatKhau).not.toHaveBeenCalled();
    const b = dung({ sdt: { id: "a", emailChuan: EMAIL, emailDaXacMinh: true } });
    expect((await xn(b.deps)).chiTiet).toBe("DA_CO_TAI_KHOAN_GUI_DA_CO");
    expect(b.goi.guiDaCo).toHaveBeenCalledWith({ email: EMAIL });
    expect(b.goi.taoTaiKhoan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-34] email đã có chủ ⇒ không tạo", async () => {
    const { deps, goi } = dung({ email: { id: "z", emailChuan: EMAIL, emailDaXacMinh: true } });
    expect((await xn(deps)).chiTiet).toBe("DA_CO_TAI_KHOAN");
    expect(goi.taoTaiKhoan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-35] đụng unique khi tạo (đua) ⇒ không gửi mật khẩu, không xoá gì", async () => {
    const { deps, goi } = dung({ taoLoi: true });
    expect((await xn(deps)).chiTiet).toBe("DUNG_UNIQUE");
    expect(goi.guiMatKhau).not.toHaveBeenCalled();
    expect(goi.xoa).not.toHaveBeenCalled();
  });

  it("[FA-CAP-36] gửi mật khẩu HỎNG ⇒ xoá tài khoản vừa tạo (không bù trừ bằng hạ trạng thái)", async () => {
    const { deps, goi } = dung({ matKhauKq: "LOI" });
    expect((await xn(deps)).chiTiet).toBe("GUI_HONG_DA_XOA");
    expect(goi.xoa).toHaveBeenCalledWith("u-moi");
    expect(goi.ghiNhatKy).not.toHaveBeenCalled();
  });

  it("[FA-CAP-37] gửi mật khẩu ném lỗi ⇒ cũng xoá", async () => {
    const { deps, goi } = dung();
    goi.guiMatKhau.mockRejectedValue(new Error("net"));
    expect((await xn(deps)).chiTiet).toBe("GUI_HONG_DA_XOA");
    expect(goi.xoa).toHaveBeenCalledWith("u-moi");
  });

  it("[FA-CAP-38] bị chặn CÓ CHỦ ĐÍCH (môi trường TEST) ⇒ GIỮ tài khoản, không xoá", async () => {
    const { deps, goi } = dung({ matKhauKq: "CHAN" });
    expect((await xn(deps)).chiTiet).toBe("TAO_KHONG_GUI_CHAN");
    expect(goi.xoa).not.toHaveBeenCalled();
  });

  it("[FA-CAP-39] trang xác nhận KHÔNG bị cổng cấu hình gửi chặn (QA lấy link bằng script), nhưng bị trần IP chặn", async () => {
    const a = dung({ cauHinh: false });
    expect((await xn(a.deps)).chiTiet).toBe("TAO_VA_GUI");
    const b = dung({ ip: false });
    expect((await xn(b.deps)).chiTiet).toBe("QUA_NHIEU");
    expect(b.goi.taoTaiKhoan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-40] hai lượt cùng token: kho chỉ trả yêu cầu cho một lượt ⇒ chỉ một tài khoản", async () => {
    const { deps, goi } = dung();
    let con = true;
    deps.kho.tieuYeuCau = async () => (con ? ((con = false), { phone: SDT_CHUAN, email: EMAIL, consentAt: NOW, consentIp: null, consentVersion: "v" }) : null);
    await Promise.all([xn(deps), xn(deps)]);
    expect(goi.taoTaiKhoan).toHaveBeenCalledTimes(1);
  });
});

describe("[FA-CAP-D] F-D (W6b) — phần chậm chạy SAU phản hồi, mọi nhánh lập lịch đúng MỘT việc", () => {
  const caNhanh = [
    ["chưa ai giữ (nhánh gửi xác nhận)", {}],
    ["SĐT đã có, email lạ (không gửi gì)", { sdt: { id: "u", emailChuan: "khac@example.test", emailDaXacMinh: true } }],
    ["SĐT đã có + đúng email đã xác minh (gửi da-co)", { sdt: { id: "u", emailChuan: EMAIL, emailDaXacMinh: true } }],
    ["email đã có chủ khác", { email: { id: "u2", emailChuan: EMAIL, emailDaXacMinh: true } }],
  ] as const;

  for (const [ten, over] of caNhanh) {
    it(`[FA-CAP-D1] ${ten}: lập lịch đúng 1 việc; TRƯỚC khi việc chạy chưa có giới hạn/đặt yêu cầu/thư nào`, async () => {
      const { deps, goi } = dung(over);
      const hang: (() => Promise<void>)[] = [];
      deps.lamSau = (v) => void hang.push(v);
      expect(await xin(deps)).toEqual({ ok: true });
      expect(hang).toHaveLength(1);
      expect(goi.choPhepGui).not.toHaveBeenCalled();
      expect(goi.datYeuCau).not.toHaveBeenCalled();
      expect(goi.guiXacNhan).not.toHaveBeenCalled();
      expect(goi.guiDaCo).not.toHaveBeenCalled();
      await hang[0]!();
    });
  }

  it("[FA-CAP-D2] chạy việc đã lập lịch ⇒ cùng kết quả như chạy tại chỗ (nhánh 1 gửi xác nhận; nhánh da-co gửi da-co)", async () => {
    const a = dung();
    const hang: (() => Promise<void>)[] = [];
    a.deps.lamSau = (v) => void hang.push(v);
    await xin(a.deps);
    await hang[0]!();
    expect(a.goi.guiXacNhan).toHaveBeenCalledTimes(1);
    const b = dung({ sdt: { id: "u", emailChuan: EMAIL, emailDaXacMinh: true } });
    const h2: (() => Promise<void>)[] = [];
    b.deps.lamSau = (v) => void h2.push(v);
    await xin(b.deps);
    await h2[0]!();
    expect(b.goi.guiDaCo).toHaveBeenCalledTimes(1);
    expect(b.goi.guiXacNhan).not.toHaveBeenCalled();
  });

  it("[FA-CAP-D3] đầu vào sai / chưa đồng ý / chưa cấu hình ⇒ KHÔNG lập lịch gì (lỗi nói thật là lỗi toàn cục, không phụ thuộc đích)", async () => {
    const hang: (() => Promise<void>)[] = [];
    for (const [over, o] of [[{}, { sdtRaw: "abc" }], [{}, { dongY: false }], [{ cauHinh: false }, {}]] as const) {
      const { deps } = dung(over);
      deps.lamSau = (v) => void hang.push(v);
      await xin(deps, o);
    }
    expect(hang).toHaveLength(0);
  });
});
