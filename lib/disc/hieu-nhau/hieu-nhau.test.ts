import { describe, expect, it } from "vitest";

import { bocDe } from "@/lib/disc/ngan-hang/boc-de";
import { thangCua } from "@/lib/disc/ngan-hang/nap";
import { cauRutGon, engineThat } from "@/lib/disc/engine-that";
import type { MaBoDe, VaiGiaDinh } from "@/lib/disc/so-gia-dinh/kieu";

import { dungCap, dungChanDung, dungNguoi, khoaCap, moiCap, type Nguoi } from "./ghep";
import { dungGoiY, dungKeHoachTuan, type DauVet } from "./goi-y";
import { docChungCu, docKhia, rutChungCu } from "./khia-canh";
import { THU_TU_KHIA } from "./noi-dung";
import { dungTinhHuong } from "./tinh-huong";

const moiChuoi = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(moiChuoi) : []);

let hat = 7;
const rnd = () => ((hat = (hat * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const BO: Record<string, MaBoDe[]> = { tre: ["MN", "TH", "THCS", "QS"], lon: ["PH"] };

function nguoi(id: string, ten: string, vaiTro: VaiGiaDinh, boDe: MaBoDe, chon: (ma: string, i: number) => number, them: { lop?: string; bac?: "goc" | "nh" } = {}): Nguoi {
  const ds = them.bac === "nh" ? bocDe({ boDe, daThay: [], hat: `${id}${hat}` }).maCau : [...cauRutGon(boDe)];
  const tl = Object.fromEntries(ds.map((m, i) => [m, chon(m, i)]));
  return dungNguoi({ id, ten, vaiTro, laTre: vaiTro === "con", tuoi: null, lop: them.lop ?? null, boDe, chungCu: rutChungCu(boDe, tl) });
}
const mucNgauNhien = (boDe: MaBoDe) => () => 1 + Math.floor(rnd() * thangCua(boDe).mucToiDa);
const giua = (boDe: MaBoDe) => () => (thangCua(boDe).mucToiDa + 1) / 2;

describe("[HN] từ câu trả lời đến khía cạnh", () => {
  it("[HN-01] mỗi khía cạnh có hai câu, đều thuộc bộ 16 câu (riêng THCS thiếu đúng một ô); chỉ giữ tối đa 10 câu", () => {
    for (const boDe of ["MN", "TH", "THCS", "PH", "QS"] as const) {
      const r16 = Object.fromEntries([...cauRutGon(boDe)].map((m) => [m, 1]));
      expect(Object.keys(rutChungCu(boDe, r16)), boDe).toHaveLength(boDe === "THCS" ? 9 : 10);
    }
  });
  it("[HN-02] chọn mức giữa ở mọi câu ⇒ không khía cạnh nào nghiêng, không nhận định nào", () => {
    const n = nguoi("a", "Bé", "con", "TH", giua("TH"));
    expect(THU_TU_KHIA.map((k) => n.doc[k].p)).toEqual([null, null, null, null, null]);
    const c = dungChanDung(n, null);
    expect([c.net, c.manh, c.hoTro]).toEqual([[], [], []]);
    expect(c.muc.every((m) => !m.ro)).toBe(true);
  });
  it("[HN-03] đổi chiều trả lời thì đổi phía", () => {
    const co = rutChungCu("TH", { "TH-C2": 3, "TH-C5": 1 });
    const kh = rutChungCu("TH", { "TH-C2": 1, "TH-C5": 3 });
    expect(docKhia("TH", co, "lam").p).toBe("R");
    expect(docKhia("TH", kh, "lam").p).toBe("L");
    expect(docKhia("TH", rutChungCu("TH", { "TH-C2": 3, "TH-C5": 3 }), "lam").p).toBeNull();
  });
  it("[HN-04] câu của ngân hàng cho cùng phía với câu gốc của ô; nhãn dùng chữ chung, không nói về một việc chưa hỏi", () => {
    const de = bocDe({ boDe: "TH", daThay: [...cauRutGon("TH")], hat: "x" });
    const tl = Object.fromEntries(de.maCau.map((m) => [m, m.startsWith("TH-C2") ? 3 : m.startsWith("TH-C5") ? 1 : 2]));
    const d = docKhia("TH", rutChungCu("TH", tl), "lam");
    expect(d.p).toBe("R");
    expect(d.canCu[0]!.nhan).toBe("Làm kỹ");
    expect(d.canCu[0]!.cau).not.toBe("Em soát lại bài trước khi nộp");
  });
  it("[HN-05] đọc cột JSON: câu lạ, sai bộ, mức ngoài thang bị bỏ; rỗng ⇒ null", () => {
    expect(docChungCu("TH", { "TH-C2": { m: "TH-C2", v: 3 }, "TH-C5": { m: "PH-C6", v: 1 }, "TH-D1": { m: "TH-D1", v: 9 }, x: 1 })).toEqual({ "TH-C2": { m: "TH-C2", v: 3 } });
    for (const x of [null, [], "a", {}, { "TH-C2": null }]) expect(docChungCu("TH", x)).toBeNull();
  });
});

describe("[HN-CN] cá nhân hoá thật", () => {
  it("[HN-CN-01] cùng nhóm DISC nổi bật, khác câu trả lời ⇒ báo cáo khác nhau", () => {
    const base = Object.fromEntries([...cauRutGon("TH")].map((m) => [m, m.endsWith("5") ? 3 : 1]));
    const sKy = { ...base, "TH-S1": 3, "TH-S2": 3, "TH-S3": 3, "TH-S5": 1, "TH-C2": 3, "TH-C5": 1, "TH-I5": 1 };
    const sBan = { ...base, "TH-S1": 3, "TH-S2": 3, "TH-S3": 3, "TH-S5": 1, "TH-D5": 1, "TH-D1": 3 };
    for (const t of [sKy, sBan]) {
      const r = engineThat.cham("TH", t);
      expect(r.ok && r.ketQua.xepHang?.[0]).toBe("S");
    }
    const [x, y] = [sKy, sBan].map((t) => dungChanDung(dungNguoi({ id: "b", ten: "Bé", vaiTro: "con", laTre: true, tuoi: null, lop: "4", boDe: "TH", chungCu: rutChungCu("TH", t) }), null));
    expect(x!.manh).not.toEqual(y!.manh);
    expect(x!.muc).not.toEqual(y!.muc);
  });
});

describe("[HN-CAP] ghép cặp", () => {
  it("[HN-CAP-01] 800 nhà ngẫu nhiên: mọi câu điền đủ, không tên mẫu, không phần trăm; hai chiều luôn khác nhau; căn cứ có thật", () => {
    const xau = /\{|\}|undefined|NaN|\bLan\b|\bMinh\b|%|hợp nhau| {2}/;
    let soCanh = 0;
    for (let i = 0; i < 800; i++) {
      const bac = i % 2 ? "nh" : "goc";
      const vai: VaiGiaDinh[] = ["me", "bo", i % 5 ? "con" : "ba", "con"];
      const ten = ["Mẹ", "Bố", i % 5 ? "Bé 1" : "Bà", "Bé 2"];
      const nha = vai.map((v, j) => {
        const bo = v === "con" ? BO.tre![Math.floor(rnd() * 4)]! : "PH";
        return nguoi(`n${j}`, ten[j]!, v, bo, mucNgauNhien(bo), { bac, ...(v === "con" ? { lop: { MN: "mam-non", TH: "4", THCS: "7", QS: "5", PH: "5" }[bo] } : {}) });
      });
      const cap = moiCap(nha);
      expect(cap).toHaveLength(6);
      const chu = moiChuoi([cap, nha.map((n) => dungChanDung(n, nha[0]!)), dungTinhHuong(nha, cap)]).join(" | ");
      if (xau.test(chu)) throw new Error(`nhà ${i}: ${xau.exec(chu)![0]} … ${chu.slice(Math.max(0, chu.search(xau) - 90), chu.search(xau) + 40)}`);
      for (const c of cap)
        for (const d of c.khia) {
          expect(d.canh === null).toBe(d.a === null || d.b === null);
          if (!d.canh) continue;
          soCanh++;
          expect(d.canh.viecA, `${c.loai} ${d.khia} ${d.a}${d.b}`).not.toBe(d.canh.viecB);
          expect(d.canh.viSao?.cau.length).toBeGreaterThan(3);
          expect(d.canh.thuNoi).not.toBe(d.canh.thuongNoi);
        }
    }
    expect(soCanh).toBeGreaterThan(6_000);
  }, 60_000);

  it("[HN-CAP-02] cùng một mẹ, hai con trả lời ngược nhau ⇒ câu «thử nói» khác nhau; thứ tự đưa vào không đổi kết quả", () => {
    const me = nguoi("m", "Mẹ", "me", "PH", (m, i) => (m.startsWith("PH-C") ? 5 : i % 2 ? 5 : 1));
    const c1 = nguoi("1", "Bé 1", "con", "TH", (m) => (m === "TH-C2" ? 3 : m === "TH-C5" ? 1 : 2), { lop: "4" });
    const c2 = nguoi("2", "Bé 2", "con", "TH", (m) => (m === "TH-C2" ? 1 : m === "TH-C5" ? 3 : 2), { lop: "4" });
    const lay = (c: Nguoi) => dungCap(me, c).khia.find((d) => d.khia === "lam")!.canh!;
    expect(lay(c1).thuNoi).not.toBe(lay(c2).thuNoi);
    expect(dungCap(c1, me)).toEqual(dungCap(me, c1));
    expect(khoaCap("m", "1")).toBe(khoaCap("1", "m"));
  });

  it("[HN-CAP-03] bài người lớn trả lời hộ không nói là con tự trả lời", () => {
    const me = nguoi("m", "Mẹ", "me", "PH", () => 5);
    const be = nguoi("b", "Bé", "con", "MN", (m) => (m === "MN-C5" ? 5 : m === "MN-C3" ? 1 : 3), { lop: "mam-non" });
    const v = dungCap(me, be).khia.find((d) => d.khia === "lam")!.canh!;
    expect(v.viSao!.dau).toBe("Ba mẹ trả lời về bé");
    expect(JSON.stringify(v)).not.toMatch(/vở|đáp số|bài/);
  });
});

describe("[HN-GY] gợi ý theo trạng thái thật", () => {
  const rong: DauVet = { daXem: new Set(), daAn: new Set(), keHoach: new Set() };
  const me = nguoi("m", "Mẹ", "me", "PH", (m, i) => (m.startsWith("PH-C") ? 5 : i % 2 ? 5 : 1));
  const c1 = nguoi("1", "Bé 1", "con", "TH", (m) => (m === "TH-C2" ? 3 : m === "TH-C5" ? 1 : 2), { lop: "4" });
  const c2 = nguoi("2", "Bé 2", "con", "TH", (m) => (m === "TH-C2" ? 1 : m === "TH-C5" ? 3 : 2), { lop: "4" });
  const nha = (...n: Nguoi[]) => n.map((x) => ({ id: x.id, ten: x.ten, laTre: x.laTre, vai: x.vaiTro as string, daLam: true }));

  it("[HN-GY-01] nhà mới có mẹ và một con: gợi ý chính là phần của bố, mở được thẳng bài", () => {
    const g = dungGoiY(nha(me, c1), moiCap([me, c1]), rong);
    expect(g[0]).toMatchObject({ loai: "lam-bai", ma: "them:vai-bo", nguoi: { id: null, vai: "bo", ten: "Bố" }, nut: "Bắt đầu phần của bố" });
    expect(g.length).toBeLessThanOrEqual(3);
  });
  it("[HN-GY-02] người đã có trong sổ mà chưa làm được nêu bằng id của họ; ẩn rồi thì không quay lại", () => {
    const bo = { id: "b", ten: "Bố", laTre: false, vai: "bo", daLam: false };
    const g = dungGoiY([...nha(me, c1), bo], moiCap([me, c1]), rong);
    expect(g[0]).toMatchObject({ ma: "them:b", nguoi: { id: "b" } });
    expect(dungGoiY([...nha(me, c1), bo], moiCap([me, c1]), { ...rong, daAn: new Set(["them:b"]) }).map((x) => x.ma)).not.toContain("them:b");
  });
  it("[HN-GY-03] có hai con khác nhau ⇒ gợi ý hai cách nói; xem hết, xếp hết, ẩn hết ⇒ rỗng", () => {
    const cap = moiCap([me, c1, c2]);
    expect(dungGoiY(nha(me, c1, c2), cap, rong).map((x) => x.loai)).toContain("hai-con");
    const khoa = cap.map((c) => c.khoa);
    const het: DauVet = { daXem: new Set([...khoa, ...khoa.map((k) => `haicon:${k}`)]), keHoach: new Set(khoa), daAn: new Set(["them:vai-bo"]) };
    expect(dungGoiY(nha(me, c1, c2), cap, het)).toEqual([]);
  });
  it("[HN-GY-04] nhà chưa ai làm bài: chỉ gợi ý bắt đầu, không có cặp nào", () => {
    expect(dungGoiY([{ id: "m", ten: "Mẹ", laTre: false, vai: "me", daLam: false }], [], rong).every((g) => g.loai === "lam-bai")).toBe(true);
  });
  it("[HN-GY-05] kế hoạch tuần có đúng ba chặng lấy từ cặp đó", () => {
    const c = dungCap(me, c1);
    const k = dungKeHoachTuan(c)!;
    expect(k.chang.map((x) => x.luc)).toEqual(["Tối nay", "Giữa tuần", "Cuối tuần"]);
    expect(k.chang[0]!.chu).toBe(c.khia.find((d) => d.khia === c.chinh)!.canh!.thuNoi);
  });
  it("[HN-TH-01] trợ lý: chưa có con ⇒ rỗng; một con ⇒ ba tình huống; hai con ⇒ bốn, và hai con nhận lời khác nhau", () => {
    expect(dungTinhHuong([me], [])).toEqual([]);
    expect(dungTinhHuong([me, c1], moiCap([me, c1]))).toHaveLength(3);
    const t = dungTinhHuong([me, c1, c2], moiCap([me, c1, c2]));
    expect(t).toHaveLength(4);
    const hoc = t.find((x) => x.ma === "khong-muon-hoc")!;
    expect(hoc.loi[0]!.noi).not.toBe(hoc.loi[1]!.noi);
  });
});
