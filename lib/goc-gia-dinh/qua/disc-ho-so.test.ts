/** [GGD-HOSO-*] Hồ sơ Robot: nội dung đổi theo điểm chấm THẬT, không in trùng, tệp ảnh tải về vẽ đủ mọi câu, không mang tên tệp có dữ liệu của con. */
import { describe, expect, it } from "vitest";
import { chuCuaKhoi, trangGioiThieuChung, trangHoSoCuaCon, type TrangHoSo } from "./disc-ho-so";
import { boTri, RONG_ANH_HO_SO, TRAN_DIEM_ANH, tiLeAnToan } from "./disc-ho-so-anh";
import { DANG_MAU, DANG_QUET, ketQuaMau, LUA_MAU, type DangMau } from "./disc-ho-so.mau";
import { BO_QUA_DISC } from "./disc";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import type { ButVe } from "./disc-ve";
import { TEN_TEP_GIOI_THIEU, TEN_TEP_HO_SO } from "@/components/public/goc-gia-dinh/qua/disc/tai-ho-so";

const CO_KET_QUA = DANG_MAU.filter((d) => d !== "chua-du");
const RAO = "CÂU-KHÔNG-CHẨN-ĐOÁN-DÙNG-TRONG-TEST";

function hoSo(d: DangMau) {
  const kq = ketQuaMau(d);
  const k = kq.hocSinh;
  if (!k.ok) throw new Error(`${d} phải chấm được`);
  return { kq, k, trang: trangHoSoCuaCon(kq, k, "", RAO) };
}
const chuCua = (t: readonly TrangHoSo[]) => t.flatMap((p) => p.khoi.flatMap(chuCuaKhoi));
const gon = (s: string) => s.replace(/\s+/g, "");

type Duoc = Extract<ReturnType<typeof ketQuaMau>["hocSinh"], { ok: true }>;
const chuTrong = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const cauCua = (doan: string) => doan.split(/(?<=[.!?…])\s+/).filter((c) => c.trim());
const phan1 = (k: Duoc) => [k.trongNhuTheNao, k.diemManh, k.choCanDeY, ...(k.pha ? [k.pha.than] : [])];
/** Tỉ lệ chữ của câu nằm trong một cụm n chữ liền nhau cũng có ở phần 1. */
function tiLeCum(cau: string, nguon: readonly string[], n: number): number {
  const trongNguon = nguon.map((d) => ` ${chuTrong(d).join(" ")} `);
  const a = chuTrong(cau);
  const co = new Set<number>();
  for (let i = 0; i + n <= a.length; i++) {
    if (trongNguon.some((d) => d.includes(` ${a.slice(i, i + n).join(" ")} `))) for (let j = i; j < i + n; j++) co.add(j);
  }
  return co.size / (a.length || 1);
}
const chepBaChu = (c: string, p1: readonly string[]) => tiLeCum(c, p1, 3) >= 0.4;
/** Thước đo thẻ: quá nửa chữ nằm trong cụm HAI chữ, hoặc từ 40% trong cụm BA chữ. */
const chepCum = (c: string, p1: readonly string[]) => tiLeCum(c, p1, 2) >= 0.5 || chepBaChu(c, p1);
/** Thẻ chỉ ghi điểm (viết ĐỘC LẬP với mã đang thử): đồng điểm thấp nhất, hoặc đoạn thế mạnh của xu hướng dưới giữa thang. */
const chiGhiDiem = (k: Duoc, l: Duoc["bonNhom"][number]) => {
  const ds = k.bonNhom.map((x) => k.diem[x.ma]);
  const diem = k.diem[l.ma];
  return (diem === Math.min(...ds) && ds.filter((d) => d === diem).length > 1) || (l.viTri !== "nheNhat" && diem < 50);
};

/** Context giả: đo chữ theo cỡ chữ để ngắt dòng như thật. */
function butDo() {
  const but = { font: "", measureText: (s: string) => ({ width: s.length * Number(/(\d+)px/.exec(but.font)?.[1] ?? 30) * 0.52 }) } as unknown as ButVe;
  return but;
}

describe("[GGD-HOSO-01] chín dạng kết quả là kết quả THẬT của engine", () => {
  it.each(DANG_MAU)("%s", (d) => {
    const k = ketQuaMau(d).hocSinh;
    if (d === "chua-du") return expect(k.ok).toBe(false);
    if (!k.ok) throw new Error("phải chấm được");
    const [kieu, chu] = d.split("-");
    expect(k.loai).toBe(kieu);
    expect(k.noiBat.map((n) => n.ma).join("")).toBe(chu ?? "");
  });
});

describe("[GGD-HOSO-02] số trang khớp lời hứa", () => {
  it.each(CO_KET_QUA)("%s: 4 trang khi engine đưa lời khuyên, 3 trang khi phổ đều", (d) => {
    const { k, trang } = hoSo(d);
    expect(trang).toHaveLength(k.loiKhuyen ? 4 : 3);
    expect(BO_QUA_DISC.mon[0]!.quyMo).toBe("Hồ sơ riêng 3–4 trang A4 theo kết quả");
  });
  it("bản giới thiệu chung đúng 1 trang và nói rõ không phải kết quả của con", () => {
    for (const r of hoSoRobotChung()) {
      const t = trangGioiThieuChung(r);
      expect(t).toHaveLength(1);
      expect(chuCua(t).join(" ")).toContain("KHÔNG phải kết quả của con");
    }
  });
});

describe("[GGD-HOSO-03] hồ sơ in đủ chữ diễn giải màn kết quả đã hiện (trừ phần cố ý bớt vì nhắc lại phần 1), không in đoạn nào hai lần", () => {
  it.each(CO_KET_QUA)("%s", (d) => {
    const { kq, k, trang } = hoSo(d);
    const chu = chuCua(trang).join("\n");
    const can = [k.cauRao, RAO, k.trongNhuTheNao, k.diemManh, k.choCanDeY, ...k.cauHoiToiNay, ...k.canhBao, ...(k.pha ? [k.pha.than] : [])];
    const dau = k.loai === "deu" ? undefined : k.noiBat[0]!.ma;
    for (const l of k.bonNhom) {
      // thẻ xu hướng đứng đầu KHÔNG in (xem [GGD-HOSO-07]); thẻ khác in nguyên, trừ thẻ chỉ ghi điểm ([GGD-HOSO-DIEM])
      if (l.ma !== dau && !chiGhiDiem(k, l)) can.push(l.than, ...(l.choCanDeY ? [l.choCanDeY] : []));
      if (k.noiBat.some((n) => n.ma === l.ma)) can.push(...cauCua(l.bieuHien).filter((c) => !chepBaChu(c, phan1(k))));
    }
    if (k.loiKhuyen) {
      const lk = k.loiKhuyen;
      can.push(lk.noiTheNao, lk.khiCangThang, lk.boMeChinh, lk.kyNangThem, lk.cungHocTheNao, lk.motViecToiNay, ...lk.cauNenNoi, ...lk.cauNenTranh);
    }
    for (const v of kq.ghepDoi?.choVenh ?? []) can.push(v.choBoMe, v.thoaThuan);
    for (const c of can) expect(chu, c.slice(0, 50)).toContain(c);

    const doanDai = trang.flatMap((p) => p.khoi.flatMap((x) => (x.k === "doan" ? [x.chu] : x.k === "nhom" ? [...x.doan] : []))).filter((c) => c.length > 60);
    expect(doanDai.filter((c, i) => doanDai.indexOf(c) !== i)).toEqual([]);
  });
  it("trang đồng hành nói rõ lời khuyên bám theo xu hướng ĐỨNG ĐẦU — hai dạng pha đảo ngôi đọc khác nhau", () => {
    const a = hoSo("pha-DI");
    const b = hoSo("pha-ID");
    expect(chuCua(a.trang).join(" ")).toContain(`xu hướng đứng đầu bảng của lượt làm này: ${a.k.noiBat[0]!.ten}`);
    expect(chuCua(b.trang).join(" ")).toContain(`xu hướng đứng đầu bảng của lượt làm này: ${b.k.noiBat[0]!.ten}`);
    expect(a.k.noiBat[0]!.ma).not.toBe(b.k.noiBat[0]!.ma);
    expect(a.k.loiKhuyen!.noiTheNao).not.toBe(b.k.loiKhuyen!.noiTheNao);
  });
  it("bốn xu hướng xếp theo điểm của lượt làm, cao trước", () => {
    for (const d of CO_KET_QUA) {
      const { k, trang } = hoSo(d);
      const diem = trang.flatMap((p) => p.khoi.flatMap((x) => (x.k === "nhom" ? [k.diem[x.ma]] : [])));
      expect(diem, d).toEqual([...diem].sort((x, y) => y - x));
    }
  });
});

describe("[GGD-HOSO-04] nội dung ĐỔI theo điểm chấm, không chỉ đổi tên Robot", () => {
  const MOT = ["don-D", "don-I", "don-S", "don-C"] as const;
  const CAP = MOT.flatMap((a, i) => MOT.slice(i + 1).map((b) => [a, b] as const));
  it.each(CAP)("%s và %s: phần diễn giải, lời khuyên và câu hỏi khác nhau hoàn toàn", (a, b) => {
    const x = hoSo(a).k;
    const y = hoSo(b).k;
    expect(x.trongNhuTheNao).not.toBe(y.trongNhuTheNao);
    expect(x.diemManh).not.toBe(y.diemManh);
    expect(x.choCanDeY).not.toBe(y.choCanDeY);
    expect(x.cauHoiToiNay.filter((c) => y.cauHoiToiNay.includes(c))).toEqual([]);
    for (const khoa of Object.keys(x.loiKhuyen!) as (keyof NonNullable<typeof x.loiKhuyen>)[]) {
      expect(JSON.stringify(x.loiKhuyen![khoa]), khoa).not.toBe(JSON.stringify(y.loiKhuyen![khoa]));
    }
  });
});

describe("[GGD-HOSO-05] tệp ảnh tải về vẽ ĐỦ mọi câu của hồ sơ", () => {
  it.each(CO_KET_QUA)("%s", (d) => {
    const { trang } = hoSo(d);
    const { lenh, cao } = boTri(butDo(), trang);
    const daVe = gon(lenh.flatMap((l) => (l.t === "chu" ? [l.chu] : [])).join(""));
    for (const c of chuCua(trang)) expect(daVe, c.slice(0, 50)).toContain(gon(c));
    // mọi lệnh nằm trong ảnh, và canvas sau khi thu nhỏ không vượt trần diện tích
    for (const l of lenh) expect(l.y).toBeLessThan(cao);
    const t = tiLeAnToan(cao);
    expect(Math.floor(RONG_ANH_HO_SO * t) * Math.floor(cao * t)).toBeLessThanOrEqual(TRAN_DIEM_ANH);
    expect(t).toBeGreaterThan(0.75);
  });
  it("tên tệp cố định: không tên con, không tên Robot, không kết quả", () => {
    for (const ten of [TEN_TEP_HO_SO, TEN_TEP_GIOI_THIEU]) {
      expect(ten).toMatch(/^[a-z-]+\.png$/);
      expect(ten).not.toMatch(/-(d|i|s|c)-|xung-phong|ke-chuyen|giu-nhip|ti-mi/);
    }
  });
});

/** Hai đoạn «gần như một»: tỉ lệ từ chung trên hợp hai tập từ. So câu y hệt sẽ KHÔNG bắt được bản chép đổi vài chữ. */
const giong = (a: string, b: string) => {
  const A = new Set(chuTrong(a));
  const B = new Set(chuTrong(b));
  const chung = [...A].filter((w) => B.has(w)).length;
  return chung / (A.size + B.size - chung);
};

describe("[GGD-HOSO-06] không đoạn nào trong một hồ sơ gần như chép lại đoạn khác; thẻ chỉ ghi điểm không lọt câu engine", () => {
  it.each(CO_KET_QUA)("%s", (d) => {
    const { k, trang } = hoSo(d);
    const doan = trang.flatMap((p) => p.khoi.flatMap((x) => (x.k === "doan" ? [x.chu] : x.k === "nhom" ? [...x.doan] : []))).filter((c) => c.length > 60);
    const cap = doan.flatMap((a, i) => doan.slice(i + 1).filter((b) => giong(a, b) >= 0.6).map((b) => [a.slice(0, 60), b.slice(0, 60)]));
    expect(cap).toEqual([]);
    for (const l of k.bonNhom) if (chiGhiDiem(k, l)) expect(chuCua(trang).join("\n")).not.toContain(l.than);
  });
});

/**
 * Câu của thẻ CÒN IN mà thước cụm đánh dấu, đã đọc bằng mắt. Câu mới vượt ngưỡng ⇒ ĐỎ: phải đọc rồi mới được thêm.
 * (Thước chỉ thấy chữ chép lại; cùng ý khác chữ được liệt kê cho chuyên môn trong `01-dien-giai-disc.md`.)
 */
const DA_BIET: readonly string[] = [
  // Cả hai nằm ở thẻ xu hướng ĐỨNG NHÌ của dạng pha và đúng là nhắc lại phần 1 («cần thời gian để quen với cái mới», «thấy bị soi»).
  // Giữ nguyên: bỏ câu giữa đoạn làm câu «Con cũng…» mồ côi; bỏ cả thẻ thì mất chủ yếu là chữ mới. Chờ chuyên môn.
  "Con cũng có thể vô tình làm người xung quanh thấy mình đang bị soi.",
  "Con cũng cần thêm thời gian để quen với thay đổi, nên bị giục là càng chậm.",
];

type LuotQuet = { khoa: string; k: Duoc; trang: TrangHoSo[] };
const QUET: LuotQuet[] = LUA_MAU.flatMap((lua) =>
  DANG_QUET.map((d) => {
    const kq = ketQuaMau(d, lua.con);
    const k = kq.hocSinh;
    if (!k.ok) throw new Error(`${lua.ten} ${d} phải chấm được`);
    return { khoa: `${lua.ten} · ${d}`, k, trang: trangHoSoCuaCon(kq, k, "", RAO) };
  }),
);
const theCua = (trang: readonly TrangHoSo[]) => trang.flatMap((p) => p.khoi.flatMap((x) => (x.k === "nhom" ? [x] : [])));
const cauTheEngine = (l: Duoc["bonNhom"][number]) => [l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])].flatMap(cauCua);

describe("[GGD-HOSO-07] phần 2 không in lại ý phần 1 — quét 4 một-nhóm-trội, 12 thứ tự pha, phổ đều × ba lứa tuổi", () => {
  it("phạm vi thật đã quét: bộ lớp 3 (thang 3 mức) không ra dạng pha ⇒ pha chỉ được kiểm ở mầm non và lớp 8", () => {
    const dem = Object.fromEntries(LUA_MAU.map((lua) => {
      const ds = QUET.filter((q) => q.khoa.startsWith(lua.ten));
      return [lua.ten, ["don", "pha", "deu"].map((l) => ds.filter((q) => q.k.loai === l).length)];
    }));
    expect(dem).toEqual({ "mầm non (4 tuổi)": [4, 12, 1], "lớp 3 (9 tuổi)": [16, 0, 1], "lớp 8 (14 tuổi)": [4, 12, 1] });
  });

  it("có xu hướng đứng đầu ⇒ KHÔNG có thẻ của nó và không câu nào của thẻ đó ở phần 2; phổ đều ⇒ đủ bốn thẻ", () => {
    for (const { khoa, k, trang } of QUET) {
      const ma = theCua(trang).map((x) => x.ma);
      if (k.loai === "deu") {
        expect(ma, khoa).toHaveLength(4);
        continue;
      }
      const dau = k.noiBat[0]!.ma;
      expect(ma, khoa).toHaveLength(3);
      expect(ma, khoa).not.toContain(dau);
      const phan2 = chuCua([trang[1]!]).join("\n");
      for (const c of cauTheEngine(k.bonNhom.find((l) => l.ma === dau)!)) expect(phan2, `${khoa}: ${c.slice(0, 50)}`).not.toContain(c);
      // pha: xu hướng đứng nhì vẫn có thẻ nguyên
      if (k.loai === "pha") for (const c of cauTheEngine(k.bonNhom.find((l) => l.ma === k.noiBat[1]!.ma)!)) expect(phan2, khoa).toContain(c);
    }
  });

  it("«Tình huống gần gũi»: không câu nào chép cụm ba chữ của phần 1", () => {
    for (const { khoa, k, trang } of QUET) {
      const the = trang[1]!.khoi.flatMap((x) => (x.k === "doan" ? cauCua(x.chu) : []));
      expect(the.filter((c) => chepBaChu(c, phan1(k))), khoa).toEqual([]);
    }
  });

  it("thẻ còn in: không thẻ nào quá nửa số câu chép cụm; câu bị đánh dấu đúng bằng danh sách đã đọc", () => {
    const thay = new Set<string>();
    for (const { khoa, k, trang } of QUET) {
      for (const the of theCua(trang)) {
        const cau = the.doan.flatMap(cauCua);
        const co = cau.filter((c) => chepCum(c, phan1(k)));
        expect(co.length * 2, `${khoa} thẻ ${the.ma}`).toBeLessThan(cau.length + (co.length ? 0 : 1));
        for (const c of co) thay.add(c.replace(/Bé/g, "Con").replace(/bé/g, "con"));
      }
    }
    expect([...thay].sort()).toEqual([...DA_BIET].sort());
  });

  it("không còn dòng chờ chỗ «đã nói ở phần 1: xem …»", () => {
    for (const { khoa, trang } of QUET) expect(chuCua(trang).join("\n"), khoa).not.toMatch(/đã nói ở phần 1: xem/);
  });

  it("đối chứng — thước PHẢI bắt được các bản chép đã thấy trên tệp thật", () => {
    const lop8 = (d: string) => QUET.find((q) => q.khoa === `lớp 8 (14 tuổi) · ${d}`)!.k;
    const D = lop8("don-D");
    const theD = cauTheEngine(D.bonNhom.find((l) => l.ma === "D")!);
    expect(theD.filter((c) => chepCum(c, phan1(D))).length * 2).toBeGreaterThanOrEqual(theD.length);
    const S = lop8("don-S");
    const theS = S.bonNhom.find((l) => l.ma === "S")!;
    expect(chepCum(cauCua(theS.choCanDeY!)[0]!, phan1(S))).toBe(true);
    const chep = cauCua(theS.bieuHien).filter((c) => chepBaChu(c, phan1(S)));
    expect(chep.join(" ")).toContain("Thay đổi đột ngột");
  });
});
