/**
 * [GGD-DISC-KQ-*] POST /api/disc/ket-qua — engine THẬT, chỉ giả rate-limit. Dữ liệu bịa; không DB; đồng hồ đóng băng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));

import golden from "@/tests/disc-engine/golden.json";
import { engineThat } from "@/lib/disc/engine-that";
import { luuKetQuaDisc, type DiscStore } from "@/lib/disc/luu";
import { POST } from "./route";

const MOC = new Date("2026-11-01T03:00:00Z");
type Bo = "MN" | "TH" | "THCS" | "PH";
const CON: Record<Bo, { namSinh: number; bacHoc: string }> = {
  MN: { namSinh: 2019, bacHoc: "1" },
  TH: { namSinh: 2016, bacHoc: "4" },
  THCS: { namSinh: 2013, bacHoc: "7" },
  PH: { namSinh: 2010, bacHoc: "10" },
};
const traLoiCua = (c: (typeof golden.cases)[number]) => c.traLoi as unknown as Record<string, number>;
/** Bài hợp lệ (engine chấm được) của một bộ, lấy từ golden. */
// Ca golden «la-thap-phan» hợp lệ ở engine GỐC nhưng adapter từ chối (chỉ nhận số nguyên) — cùng luật với đường lưu.
const baiHopLe = (bo: Bo) => golden.cases.filter((c) => c.boDe === bo && c.goc.hopLe && Object.values(c.traLoi).every(Number.isInteger));
const baiPhang = (bo: Bo) => golden.cases.find((c) => c.boDe === bo && (c.goc as { lyDo?: string }).lyDo === "PHANG")!;

function than(bo: Bo, ph = baiHopLe("PH")[0]!, hs = baiHopLe(bo)[1]!) {
  return {
    con: CON[bo],
    bai: { phuHuynh: { maBoDe: "PH", traLoi: traLoiCua(ph) }, hocSinh: { maBoDe: bo, traLoi: traLoiCua(hs) } },
  };
}
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/disc/ket-qua", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });

const env0 = { ...process.env };
const spy: ReturnType<typeof vi.spyOn>[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(MOC);
  process.env.DISC_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  for (const k of ["log", "info", "warn", "error", "debug"] as const) spy.push(vi.spyOn(console, k).mockImplementation(() => undefined));
});
afterEach(() => {
  vi.useRealTimers();
  for (const s of spy.splice(0)) s.mockRestore();
  process.env = { ...env0 };
});

describe("[GGD-DISC-KQ-01] cổng cờ", () => {
  it.each([
    ["DISC tắt", { DISC_ENABLED: "false" }],
    ["V2 tắt", { GOC_GIA_DINH_V2_ENABLED: "false" }],
    ["V2 chưa đặt", { GOC_GIA_DINH_V2_ENABLED: "" }],
    ['V2 = "1"', { GOC_GIA_DINH_V2_ENABLED: "1" }],
  ])("%s ⇒ 404 rỗng, không rate limit", async (_t, env) => {
    Object.assign(process.env, env);
    const r = await POST(req(than("TH")));
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(m.rateLimit).not.toHaveBeenCalled();
  });
});

describe("[GGD-DISC-KQ-02] không nhận dữ liệu định danh", () => {
  const them: [string, (t: ReturnType<typeof than>) => unknown][] = [
    ["tên ở gốc", (t) => ({ ...t, hoTen: "Bé Giả" })],
    ["SĐT ở gốc", (t) => ({ ...t, soDienThoai: "0905000000" })],
    ["email ở gốc", (t) => ({ ...t, email: "a@b.vn" })],
    ["tên trong `con`", (t) => ({ ...t, con: { ...t.con, hoTen: "Bé Giả" } })],
    ["tên trong bài", (t) => ({ ...t, bai: { ...t.bai, hocSinh: { ...t.bai.hocSinh, ten: "Bé Giả" } } })],
    ["điểm tự khai", (t) => ({ ...t, ketQua: { D: 100 } })],
  ];
  it.each(them)("có %s ⇒ 400", async (_t, f) => {
    const r = await POST(req(f(than("TH"))));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" });
  });
});

describe("[GGD-DISC-KQ-03] trần body · rate limit · no-store · không log", () => {
  it("quá trần ⇒ 413", async () => {
    const r = await POST(req(JSON.stringify({ x: "a".repeat(9000) })));
    expect(r.status).toBe(413);
  });
  it("bị chặn tần suất ⇒ 429, khoá theo IP", async () => {
    m.rateLimit.mockResolvedValue({ success: false, remaining: 0, resetAt: 0 });
    const r = await POST(req(than("TH"), { "x-forwarded-for": "203.0.113.9" }));
    expect(r.status).toBe(429);
    expect(m.rateLimit.mock.calls[0]![0].key).toBe("disc:ket-qua:ip:203.0.113.9");
  });
  it("thành công và thất bại đều no-store; không gọi console", async () => {
    const ok = await POST(req(than("TH")));
    const hong = await POST(req("{khong phai json"));
    for (const r of [ok, hong]) expect(r.headers.get("cache-control")).toBe("no-store");
    expect(ok.status).toBe(200);
    expect(hong.status).toBe(400);
    for (const s of spy) expect(s).not.toHaveBeenCalled();
  });
});

describe("[GGD-DISC-KQ-04] không lộ khoá chấm", () => {
  it.each(["MN", "TH", "THCS", "PH"] as const)("bộ %s: phản hồi không có mã câu, cột trục/đảo, mã cảnh báo thô, mã bộ đề", async (bo) => {
    const text = await (await POST(req(than(bo)))).text();
    const ids = [...engineThat.layBoDe(bo)!.cauHoi, ...engineThat.layBoDe("PH")!.cauHoi].map((c) => c.id);
    for (const id of ids) expect(text).not.toContain(`"${id}"`);
    expect(text).not.toMatch(/"(truc|dao|soiGuong|traLoi|maBoDe|xepHang|boMeTuNhin)"|MAU_THUAN|MOT_COT|BAM_BUA/);
  });
});

describe("[GGD-DISC-KQ-05] chọn bộ đề và bài chưa hợp lệ", () => {
  it("maBoDe không khớp tuổi/lớp ⇒ 400 BO_DE_KHONG_KHOP", async () => {
    const t = than("TH");
    const r = await POST(req({ ...t, con: CON.THCS }));
    expect(await r.json()).toEqual({ ok: false, loi: "BO_DE_KHONG_KHOP" });
  });
  it("thiếu một câu ⇒ 400 BAI_CHUA_HOP_LE, không trả kết quả một phần", async () => {
    const t = than("TH");
    const traLoi = { ...t.bai.hocSinh.traLoi };
    delete traLoi[Object.keys(traLoi)[0]!];
    const r = await POST(req({ ...t, bai: { ...t.bai, hocSinh: { ...t.bai.hocSinh, traLoi } } }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, loi: "BAI_CHUA_HOP_LE" });
  });
  it("bài con trả lời phẳng ⇒ vẫn có kết quả ba/mẹ, bài con nói đúng câu của engine, không ghép đôi", async () => {
    const r = await POST(req(than("THCS", baiHopLe("PH")[0]!, baiPhang("THCS"))));
    const j = await r.json();
    expect(j.ketQua.phuHuynh.ok).toBe(true);
    expect(j.ketQua.hocSinh).toMatchObject({ ok: false, lyDo: "TRA_LOI_PHANG" });
    expect(j.ketQua.hocSinh.thongBao).toContain("chưa đủ để kết luận");
    expect(j.ketQua.ghepDoi).toBeNull();
  });
});

describe("[GGD-DISC-KQ-06] PARITY: kết quả công khai == điểm đường LƯU chấm cho cùng đáp án", () => {
  const ca = (["MN", "TH", "THCS", "PH"] as const).flatMap((bo) =>
    baiHopLe(bo).slice(0, 8).map((hs, i) => [`${bo}#${i}`, bo, hs] as const),
  );
  it.each(ca)("%s", async (_t, bo, hs) => {
    const ph = baiHopLe("PH")[2]!;
    const t = than(bo, ph, hs);
    const cong = await (await POST(req(t))).json();

    let daLuu: Parameters<DiscStore["taoHoacLayTheoKhoa"]>[0]["nguoi"] = [];
    const store: DiscStore = {
      taoHoacLayTheoKhoa: async (d) => {
        daLuu = d.nguoi;
        throw new Error("dung o day: chi can diem da cham");
      },
      xoayTokenTai: async () => false,
      demTheoPhone: async () => ({ theoCap: 0, theoPhone: 0 }),
    };
    await luuKetQuaDisc(
      {
        idempotencyKey: "khoa-ngau-nhien-0123456789", // gitleaks:allow
        soDienThoai: "0905000000",
        dongY: { xuLyHoSo: true, tiepThi: false },
        phuHuynh: { hoTen: "Phụ Huynh Giả", vaiTro: "ME", namSinh: 1988 },
        hocSinh: { hoTen: "Bé Giả", ...t.con },
        bai: t.bai,
      },
      {
        store,
        crm: async () => ({ leadId: null }),
        guiEmail: async () => ({ ok: true }),
        nguonIp: "203.0.113.1",
        now: () => MOC,
        khoaBam: () => "k".repeat(32),
        engine: () => engineThat,
      },
    );
    expect(daLuu).toHaveLength(2);
    const diemDaLuu = (vai: "PARENT" | "STUDENT") => (daLuu.find((n) => n.role === vai)!.ketQua as { diem: unknown }).diem;
    expect(cong.ketQua.phuHuynh.diem).toEqual(diemDaLuu("PARENT"));
    expect(cong.ketQua.hocSinh.diem).toEqual(diemDaLuu("STUDENT"));
    expect(cong.ketQua.hocSinh.diem).toEqual((hs.goc as { diem: unknown }).diem);
  });
});

describe("[GGD-DISC-KQ-07] nội dung khác nhau thật theo kết quả; phổ đều không gán Robot", () => {
  it("hai hồ sơ khác nhóm trội cho Robot và chữ khác nhau", async () => {
    const theoLoai = new Map<string, unknown>();
    for (const hs of baiHopLe("TH")) {
      const j = await (await POST(req(than("TH", baiHopLe("PH")[0]!, hs)))).json();
      const k = j.ketQua.hocSinh;
      if (k.loai === "don") theoLoai.set(k.noiBat[0].ma, k);
      if (theoLoai.size >= 2) break;
    }
    const [a, b] = [...theoLoai.values()] as { noiBat: { nhanVat: string }[]; trongNhuTheNao: string; loiKhuyen: { motViecToiNay: string } }[];
    expect(a!.noiBat[0]!.nhanVat).not.toBe(b!.noiBat[0]!.nhanVat);
    expect(a!.trongNhuTheNao).not.toBe(b!.trongNhuTheNao);
    expect(a!.loiKhuyen.motViecToiNay).not.toBe(b!.loiKhuyen.motViecToiNay);
  });
  it("mọi ca golden hợp lệ: phổ đều ⇒ noiBat rỗng và không có lời khuyên theo nhóm; bài con không gọi người đọc là «em/bạn» ở đại từ", async () => {
    let soDeu = 0;
    for (const bo of ["MN", "TH", "THCS", "PH"] as const) {
      for (const hs of baiHopLe(bo)) {
        const j = await (await POST(req(than(bo, baiHopLe("PH")[0]!, hs)))).json();
        if (!j.ok) throw new Error(bo + " " + hs.ten + " " + JSON.stringify(j));
        const k = j.ketQua.hocSinh;
        if (k.loai === "deu") {
          soDeu++;
          expect(k.noiBat).toEqual([]);
          expect(k.loiKhuyen).toBeUndefined();
        } else expect(k.noiBat.length).toBe(k.loai === "pha" ? 2 : 1);
        expect(k.trongNhuTheNao).not.toMatch(/\{|\}/);
        expect(k.trongNhuTheNao).not.toMatch(/^(Em|Bạn) /);
      }
    }
    expect(soDeu).toBeGreaterThan(0);
  });
});
