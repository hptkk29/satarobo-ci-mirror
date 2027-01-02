import "server-only";
/**
 * GỢI Ý KHÁM PHÁ TIẾP và KẾ HOẠCH TUẦN (doc 07). Đọc từ trạng thái THẬT: ai đã làm bài, cặp nào đã xem, việc nào đã đưa vào kế hoạch, gợi ý nào ba mẹ
 * đã ẩn. Tối đa ba, cái đầu là chính. Hết điều đáng gợi ý thì trả rỗng, không lấp cho đủ.
 */
import type { CapVM, GoiYVM, KeHoachTuanVM, NguoiVM, VaiThieu } from "./kieu";
import { giuaCau } from "./ghep";
import { KHIA } from "./noi-dung";

/** Dấu vết lưu theo sổ gia đình. */
export type DauVet = {
  /** Khoá cặp đã mở, và `haicon:<khoá cặp>`. */
  readonly daXem: ReadonlySet<string>;
  /** Mã gợi ý ba mẹ đã ẩn. */
  readonly daAn: ReadonlySet<string>;
  /** Khoá cặp đang có trong kế hoạch tuần. */
  readonly keHoach: ReadonlySet<string>;
};

export type NguoiTrongNha = NguoiVM & { readonly vai: string; /** Đã có kết quả, mới hay cũ. */ readonly daLam: boolean; /** Có kết quả nhưng chưa đủ để phân tích sâu. */ readonly cu?: boolean; /** Đã làm, chưa xác định được xu hướng nổi trội. */ readonly chuaRo?: boolean };

const chinh = (c: CapVM) => c.khia.find((d) => d.khia === c.chinh)?.canh ?? null;
const canhKhac = (c: CapVM) => (chinh(c)?.giong === false ? chinh(c) : (c.thuTu.map((k) => c.khia.find((d) => d.khia === k)?.canh).find((x) => x && !x.giong) ?? null));

export function dungGoiY(nha: readonly NguoiTrongNha[], cap: readonly CapVM[], dv: DauVet): GoiYVM[] {
  const co = nha.filter((n) => n.daLam && !n.cu && !n.chuaRo);
  const con = co.filter((n) => n.laTre);
  const lon = co.filter((n) => !n.laTre);
  const ra: { d: number; g: GoiYVM }[] = [];
  const them = (d: number, g: GoiYVM) => {
    if (!dv.daAn.has(g.ma)) ra.push({ d, g });
  };

  // 1. Người còn thiếu: người đã có trong sổ mà chưa làm, rồi tới bố / mẹ chưa có trong sổ.
  const thieu: { id: string | null; vai: VaiThieu | null; ten: string; laTre: boolean; khoa: string }[] = nha.filter((n) => !n.daLam).map((n) => ({ id: n.id, vai: null, ten: n.ten, laTre: n.laTre, khoa: n.id }));
  for (const [vai, ten] of [["me", "Mẹ"], ["bo", "Bố"]] as const) if (!nha.some((n) => n.vai === vai)) thieu.push({ id: null, vai, ten, laTre: false, khoa: `vai-${vai}` });
  const conThieu = thieu.filter((t) => !dv.daAn.has(`them:${t.khoa}`));
  thieu.forEach((t, i) => {
    const voi = t.laTre ? (lon[0] ?? con[0] ?? null) : (con[0] ?? lon[0] ?? null);
    const g = giuaCau(t.ten);
    const tieuDe = !voi ? `Bắt đầu từ phần của ${g}` : t.laTre ? `${voi.ten} và ${g} khác nhau ở đâu?` : con.length > 1 ? `${t.ten} và các con khác nhau ở đâu?` : `${t.ten} và ${giuaCau(voi.ten)} khác nhau ở đâu?`;
    them((con.length <= 1 ? 100 : 70) - i, { loai: "lam-bai", ma: `them:${t.khoa}`, tieuDe, phu: t.laTre ? `Trả lời xong là xem được ngay.` : `${t.ten} trả lời xong là xem được ngay.`, nut: `Bắt đầu phần của ${g}`, nhan: `${t.ten} chưa có hồ sơ`, nguoi: { id: t.id, vai: t.vai, ten: t.ten, laTre: t.laTre }, voi });
  });

  // Đã có kết quả cũ: mời cập nhật từng người một, sau người chưa làm. Kết quả cũ vẫn mở được.
  const cu = nha.find((n) => n.daLam && n.cu && !dv.daAn.has(`capnhat:${n.id}`));
  if (cu) {
    const g = giuaCau(cu.ten);
    them(65, { loai: "lam-bai", ma: `capnhat:${cu.id}`, tieuDe: "Cập nhật DISC để khám phá thêm", phu: `Kết quả của ${g} vẫn giữ nguyên. Trả lời 16 câu mới là so được từng khía cạnh.`, nut: `Cập nhật phần của ${g}`, nhan: `${cu.ten} đã có kết quả`, nguoi: { id: cu.id, vai: null, ten: cu.ten, laTre: cu.laTre }, voi: null, daCo: true });
  }

  // Chưa rõ xu hướng: chỉ là một lời mời, đứng sau mọi việc khác và không nói là thiếu.
  const ro = nha.find((n) => n.chuaRo && !dv.daAn.has(`danhgialai:${n.id}`));
  if (ro) {
    const g = giuaCau(ro.ten);
    them(40, { loai: "lam-bai", ma: `danhgialai:${ro.id}`, tieuDe: `Trả lời thêm về ${g} khi tiện`, phu: "Lần trước câu trả lời chưa nghiêng rõ. Không bắt buộc, kết quả đã lưu vẫn giữ nguyên.", nut: `Đánh giá lại phần của ${g}`, nhan: `${ro.ten} chưa rõ xu hướng`, nguoi: { id: ro.id, vai: null, ten: ro.ten, laTre: ro.laTre }, voi: null, daCo: true });
  }

  // 2. Hai con cần hai cách.
  for (const c of cap.filter((x) => x.loai === "hai-con")) {
    const ma = `haicon:${c.khoa}`;
    const d = canhKhac(c);
    if (!d || dv.daXem.has(ma)) continue;
    them(conThieu.length === 0 ? 75 : 90, { loai: "hai-con", ma, tieuDe: `Vì sao ${giuaCau(c.a.ten)} và ${giuaCau(c.b.ten)} cần hai cách?`, phu: `${KHIA[d.khia].khi}, mỗi con cần nghe một kiểu.`, nut: "Xem cách nói với từng con", nhan: d.ten, cap: c.khoa, a: c.a, b: c.b, khia: d.khia });
    break;
  }

  // 3. Cặp chưa xem, khác nhau trước.
  const chua = cap
    .filter((c) => c.chinh && c.loai !== "hai-con" && !dv.daXem.has(c.khoa))
    .map((c) => ({ c, d: chinh(c)! }))
    .sort((p, q) => Number(p.d.giong) - Number(q.d.giong))[0];
  if (chua) them(conThieu.length === 0 ? 80 : 50, { loai: "cap", ma: `cap:${chua.c.khoa}`, tieuDe: chua.d.viDu, phu: "Xem mỗi người có thể đang nghĩ gì.", nut: `Xem ${giuaCau(chua.c.a.ten)} và ${giuaCau(chua.c.b.ten)}`, nhan: chua.d.ten, cap: chua.c.khoa, a: chua.c.a, b: chua.c.b, khia: chua.d.khia });

  // 4. Hoạt động chung cho cặp đã xem mà chưa có trong kế hoạch.
  cap
    .filter((c) => c.chinh && dv.daXem.has(c.khoa) && !dv.keHoach.has(c.khoa))
    .sort((p, q) => Number(q.loai === "lon-con") - Number(p.loai === "lon-con"))
    .slice(0, 2)
    .forEach((c, i) => {
      const d = chinh(c)!;
      them(60 - i, { loai: "hoat-dong", ma: `hd:${c.khoa}`, tieuDe: d.hoatDong.ten, phu: d.hoatDong.cach, nut: "Đưa vào cuối tuần này", nhan: "Hoạt động chung", cap: c.khoa, a: c.a, b: c.b, khia: d.khia });
    });

  return ra.sort((p, q) => q.d - p.d).slice(0, 3).map((x) => x.g);
}


/** Ba chặng của một cặp: tối nay · giữa tuần · cuối tuần. */
export function dungKeHoachTuan(c: CapVM): KeHoachTuanVM | null {
  const d = chinh(c);
  if (!d) return null;
  const noi = d.aiNoi === c.b.id ? c.b : c.a;
  return {
    cap: c.khoa, a: c.a, b: c.b,
    chang: [
      { ma: `${c.khoa}:0`, luc: "Tối nay", ai: [noi], chu: d.thuNoi, phu: null, laCauNoi: true },
      { ma: `${c.khoa}:1`, luc: "Giữa tuần", ai: [c.a], chu: d.viecA, phu: null, laCauNoi: false },
      { ma: `${c.khoa}:2`, luc: "Cuối tuần", ai: [c.a, c.b], chu: d.hoatDong.ten, phu: d.hoatDong.cach, laCauNoi: false },
    ],
  };
}
