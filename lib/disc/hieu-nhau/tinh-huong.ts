import "server-only";
/** TRỢ LÝ TÌNH HUỐNG: bốn chuyện thường gặp, trả lời theo đúng câu trả lời của từng con. Hàm thuần. */
import type { CapVM, LoiTinhHuong, NguoiVM, TinhHuongVM } from "./kieu";
import { dien, giuaCau, hoa, thayLonCon, type Nguoi } from "./ghep";
import { HOA_GIAI, HOA_GIAI_CHUNG, HOA_GIAI_TRANH, LOI_TINH_HUONG, TINH_HUONG } from "./noi-dung-them";

const mot = (n: Nguoi): NguoiVM => ({ id: n.id, ten: n.ten, laTre: n.laTre });
const thay = (l: LoiTinhHuong, t: Readonly<Record<string, string>>): LoiTinhHuong => ({ dang: hoa(dien(l.dang, t)), thu: hoa(dien(l.thu, t)), noi: hoa(dien(l.noi, t)), tranh: hoa(dien(l.tranh, t)) });

/** Chỉ trả tình huống có người để nói tới: chưa có con ⇒ rỗng, một con ⇒ không có «Hai con bất đồng». */
export function dungTinhHuong(nguoi: readonly Nguoi[], cap: readonly CapVM[]): TinhHuongVM[] {
  const con = nguoi.filter((n) => n.laTre);
  const lon = nguoi.find((n) => !n.laTre) ?? null;
  const tCon = (c: Nguoi) => (lon ? thayLonCon(lon, c) : { a: "ba mẹ", A: "Ba mẹ", ac: "người", b: giuaCau(c.ten), B: c.ten });
  if (con.length === 0) return [];

  const motCon = (["khong-muon-hoc", "ngai-chia-se", "kho-gop-y"] as const).map((ma): TinhHuongVM => {
    const th = LOI_TINH_HUONG[ma];
    return {
      ma,
      ten: TINH_HUONG[ma],
      loi: con.map((c) => {
        const k = th.khia.filter((x) => c.doc[x].p !== null).sort((x, y) => c.doc[y].ro - c.doc[x].ro)[0];
        const p = k ? c.doc[k].p : null;
        const l = (k && p ? th.loi[k]?.[p] : undefined) ?? th.chung;
        // Bé mầm non chưa có môn học.
        const be = c.boDe === "MN" && ma === "khong-muon-hoc" && k === "quyet" && p === "R" ? { ...l, noi: "Con tô màu trước hay đọc truyện trước?" } : c.boDe === "MN" && k === "lam" && ma === "khong-muon-hoc" ? { ...l, dang: p === "L" ? "{B} có thể thấy ngồi lâu quá." : l.dang, thu: p === "L" ? "Chia thành hai lượt ngắn, nghỉ ở giữa." : l.thu, noi: p === "L" ? "Mình tô một hình thôi, rồi nghỉ nhé." : "Tô xong hình này là đủ rồi con nhé." } : l;
        return { ...thay(be, tCon(c)), ve: [mot(c)], khia: k ?? null };
      }),
    };
  });

  const capCon = cap.filter((c) => c.loai === "hai-con");
  const haiCon: TinhHuongVM[] = capCon.length === 0 ? [] : [{
    ma: "hai-con",
    ten: TINH_HUONG["hai-con"],
    loi: capCon.map((c) => {
      const t = tCon(con.find((n) => n.id === c.a.id)!);
      const d = c.khia.find((x) => x.khia === c.chinh)?.canh;
      if (!d) return { ...thay(HOA_GIAI_CHUNG, t), ve: [c.a, c.b], khia: null };
      const g = HOA_GIAI[d.khia];
      const bo = (s: string) => s.replace(/[.!?]$/, "");
      const dang = d.nghiA === d.nghiB ? `Cả hai có thể nghĩ: «${bo(d.nghiA)}».` : `${c.a.ten} có thể nghĩ «${bo(d.nghiA)}», ${giuaCau(c.b.ten)} có thể nghĩ «${bo(d.nghiB)}».`;
      return { ...thay({ dang: "", thu: g.thu, noi: g.noi, tranh: HOA_GIAI_TRANH }, t), dang, ve: [c.a, c.b], khia: d.khia };
    }),
  }];
  return [motCon[0]!, motCon[1]!, ...haiCon, motCon[2]!];
}
