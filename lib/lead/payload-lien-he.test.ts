// PS-v3 N-5a — lưới hợp đồng payload lead: hàm thuần dùng chung cho form V2 + V3.
// (1) mỗi kịch bản qua `leadCreateSchema.safeParse`; (2) body (sau JSON) bằng bản CHỤP của form V2 trước khi tách; (3) từng nhánh của hàm.
// DỮ LIỆU GIẢ. Không đọc window/document/đồng hồ thật. KHÔNG sửa app/api/leads/** và hợp đồng `leadCreateSchema` (API dùng chung với Mobile App, PS-SCOPE-01); `lib/validators/lead.ts` chỉ được BỔ SUNG hai mã nguồn công khai (Owner 01/12, test `[LSRC-05]`).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GOLDEN_PAYLOAD_V2 } from "../../components/public/lien-he-payload.v2.golden";
import { operationalLocations } from "../locations";
import { leadCreateSchema, NGUON_CONG_KHAI_DA_BIET } from "../validators/lead";
import { dungGhiChuLienHe, dungPayloadLienHe, type DauVaoPayloadLienHe } from "./payload-lien-he";

// Nhãn cơ sở mặc định y như form V2 dựng (HQ, hoặc cơ sở đầu): để ca cắt 500 ký tự trùng bản chụp từng ký tự.
const CO_SO = (() => {
  const nhan = (name: string, address: string) => `${name.split(" - ")[0] ?? name} - ${address}`;
  const ds = operationalLocations();
  const hq = ds.find((l) => l.isHQ) ?? ds[0]!;
  return nhan(hq.name, hq.address);
})();
const goc = (o: Partial<Omit<DauVaoPayloadLienHe, "giaTri">> & { qs?: string; giaTri?: Partial<DauVaoPayloadLienHe["giaTri"]> } = {}): DauVaoPayloadLienHe => {
  const { qs, giaTri, ...rest } = o;
  return {
    giaTri: { hoTenCon: "Nguyen Minh Khoa", sdt: "0905123456", coSo: CO_SO, tinh: "Đà Nẵng", website: "", dongYCsbm: true, ...giaTri },
    bien: "page",
    searchParams: new URLSearchParams(qs ?? ""),
    attribution: {},
    centerCode: "CS1",
    eventId: "lh-1700000042000-4fzzzx",
    timeOnPage: 42,
    landingPage: `http://localhost:3000/lien-he${qs ? `?${qs}` : ""}`,
    referrer: undefined,
    fbp: "",
    fbc: "",
    ...rest,
  };
};
/** Body như server nhận: qua JSON (bỏ khoá `undefined`). */
const body = (d: DauVaoPayloadLienHe) => JSON.parse(JSON.stringify(dungPayloadLienHe(d))) as Record<string, unknown>;
const chuanHoa = (o: Record<string, unknown>) => ({ ...o, note: String(o.note).replace(/Cơ sở: [^|]*?(?= \||$)/, "Cơ sở: <CO-SO>") });

const DAI = "p".repeat(600);
/** Kịch bản KHỚP từng-một với `KICH` của `components/public/lien-he-payload.v2.test.tsx`. */
const KICH: Record<string, DauVaoPayloadLienHe> = {
  "toi-thieu": goc({ giaTri: { sdt: "0905 123 456" }, landingPage: "http://localhost:3000/" }),
  "popup-hoc-thu": goc({ bien: "popup", giaTri: { hoTenCon: "Tran An" }, landingPage: "http://localhost:3000/" }),
  home: goc({ bien: "home", giaTri: { hoTenCon: "Le Bao", sdt: "+84 905 123 456" }, landingPage: "http://localhost:3000/" }),
  "page-free-trial-subject-product": goc({ qs: "free-trial=true&subject=tu-van-hoc-cu&product=robot-1", giaTri: { hoTenCon: "Pham Duy" } }),
  "panel-day-du": goc({
    landingPage: "http://localhost:3000/",
    giaTri: { hoTenCon: "  Vo Gia Han  ", hoTenPh: "  Vo Van Cha ", email: " cha.vo@example.com ", truong: "Truong Tieu hoc Mau", lop: "Lop 4" },
  }),
  "utm-url-thang-cookie": goc({
    qs: "utm_source=url_src&utm_medium=url_med&fbclid=url_fb&ref=URLREF",
    giaTri: { hoTenCon: "Do Nam" },
    attribution: { utmSource: "ck_src", utmMedium: "ck_med", utmCampaign: "ck_camp", utmTerm: "ck_term", utmContent: "ck_cont", fbclid: "ck_fb", gclid: "ck_g", ref: "COOKIEREF" },
  }),
  "aff-url-khong-clk-bo-clk-cookie": goc({ qs: `aff=${"a".repeat(55)}`, giaTri: { hoTenCon: "Ly Quan" }, attribution: { aff: "ck_aff", clk: "ck_clk" } }),
  "aff-url-co-clk-cat-40": goc({ qs: `aff=${"b".repeat(45)}&clk=${"c".repeat(45)}`, giaTri: { hoTenCon: "Ly Quan" } }),
  "aff-cookie": goc({ giaTri: { hoTenCon: "Mai Linh" }, attribution: { aff: "ck_aff", clk: "ck_clk" }, landingPage: "http://localhost:3000/" }),
  "fbp-fbc-referrer": goc({ giaTri: { hoTenCon: "Ha My" }, fbp: "fb.1.111.222", fbc: "fb.1.333.444", referrer: "https://example.org/bai-viet", landingPage: "http://localhost:3000/" }),
  "note-cat-500": goc({ qs: `free-trial=true&product=${DAI}`, giaTri: { hoTenCon: "Cao Bang", truong: "T".repeat(100), lop: "L".repeat(100) } }),
};

describe("[PUB3-LP-01] payload qua leadCreateSchema.safeParse", () => {
  it.each(Object.keys(KICH))("[PUB3-LP-01a] %s: safeParse thành công", (ten) => {
    const kq = leadCreateSchema.safeParse(body(KICH[ten]!));
    expect(kq.success, kq.success ? "" : JSON.stringify(kq.error.issues.map((i) => i.path.join(".") + ": " + i.code))).toBe(true);
  });

  it("[PUB3-LP-01b] ĐỐI CHỨNG: thiếu/đồng ý sai thì schema TỪ CHỐI (lưới thật sự canh cổng)", () => {
    expect(leadCreateSchema.safeParse(body(goc({ giaTri: { dongYCsbm: false as unknown as true } }))).success).toBe(false);
    expect(leadCreateSchema.safeParse({ ...body(goc()), eventId: "ngan" }).success).toBe(false);
    expect(leadCreateSchema.safeParse({ ...body(goc()), website: "bot" }).success).toBe(false);
    const { dongYChinhSachBaoMat: _a, ...thieu } = body(goc());
    expect(leadCreateSchema.safeParse(thieu).success).toBe(false);
  });

  it("[PUB3-LP-01c] đủ khoá bắt buộc của hợp đồng, source thuộc tập định tuyến công khai", () => {
    const b = body(goc());
    for (const k of ["parentName", "childName", "phone", "source", "eventId", "dongYChinhSachBaoMat"]) expect(b, k).toHaveProperty(k);
    expect(b.source).toBe("lien-he");
  });
});

describe("[PUB3-LP-02] body của hàm thuần == bản CHỤP form V2 trước khi tách (tập khoá và giá trị)", () => {
  it("[PUB3-LP-02a] hai bên có đúng cùng tập kịch bản", () => {
    expect(Object.keys(KICH).sort()).toEqual(Object.keys(GOLDEN_PAYLOAD_V2).sort());
  });

  it.each(Object.keys(KICH))("[PUB3-LP-02b] %s: tập khoá bằng nhau", (ten) => {
    expect(Object.keys(chuanHoa(body(KICH[ten]!))).sort()).toEqual(Object.keys(GOLDEN_PAYLOAD_V2[ten]!).sort());
  });

  it.each(Object.keys(KICH))("[PUB3-LP-02c] %s: giá trị bằng nhau", (ten) => {
    expect(chuanHoa(body(KICH[ten]!))).toEqual(GOLDEN_PAYLOAD_V2[ten]);
  });
});

describe("[PUB3-LP-03] từng nhánh", () => {
  it("[PUB3-LP-03a] tên phụ huynh trống ⇒ `PH của <tên con đã cắt khoảng trắng>`; có tên thì dùng bản đã cắt", () => {
    expect(body(goc({ giaTri: { hoTenCon: "  An  " } })).parentName).toBe("PH của An");
    expect(body(goc({ giaTri: { hoTenPh: "   " } })).parentName).toBe("PH của Nguyen Minh Khoa");
    expect(body(goc({ giaTri: { hoTenPh: " Cha An " } })).parentName).toBe("Cha An");
  });

  it("[PUB3-LP-03b] SĐT được chuẩn hoá; SĐT không chuẩn hoá được thì gửi bản đã cắt khoảng trắng", () => {
    expect(body(goc({ giaTri: { sdt: "0905 123 456" } })).phone).toBe("84905123456");
    expect(body(goc({ giaTri: { sdt: "  abc  " } })).phone).toBe("abc");
  });

  it("[PUB3-LP-03c] free-trial: popup/home luôn có; trang chỉ khi ?free-trial=true", () => {
    const co = (d: DauVaoPayloadLienHe) => dungGhiChuLienHe(d).includes("Đăng ký buổi học thử 1-1 miễn phí");
    expect(co(goc({ bien: "page" }))).toBe(false);
    expect(co(goc({ bien: "page", qs: "free-trial=true" }))).toBe(true);
    expect(co(goc({ bien: "page", qs: "free-trial=1" }))).toBe(false);
    expect(co(goc({ bien: "popup" }))).toBe(true);
    expect(co(goc({ bien: "home" }))).toBe(true);
  });

  it("[PUB3-LP-03d] ghi chú: thứ tự các mảnh, bỏ mảnh trống, cắt 500, chủ đề + quan tâm", () => {
    const n = dungGhiChuLienHe(goc({ qs: "subject=s1&product=p1&free-trial=true", giaTri: { truong: " T ", lop: " L ", tinh: "X" } }));
    expect(n).toBe(`Cơ sở: ${CO_SO} | Trường: T | Lớp: L | Tỉnh/TP: X | Chủ đề: s1 | Quan tâm: p1 | Đăng ký buổi học thử 1-1 miễn phí`);
    expect(dungGhiChuLienHe(goc({ giaTri: { coSo: "", tinh: "" } }))).toBe("");
    expect(dungGhiChuLienHe(goc({ qs: `product=${DAI}` })).length).toBe(500);
  });

  it("[PUB3-LP-03e] email trống/khoảng trắng ⇒ không có khoá `email`; có thì cắt khoảng trắng", () => {
    expect(body(goc({ giaTri: { email: "   " } }))).not.toHaveProperty("email");
    expect(body(goc({ giaTri: { email: " a@b.co " } })).email).toBe("a@b.co");
  });

  it("[PUB3-LP-03f] UTM/fbclid/gclid: URL thắng cookie; thiếu URL thì lấy cookie", () => {
    const b = body(goc({ qs: "utm_source=u", attribution: { utmSource: "c", utmMedium: "cm", gclid: "g" } }));
    expect(b.utmSource).toBe("u");
    expect(b.utmMedium).toBe("cm");
    expect(b.gclid).toBe("g");
  });

  it("[PUB3-LP-03g] `ref` là first-touch: cookie đứng TRƯỚC URL; thiếu cả hai ⇒ chuỗi rỗng", () => {
    expect(body(goc({ qs: "ref=URL", attribution: { ref: "COOKIE" } })).ref).toBe("COOKIE");
    expect(body(goc({ qs: "ref=URL" })).ref).toBe("URL");
    expect(body(goc()).ref).toBe("");
  });

  it("[PUB3-LP-03h] aff/clk: cặp theo URL (cắt 40, clk có thể trống), không ghép clk cookie với aff URL; không có aff URL thì lấy cả cặp cookie", () => {
    const url = body(goc({ qs: "aff=T1", attribution: { aff: "ck", clk: "ckclk" } }));
    expect(url.aff).toBe("T1");
    expect(url).not.toHaveProperty("clk");
    const ck = body(goc({ attribution: { aff: "ck", clk: "ckclk" } }));
    expect([ck.aff, ck.clk]).toEqual(["ck", "ckclk"]);
    expect(String(body(goc({ qs: `aff=${"x".repeat(60)}&clk=${"y".repeat(60)}` })).aff)).toHaveLength(40);
  });

  it("[PUB3-LP-03i] fbp/fbc rỗng ⇒ bỏ khoá; referrer/landingPage chuyển nguyên; centerCode undefined ⇒ bỏ khoá", () => {
    const b = body(goc({ fbp: "", fbc: "fb.1.2.3", referrer: "https://example.org/x", centerCode: undefined }));
    expect(b).not.toHaveProperty("fbp");
    expect(b.fbc).toBe("fb.1.2.3");
    expect(b.referrer).toBe("https://example.org/x");
    expect(b).not.toHaveProperty("centerCode");
  });

  it("[PUB3-LP-03j] hai chiều đồng ý đi cùng một giá trị; honeypot mặc định ''", () => {
    const b = body(goc());
    expect([b.consentMarketing, b.dongYChinhSachBaoMat]).toEqual([true, true]);
    expect(b.website).toBe("");
  });

  it("[PUB3-LP-03k] hàm thuần: gọi hai lần cùng đầu vào ⇒ cùng body; không sửa đầu vào", () => {
    const d = goc({ qs: "ref=A&aff=T" });
    const truoc = JSON.stringify([d.giaTri, [...d.searchParams.entries()], d.attribution]);
    expect(body(d)).toEqual(body(d));
    expect(JSON.stringify([d.giaTri, [...d.searchParams.entries()], d.attribution])).toBe(truoc);
  });
});

describe("[PUB3-LP-04] ranh giới mã nguồn", () => {
  const nguon = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
  const khongChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("[PUB3-LP-04a] payload-lien-he.ts không đọc trình duyệt/đồng hồ/ngẫu nhiên, không server-only, không log", () => {
    const s = khongChuThich(nguon("lib/lead/payload-lien-he.ts"));
    expect(s).not.toMatch(/\b(window|document|localStorage|sessionStorage|Date\.now|new Date|Math\.random|console\.|server-only)\b/);
    expect(s).not.toMatch(/process\.env/);
  });

  it("[PUB3-LP-04b] form V2 gọi `dungPayloadLienHe` đúng một lần và không còn tự dựng payload / không log PII", () => {
    const s = khongChuThich(nguon("components/public/lien-he-form.tsx"));
    expect((s.match(/dungPayloadLienHe\(/g) ?? []).length).toBe(1);
    expect(s).not.toMatch(/consentMarketing\s*:/);
    expect(s).not.toMatch(/console\.(log|info|debug|warn|error)/);
  });
});

describe("[PUB3-LP-05] biến thể NGƯỜI LỚN (/nhuong-quyen, /nha-dau-tu) — PS-v3 B1", () => {
  const nl = (bien: "nhuong-quyen" | "nha-dau-tu", giaTri: Partial<DauVaoPayloadLienHe["giaTri"]> = {}, qs = "") =>
    goc({ bien, centerCode: undefined, qs, giaTri: { hoTenCon: undefined, hoTenPh: "  Tran Van Dau  ", sdt: "0905 123 456", coSo: undefined, tinh: "Đà Nẵng", ghiChu: "Quan tam mo hinh", ...giaTri } });

  it.each(["nhuong-quyen", "nha-dau-tu"] as const)("[PUB3-LP-05a] %s: qua leadCreateSchema; source = mã trang đã khai; họ tên người gửi = parentName; không tên con, không cơ sở, không «học thử»", (bien) => {
    const b = body(nl(bien));
    expect(leadCreateSchema.safeParse(b).success).toBe(true);
    expect(b.source).toBe(bien);
    expect(NGUON_CONG_KHAI_DA_BIET.has(String(b.source))).toBe(true);
    expect(b.parentName).toBe("Tran Van Dau");
    expect(b).not.toHaveProperty("childName");
    expect(b).not.toHaveProperty("centerCode");
    expect(String(b.note)).not.toMatch(/học thử|Cơ sở:/i);
    expect(String(b.note)).toContain(bien === "nhuong-quyen" ? "Trang: Nhượng quyền" : "Trang: Nhà đầu tư");
    expect(String(b.note)).toContain("Tỉnh/TP quan tâm: Đà Nẵng");
    expect(String(b.note)).toContain("Ghi chú: Quan tam mo hinh");
    expect(b.phone).toBe("84905123456");
  });

  it("[PUB3-LP-05b] đồng ý: chính sách bảo mật BẮT BUỘC; consentMarketing KHÔNG được gán true cho yêu cầu hợp tác; thiếu đồng ý ⇒ schema từ chối", () => {
    const b = body(nl("nhuong-quyen"));
    expect(b.dongYChinhSachBaoMat).toBe(true);
    expect(b.consentMarketing).toBe(false);
    expect(leadCreateSchema.safeParse(body(nl("nhuong-quyen", { dongYCsbm: false }))).success).toBe(false);
  });

  it("[PUB3-LP-05c] attribution + honeypot + anti-bot đi cùng như form học thử (UTM/ref/aff/fbp, website, timeOnPage, eventId)", () => {
    const d = nl("nhuong-quyen", {}, "utm_source=fb&aff=tok123&clk=c9");
    const b = body({ ...d, attribution: { ref: "REFX" }, fbp: "fb.1.1.2" });
    expect(b).toMatchObject({ utmSource: "fb", aff: "tok123", clk: "c9", ref: "REFX", fbp: "fb.1.1.2", website: "", timeOnPage: 42, eventId: "lh-1700000042000-4fzzzx" });
  });

  it("[PUB3-LP-05d] ĐỐI CHỨNG: các biến thể CŨ không đổi — source vẫn «lien-he», có tên con, có centerCode, consentMarketing theo ô tích", () => {
    for (const bien of ["page", "home", "popup"] as const) {
      const b = body(goc({ bien }));
      expect(b.source).toBe("lien-he");
      expect(b.childName).toBe("Nguyen Minh Khoa");
      expect(b.centerCode).toBe("CS1");
      expect(b.consentMarketing).toBe(true);
    }
  });
});
