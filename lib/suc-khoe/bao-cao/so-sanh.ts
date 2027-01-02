/**
 * So hai báo cáo của CÙNG một người (Hotfix 29/12/2026, FIX-05). THUẦN: chỉ đặt hai con số cạnh nhau, không khen chê, không suy ra xu hướng từ một lần đo.
 * Số nào một trong hai lần không có thì KHÔNG so.
 */
import { chuCua, type MaCau, type TraLoiBaoCao } from "./cau-hoi";
import type { BaoCaoSucKhoe, ChiSoBaoCao } from "./tao-bao-cao";

/** `goiY` = gợi ý đổi theo: một việc làm được, không phải lời khen chê. */
export type DongSoSanh = { ma: ChiSoBaoCao["ma"] | MaCau; ten: string; truoc: string; nay: string; doi: boolean; goiY: string };
export type SoSanhBaoCao = { dong: DongSoSanh[]; /** Điều cần chú ý có ở lần trước, lần này không còn. */ hetChuY: string[]; chuYMoi: string[] };

export function soSanhBaoCao(truoc: BaoCaoSucKhoe, nay: BaoCaoSucKhoe): SoSanhBaoCao {
  const cu = new Map(truoc.chiSo.map((c) => [c.ma, c]));
  const chu = (c: ChiSoBaoCao) => `${c.giaTri} ${c.donVi}`.trim();
  const ma = (bc: BaoCaoSucKhoe) => new Set(bc.chuY.map((d) => d.ma));
  // Một điều chỉ «hết» khi lần này VẪN có câu trả lời để xét; bỏ trống câu đó thì không được nói là đã hết.
  const conDuLieu = nay.chiSo.length >= truoc.chiSo.length && truoc.chiSo.every((c) => nay.chiSo.some((x) => x.ma === c.ma));
  return {
    dong: nay.chiSo.flatMap((c) => {
      const t = cu.get(c.ma);
      const doi = !!t && chu(t) !== chu(c);
      return t ? [{ ma: c.ma, ten: c.ten, truoc: chu(t), nay: chu(c), doi, goiY: !doi && c.trangThai === "de-y" ? `Chưa đổi, thử bắt đầu nhỏ hơn. ${c.viec}` : c.viec }] : [];
    }),
    hetChuY: conDuLieu ? truoc.chuY.filter((d) => !ma(nay).has(d.ma)).map((d) => d.tieuDe) : [],
    chuYMoi: nay.chuY.filter((d) => !ma(truoc).has(d.ma)).map((d) => d.tieuDe),
  };
}

/** Mục hồ sơ ⇒ phần nào của báo cáo đã được tính lại. Chỉ nói điều quy tắc THẬT SỰ làm. */
const HO_SO: readonly (readonly [MaCau, string, string])[] = [
  ["diUng", "Dị ứng", "Đã lọc lại món. Vẫn đọc nhãn mỗi lần mua."],
  ["hanChe", "Cần tránh khi vận động", "Đã lọc lại môn vận động và việc cả nhà."],
  ["khongAn", "Không ăn", "Đã đổi lại bữa ăn."],
  ["thich", "Sở thích", "Đã chọn lại môn theo sở thích mới."],
  ["dungCu", "Đồ đang có", "Đã xét lại môn cần dụng cụ."],
  ["ranh", "Lúc rảnh", "Đã chọn lại việc cả nhà theo lịch này."],
];

/** Mục hồ sơ đổi giữa hai lần. Lần này bỏ trống thì không nói là đã đổi. */
export function soSanhHoSo(truoc: TraLoiBaoCao, nay: TraLoiBaoCao, tre: boolean): DongSoSanh[] {
  const chu = (tl: TraLoiBaoCao, id: MaCau) => (tl[id] ?? []).map((x) => chuCua(id, x, tre)).join(", ");
  return HO_SO.flatMap(([ma, ten, goiY]) => {
    const [a, b] = [chu(truoc, ma), chu(nay, ma)];
    return b && a !== b ? [{ ma, ten, truoc: a || "Chưa khai", nay: b, doi: true, goiY }] : [];
  });
}
