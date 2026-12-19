/**
 * BỘ GIẢI: tìm chương trình ÍT KHỐI NHẤT đưa Robot tới trạm. Duyệt theo lớp số khối (BFS có trọng số: lệnh đơn = 1,
 * khối lặp = 1 + số lệnh bên trong) trên trạng thái (ô, hướng). Dùng đúng hàm `buoc` của engine nên không có «luật thứ hai».
 * Pin không ảnh hưởng việc thắng nên không nằm trong khoá trạng thái (trừ khi đòi nhặt đủ pin).
 */
import { buoc, docBanDo, trangThaiDau, SO_LAN_LAP, THAN_LAP_TOI_DA, type BanDo, type ChuongTrinh, type Khoi, type Lenh, type ManChoi, type TrangThaiRobot } from "./engine";

const LENH: readonly Lenh[] = ["tien", "trai", "phai"];

function thanLap(): Lenh[][] {
  let lop: Lenh[][] = [[]];
  const ra: Lenh[][] = [];
  for (let d = 1; d <= THAN_LAP_TOI_DA; d++) {
    lop = lop.flatMap((t) => LENH.map((l) => [...t, l]));
    ra.push(...lop);
  }
  return ra;
}

function cacKhoi(choLap: boolean): { khoi: Khoi; gia: number; lenh: readonly Lenh[] }[] {
  const ds: { khoi: Khoi; gia: number; lenh: readonly Lenh[] }[] = LENH.map((l) => ({ khoi: l, gia: 1, lenh: [l] }));
  if (choLap)
    for (const than of thanLap())
      for (const n of SO_LAN_LAP) ds.push({ khoi: { lap: n, than }, gia: 1 + than.length, lenh: Array.from({ length: n }, () => than).flat() });
  return ds;
}

function apDung(b: BanDo, tt: TrangThaiRobot, lenh: readonly Lenh[]): { tt: TrangThaiRobot; thang: boolean } | null {
  let t = tt;
  for (const l of lenh) {
    const r = buoc(b, t, l);
    if (r.ket === "thang") return { tt: r.tt, thang: true };
    if (r.ket !== "di") return null;
    t = r.tt;
  }
  return { tt: t, thang: false };
}

export function timLoiGiaiNganNhat(
  man: Pick<ManChoi, "ban" | "gioiHan" | "choLap">,
  tuy: { nhatDuPin?: boolean; toiDa?: number } = {},
): ChuongTrinh | null {
  const b = docBanDo(man.ban);
  const toiDa = tuy.toiDa ?? man.gioiHan;
  const duPin = (1 << b.pin.length) - 1;
  const khoa = (t: TrangThaiRobot) => `${t.x},${t.y},${t.huong}` + (tuy.nhatDuPin ? `,${t.pin}` : "");
  const khoiCo = cacKhoi(man.choLap);
  type Nut = { tt: TrangThaiRobot; ct: Khoi[] };
  const lop: Nut[][] = Array.from({ length: toiDa + 1 }, () => []);
  const daTham = new Set<string>();
  lop[0]!.push({ tt: trangThaiDau(b), ct: [] });
  for (let gia = 0; gia <= toiDa; gia++) {
    for (const nut of lop[gia]!) {
      const k = khoa(nut.tt);
      if (daTham.has(k)) continue;
      daTham.add(k);
      for (const c of khoiCo) {
        const moi = gia + c.gia;
        if (moi > toiDa) continue;
        const r = apDung(b, nut.tt, c.lenh);
        if (!r) continue;
        if (r.thang && tuy.nhatDuPin && r.tt.pin !== duPin) continue;
        lop[moi]!.push({ tt: r.tt, ct: [...nut.ct, c.khoi] });
      }
    }
    // Lời giải ít khối nhất: kiểm ngay khi lớp `gia + 1` đã được lấp đủ (mọi nút có giá ≤ gia đã mở).
    const thang = lop[gia + 1]?.find((n) => `${n.tt.x},${n.tt.y}` === b.tram && (!tuy.nhatDuPin || n.tt.pin === duPin));
    if (thang) return thang.ct;
  }
  return null;
}
