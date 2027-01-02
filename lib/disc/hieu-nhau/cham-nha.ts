import "server-only";
/**
 * KẾT QUẢ CÔNG KHAI DISC V3 — chấm MỘT hoặc HAI người, không DB, không log, không nhận tên / SĐT / email (lược đồ strict).
 * Điểm chấm bằng chính `engine.cham` mà đường lưu dùng; phần «Hiểu nhau» đọc từ đúng câu trả lời vừa gửi.
 */
import { z } from "zod";

import type { DiscEngine } from "@/lib/disc/engine";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { dienGiaiMotNguoi, ketQuaGioiHanCongKhai, luaTuLop, nhomHienThi } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaMotNguoi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { deCongKhai, veOKhung } from "@/lib/disc/ngan-hang/de-cong-khai";
import type { MaBoDe } from "@/lib/disc/so-gia-dinh/kieu";
import { CHU_VAI, LOP_MAM_NON } from "@/lib/disc/so-gia-dinh/vai";
import { duDu8Schema } from "@/lib/disc/tien-trinh/hop-dong";

import { dungCap, dungChanDung, dungNguoi, type Nguoi } from "./ghep";
import { rutChungCu } from "./khia-canh";
import type { DeVM, KetQuaNhaVM, NguoiKetQua } from "./kieu";

const maCauSchema = z.string().min(1).max(40);
/** Một máy giữ mã của tối đa sáu đề gần nhất. */
export const TRAN_MA_TRANH = 96;
const bai = z.object({ maBoDe: z.string().min(1).max(8), traLoi: z.record(maCauSchema, z.number().int().min(1).max(5)).refine((o) => Object.keys(o).length === 16, "Bài gồm 16 câu.") }).strict();
const conSchema = { bacHoc: z.enum(BAC_HOC), duDu8: duDu8Schema };

export const yeuCauNhaSchema = z.discriminatedUnion("viec", [
  z
    .object({ viec: z.literal("de"), nguoi: z.enum(["lon", "con"]), bacHoc: conSchema.bacHoc.optional(), duDu8: conSchema.duDu8, maCau: z.array(maCauSchema).length(16).optional(), tranh: z.array(maCauSchema).max(TRAN_MA_TRANH).optional() })
    .strict(),
  z
    .object({
      viec: z.literal("xem"),
      lon: z.object({ vai: z.enum(["me", "bo", "ba", "ong", "nguoi-than"]), bai }).strict().optional(),
      con: z.object({ ...conSchema, bai }).strict().optional(),
    })
    .strict(),
]);
export type YeuCauNha = z.infer<typeof yeuCauNhaSchema>;
type Xem = Extract<YeuCauNha, { viec: "xem" }>;
type LayDe = Extract<YeuCauNha, { viec: "de" }>;

const boCon = (engine: DiscEngine, c: { bacHoc: string; duDu8?: boolean | undefined }, namNay: number) =>
  engine.chonBoDe({ vai: "HS", bacHoc: c.bacHoc, ...(c.duDu8 === undefined ? {} : { duDu8: c.duDu8 }), namNay })?.ma as MaBoDe | undefined;

export function layDeNha(d: LayDe, engine: DiscEngine, namNay: number, nganHang: boolean): DeVM | null {
  const ma = d.nguoi === "lon" ? "PH" : d.bacHoc ? boCon(engine, { bacHoc: d.bacHoc, duDu8: d.duDu8 }, namNay) : undefined;
  return ma ? deCongKhai(ma, { maCau: d.maCau, tranh: d.tranh, nganHang }) : null;
}

type DaCham = { bonNhom: KetQuaMotNguoi; nguoi: Nguoi };

function chamMot(engine: DiscEngine, boDe: MaBoDe, traLoi: Record<string, number>, n: Pick<Nguoi, "id" | "ten" | "vaiTro" | "laTre" | "lop">, bacHoc: string | null): DaCham | null {
  const goc = veOKhung(boDe, traLoi);
  if (!goc) return null;
  const r = engine.cham(boDe, goc.traLoi);
  if (!r.ok && r.lyDo !== "TRA_LOI_PHANG") return null;
  const boDoc: MaBoDe = boDe === "PH" ? "PH" : boDe === "MN" ? "MN" : "QS";
  const lua = boDe === "MN" ? "MN" : bacHoc ? luaTuLop(bacHoc) : null;
  if (boDe !== "PH" && !lua) return null;
  const bonNhom = !r.ok ? ketQuaGioiHanCongKhai(boDe === "PH" ? "PH" : "HS", boDoc) : boDe === "PH" ? dienGiaiMotNguoi("PH", r.ketQua, "PH", null) : dienGiaiMotNguoi("HS", r.ketQua, boDoc, { lua: lua! });
  return { bonNhom, nguoi: dungNguoi({ ...n, tuoi: null, boDe, chungCu: rutChungCu(boDe, traLoi) }) };
}

export function chamNha(d: Xem, engine: DiscEngine, namNay: number): KetQuaNhaVM | null {
  if (!d.lon && !d.con) return null;
  let lon: DaCham | null = null;
  let con: DaCham | null = null;
  if (d.lon) {
    if (d.lon.bai.maBoDe !== "PH") return null;
    lon = chamMot(engine, "PH", d.lon.bai.traLoi, { id: "lon", ten: CHU_VAI[d.lon.vai], vaiTro: d.lon.vai, laTre: false, lop: null }, null);
    if (!lon) return null;
  }
  if (d.con) {
    const ma = boCon(engine, d.con, namNay);
    if (!ma || ma !== d.con.bai.maBoDe) return null;
    con = chamMot(engine, ma, d.con.bai.traLoi, { id: "con", ten: "Bé", vaiTro: "con", laTre: true, lop: d.con.bacHoc === "MN" ? LOP_MAM_NON : d.con.bacHoc }, d.con.bacHoc);
    if (!con) return null;
  }
  const ra = (x: DaCham | null): NguoiKetQua | null => x && { bonNhom: x.bonNhom, chanDung: dungChanDung(x.nguoi, lon?.nguoi ?? null) };
  return {
    lon: ra(lon),
    con: ra(con),
    cap: lon && con ? dungCap(lon.nguoi, con.nguoi) : null,
    nhom: lon?.bonNhom.ok || con?.bonNhom.ok ? (["D", "I", "S", "C"] as const).map(nhomHienThi) : [],
  };
}
