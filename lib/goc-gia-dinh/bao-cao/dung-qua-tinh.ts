/**
 * Báo cáo «Mức dùng bộ quà» — phần tính THUẦN (Owner 24/12/2026: chỉ thông số lưu lượng, không thông tin khách).
 * Đơn vị đếm là MÁY (trình duyệt), không phải khách hay lead: một nhà mở bằng hai điện thoại là 2 máy; xoá cookie / quá 90 ngày là máy mới.
 * Khách chưa chọn cookie chỉ có mã tạm: mỗi lần tải trang là một «máy», nên số máy cao hơn thật và «hết cả bộ» thấp hơn thật. Khách từ chối không có dòng nào.
 */
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { MUC_DUNG_QUA } from "../muc-dung-qua";

export type DongDungQua = { deviceKey: string; giftSet: string; giftId: string; level: number; opens: number; partyId: string | null };
export type SoMay = { luotMo: number; mo: number; dung: number; xong: number };
export type SoBo = SoMay & { /** Máy đã xem hết MỌI món đang mở của bộ. */ caBo: number };
export type SoMon = SoMay & { id: string; ten: string };
export type SoBoQua = {
  nguon: NguonQua;
  /** Số máy của cả bộ: mở / dùng / xem hết ÍT NHẤT một món, và xem hết cả bộ. */
  bo: SoBo;
  mon: SoMon[];
  doiTac: (SoBo & { partyId: string })[];
  khongAff: SoBo;
};
export type MonCuaBo = Record<NguonQua, readonly { id: string; ten: string }[]>;

const rong = (): SoBo => ({ luotMo: 0, mo: 0, dung: 0, xong: 0, caBo: 0 });

export function tinhDungQua(dong: readonly DongDungQua[], monCuaBo: MonCuaBo): SoBoQua[] {
  return NGUON_QUA.map((nguon) => {
    const ds = dong.filter((d) => d.giftSet === nguon);
    const may = new Map<string, { luotMo: number; muc: number; xong: Set<string>; partyId: string | null }>();
    for (const d of ds) {
      const m = may.get(d.deviceKey) ?? { luotMo: 0, muc: 0, xong: new Set<string>(), partyId: null };
      m.luotMo += d.opens;
      m.muc = Math.max(m.muc, d.level);
      if (d.level >= MUC_DUNG_QUA.xong) m.xong.add(d.giftId);
      // Một máy có thể mở món đầu khi chưa bấm link aff nào ⇒ lấy đối tác từ dòng có đối tác.
      m.partyId ??= d.partyId;
      may.set(d.deviceKey, m);
    }
    const mon = monCuaBo[nguon];
    const bo = rong();
    const khongAff = rong();
    const doiTac = new Map<string, SoBo & { partyId: string }>();
    for (const m of may.values()) {
      if (m.partyId && !doiTac.has(m.partyId)) doiTac.set(m.partyId, { partyId: m.partyId, ...rong() });
      for (const s of [bo, m.partyId ? doiTac.get(m.partyId)! : khongAff]) {
        s.luotMo += m.luotMo;
        s.mo += 1;
        if (m.muc >= MUC_DUNG_QUA.dung) s.dung += 1;
        if (m.muc >= MUC_DUNG_QUA.xong) s.xong += 1;
        if (mon.length > 0 && mon.every((x) => m.xong.has(x.id))) s.caBo += 1;
      }
    }
    return {
      nguon,
      bo,
      khongAff,
      mon: mon.map((x) => {
        const cua = ds.filter((d) => d.giftId === x.id);
        return {
          id: x.id,
          ten: x.ten,
          luotMo: cua.reduce((t, d) => t + d.opens, 0),
          mo: cua.length,
          dung: cua.filter((d) => d.level >= MUC_DUNG_QUA.dung).length,
          xong: cua.filter((d) => d.level >= MUC_DUNG_QUA.xong).length,
        };
      }),
      doiTac: [...doiTac.values()].sort((a, b) => b.mo - a.mo || a.partyId.localeCompare(b.partyId)),
    };
  });
}
