/**
 * So hai báo cáo của CÙNG một người (Hotfix 29/12/2026, FIX-05). THUẦN: chỉ đặt hai con số cạnh nhau, không khen chê, không suy ra xu hướng từ một lần đo.
 * Số nào một trong hai lần không có thì KHÔNG so.
 */
import type { BaoCaoSucKhoe, ChiSoBaoCao } from "./tao-bao-cao";

export type DongSoSanh = { ma: ChiSoBaoCao["ma"]; ten: string; truoc: string; nay: string; doi: boolean };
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
      return t ? [{ ma: c.ma, ten: c.ten, truoc: chu(t), nay: chu(c), doi: chu(t) !== chu(c) }] : [];
    }),
    hetChuY: conDuLieu ? truoc.chuY.filter((d) => !ma(nay).has(d.ma)).map((d) => d.tieuDe) : [],
    chuYMoi: nay.chuY.filter((d) => !ma(truoc).has(d.ma)).map((d) => d.tieuDe),
  };
}
