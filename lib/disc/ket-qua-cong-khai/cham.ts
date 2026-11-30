/**
 * CHẤM + DIỄN GIẢI công khai (Góc gia đình V2) — CHỈ MÁY CHỦ.
 *
 * Bất biến:
 *  - Điểm chấm bằng CHÍNH `layEngine().cham()` mà `/api/disc/luu` dùng, và bộ đề đối chiếu bằng CHÍNH `chonBoDe` ⇒ kết quả trên màn
 *    hình và kết quả lưu vào tài khoản không thể lệch nhau.
 *  - Lược đồ vào `strict` ở mọi tầng: KHÔNG có chỗ cho tên/SĐT/email; khoá lạ ⇒ từ chối cả yêu cầu.
 *  - Không DB, không log, không giữ gì sau khi trả.
 *  - Chữ diễn giải CHỈ lấy từ `engine-goc/config/*` (qua `layDienGiaiDay` và các bảng chữ). Tệp này không viết nhận định nào về trẻ.
 *
 * Phụ huynh là người ĐỌC bài của con ⇒ bài của con được diễn giải theo bản quan sát (`QS` — engine gọi trẻ là «con», chọn lứa theo tuổi);
 * bộ mầm non giữ bản `MN` («bé»). Đây là lựa chọn của chính engine (`CHU_THE`, `luaTuoiTu`), không phải đổi chữ.
 */
import "server-only";

import { z } from "zod";

import { CHU_KET_QUA, CHU_PHONG_CACH, PHUT_UOC_LUONG, TRUC } from "@/lib/disc/engine-goc/config/disc-tu-dien";
import { LOI_KHUYEN } from "@/lib/disc/engine-goc/config/disc-loi-khuyen";
import { MA_TRUC, type KetQua, type MaBoDe, type MaTruc } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";
import { layDienGiaiDay, thayChuThe } from "@/lib/disc/engine-goc/modules/report/dien-giai";
import { doiChieuPhongCach } from "@/lib/disc/engine-goc/modules/report/doi-chieu-phong-cach";
import { xepKieu } from "@/lib/disc/engine-goc/modules/report/cham";
import { TOI_DA_CAU_TRA_LOI } from "@/lib/disc/chinh-sach";
import type { DiscEngine, KetQuaNguoiDisc } from "@/lib/disc/engine";
import { BAC_HOC } from "@/lib/disc/ho-so";

import type { GhepDoi, KetQuaCongKhai, KetQuaMinhHoa, KetQuaMotNguoi, LoiKhuyenNguoiLon, MaNhom, NhomHienThi } from "./kieu";

const baiSchema = z
  .object({
    maBoDe: z.string().min(1).max(40),
    traLoi: z
      .record(z.string().min(1).max(40), z.number().finite().min(-1000).max(1000))
      .refine((o) => Object.keys(o).length > 0 && Object.keys(o).length <= TOI_DA_CAU_TRA_LOI),
  })
  .strict();

export const yeuCauKetQuaSchema = z
  .object({
    /** Hai thứ DUY NHẤT về con: đủ để chọn bộ đề. */
    con: z.object({ namSinh: z.number().int(), bacHoc: z.enum(BAC_HOC) }).strict(),
    bai: z.object({ phuHuynh: baiSchema, hocSinh: baiSchema }).strict(),
  })
  .strict();

export type LoiKetQua = "DU_LIEU_KHONG_HOP_LE" | "BO_DE_KHONG_KHOP" | "BAI_CHUA_HOP_LE";
export type PhanHoiKetQua = { ok: true; ketQua: KetQuaCongKhai } | { ok: false; loi: LoiKetQua };

/** Năm sinh người lớn GIẢ ĐỊNH — chỉ để hỏi `chonBoDe` bộ của ba/mẹ (bộ này không đổi theo tuổi). Không hiển thị, không lưu. */
export const TUOI_NGUOI_LON_GIA_DINH = 35;

export function nhomHienThi(ma: MaTruc): NhomHienThi {
  const t = TRUC[ma];
  return { ma, ten: t.ten, nhanVat: t.nhanVat, motDong: t.motDong };
}

export function loiKhuyenChoNguoiLon(ma: MaTruc, maBoDe: MaBoDe): LoiKhuyenNguoiLon {
  const k = LOI_KHUYEN[ma];
  const t = (c: string) => thayChuThe(c, maBoDe, "boMe");
  return {
    noiTheNao: t(k.noiTheNao),
    cauNenNoi: k.cauNenNoi.map(t),
    cauNenTranh: k.cauNenTranh.map(t),
    khiCangThang: t(k.khiCangThang),
    boMeChinh: t(k.boMeChinh),
    kyNangThem: t(k.kyNangThem),
    cungHocTheNao: t(k.cungHocTheNao),
    motViecToiNay: t(k.motViecToiNay),
  };
}

function dienGiaiMotNguoi(vai: "PH" | "HS", kq: KetQuaNguoiDisc, maDienGiai: MaBoDe, tuoi: number | undefined): KetQuaMotNguoi {
  const diem = kq.diem;
  const xepHang = kq.xepHang!;
  const kieu = xepKieu(diem, xepHang);
  const d = layDienGiaiDay({ diem, xepHang, maBoDe: maDienGiai, tuoi });
  const noiBat = kieu.loai === "deu" ? [] : kieu.loai === "don" ? [kieu.truc] : [xepHang[0]!, xepHang[1]!];
  const cauRao = vai === "HS" ? CHU_KET_QUA.cauRaoTre : null;
  return {
    ok: true,
    vai,
    diem: { D: diem.D, I: diem.I, S: diem.S, C: diem.C },
    loai: kieu.loai,
    noiBat: noiBat.map(nhomHienThi),
    canhBao: (kq.canhBao ?? []).map((m) => CHU_KET_QUA.canhBao[m]),
    cauRao: cauRao ?? "",
    ...(d.pha ? { pha: { tieuDe: d.pha.tieuDe, than: d.pha.than } } : {}),
    trongNhuTheNao: d.trongNhuTheNao,
    diemManh: d.diemManh,
    choCanDeY: d.choCanDeY,
    cauHoiToiNay: [...d.cauHoiToiNay],
    bonNhom: d.phoBonNhom.map((p) => ({
      ma: p.truc,
      diem: p.diem,
      viTri: p.viTri,
      bieuHien: p.bieuHien,
      than: p.than,
      ...(p.choCanDeY ? { choCanDeY: p.choCanDeY } : {}),
    })),
    // Phổ đều: không có nhóm nổi ⇒ KHÔNG đưa lời khuyên gắn theo một nhóm (engine lấy nhóm đứng đầu bảng, đó là phỏng đoán).
    ...(vai === "HS" && kieu.loai !== "deu" ? { loiKhuyen: loiKhuyenChoNguoiLon(xepHang[0]!, maDienGiai) } : {}),
    ...(vai === "PH" && kieu.loai !== "deu" && d.banTuMinh ? { tuMinh: { ...d.banTuMinh } } : {}),
  };
}

function ketQuaEngine(kq: KetQuaNguoiDisc): KetQua {
  const xepHang = kq.xepHang!;
  return { hopLe: true, diem: kq.diem, xepHang, kieu: xepKieu(kq.diem, xepHang), canhBao: kq.canhBao ?? [] };
}

/** Ghép phong cách ba/mẹ ↔ con bằng hàm của engine. Bỏ phần `boMeTuNhin` (gói ký duyệt B — phản hồi tính cách cho người lớn). */
export function ghepDoiTu(ph: KetQuaNguoiDisc, con: KetQuaNguoiDisc): GhepDoi | null {
  const r = doiChieuPhongCach(
    [{ id: "ph", boDe: "PH", maTre: "", ketThuc: "", ketQua: ketQuaEngine(ph) }],
    ketQuaEngine(con),
    "QS",
  );
  if (!r.ghepDuoc) return null;
  const choVenh = r.dienGiai.map((x) => ({ ma: x.truc, ten: TRUC[x.truc].ten, choBoMe: x.choBoMe, thoaThuan: x.thoaThuan }));
  return { moTa: CHU_PHONG_CACH.moTa, choVenh, ratGiongNhau: choVenh.length === 0 ? CHU_PHONG_CACH.ratGiongNhau : null };
}

export function chamCongKhai(thoVao: unknown, engine: DiscEngine, namNay: number): PhanHoiKetQua {
  const p = yeuCauKetQuaSchema.safeParse(thoVao);
  if (!p.success) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE" };
  const { con, bai } = p.data;
  const tuoiCon = namNay - con.namSinh;
  // Cùng khoảng năm sinh với `kiemTraHoSo` của đường lưu.
  if (tuoiCon < 2 || tuoiCon > 20) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE" };

  const boPH = engine.chonBoDe({ vai: "PH", namSinh: namNay - TUOI_NGUOI_LON_GIA_DINH, namNay });
  const boHS = engine.chonBoDe({ vai: "HS", bacHoc: con.bacHoc, namSinh: con.namSinh, namNay });
  if (!boPH || !boHS || boPH.ma !== bai.phuHuynh.maBoDe || boHS.ma !== bai.hocSinh.maBoDe) {
    return { ok: false, loi: "BO_DE_KHONG_KHOP" };
  }

  const rPH = engine.cham(bai.phuHuynh.maBoDe, bai.phuHuynh.traLoi);
  const rHS = engine.cham(bai.hocSinh.maBoDe, bai.hocSinh.traLoi);
  for (const r of [rPH, rHS]) if (!r.ok && r.lyDo !== "TRA_LOI_PHANG") return { ok: false, loi: "BAI_CHUA_HOP_LE" };

  const maDienGiaiCon: MaBoDe = boHS.ma === "MN" ? "MN" : "QS";
  // Chấm TỪNG người: một bài «trả lời phẳng» không giấu mất kết quả của người kia.
  const phuHuynh: KetQuaMotNguoi = rPH.ok
    ? dienGiaiMotNguoi("PH", rPH.ketQua, "PH", undefined)
    : { ok: false, vai: "PH", lyDo: "TRA_LOI_PHANG", thongBao: CHU_KET_QUA.phang };
  const hocSinh: KetQuaMotNguoi = rHS.ok
    ? dienGiaiMotNguoi("HS", rHS.ketQua, maDienGiaiCon, tuoiCon)
    : { ok: false, vai: "HS", lyDo: "TRA_LOI_PHANG", thongBao: CHU_KET_QUA.phang };

  return {
    ok: true,
    ketQua: {
      nhom: MA_TRUC.map(nhomHienThi),
      phuHuynh,
      hocSinh,
      ghepDoi: rPH.ok && rHS.ok ? ghepDoiTu(rPH.ketQua, rHS.ketQua) : null,
    },
  };
}

/** Khoảng phút «a–b» của một bộ đề theo bảng của engine (`PHUT_UOC_LUONG`). */
function khoangPhut(ma: string): readonly [number, number] | null {
  const m = /^(\d+)–(\d+)$/.exec(PHUT_UOC_LUONG[ma] ?? "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Thời gian ước lượng TỪNG PHẦN: bài ba/mẹ, và khoảng phủ mọi bộ của con. */
export function phutTheoPhan(maBoDeCon: readonly string[]): { baMe: string; con: string } | null {
  const ph = khoangPhut("PH");
  const con = maBoDeCon.map(khoangPhut).filter((x) => x !== null);
  if (!ph || con.length === 0) return null;
  return { baMe: `${ph[0]}–${ph[1]}`, con: `${Math.min(...con.map((x) => x[0]))}–${Math.max(...con.map((x) => x[1]))}` };
}

/** Tổng thời gian ước lượng cho MỘT lượt (bài ba/mẹ + bài con) theo bảng của engine, vd «11–16». */
export function phutMotLuot(maBoDeCon: readonly string[]): string | null {
  const ph = khoangPhut("PH");
  const con = maBoDeCon.map(khoangPhut).filter((x) => x !== null);
  if (!ph || con.length === 0) return null;
  return `${ph[0] + Math.min(...con.map((x) => x[0]))}–${ph[1] + Math.max(...con.map((x) => x[1]))}`;
}

/** Điểm VÍ DỤ của ảnh kết quả mẫu — không phải kết quả của ai. */
const DIEM_MINH_HOA: Record<MaNhom, number> = { D: 44, I: 81, S: 62, C: 35 };

/** Ảnh kết quả mẫu: một bài của con (bản quan sát) nổi nhóm cao nhất trong `DIEM_MINH_HOA`; chữ đúng như kết quả thật của nhóm đó. */
export function ketQuaMinhHoa(): KetQuaMinhHoa {
  const dau = [...MA_TRUC].sort((a, b) => DIEM_MINH_HOA[b] - DIEM_MINH_HOA[a])[0]!;
  const lk = loiKhuyenChoNguoiLon(dau, "QS");
  return { nhom: MA_TRUC.map(nhomHienThi), noiBat: nhomHienThi(dau), diem: { ...DIEM_MINH_HOA }, thuNoi: lk.cauNenNoi[0]!, viecToiNay: lk.motViecToiNay };
}
