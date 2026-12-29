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
import { laMaBoDe, napBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/nap";
import { TOI_DA_CAU_TRA_LOI } from "@/lib/disc/chinh-sach";
import type { DiscEngine, KetQuaNguoiDisc } from "@/lib/disc/engine";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { phanLoaiGioiHan, phanLoaiTuDiem } from "@/lib/disc/phan-loai-bao-cao";
import { duDu8Schema } from "@/lib/disc/tien-trinh/hop-dong";
import { DIEN_GIAI } from "@/lib/disc/engine-goc/config/disc-dien-giai";
import { ID_GOI_Y_CHUNG, type GoiYChungCoChu, type IdGoiYChung, type NoiDungGioiHan } from "@/lib/disc/tien-trinh/hop-dong";
import type { LuaTuoi } from "@/lib/disc/engine-goc/config/disc-bieu-hien";
import { LOP_CUOI_TIEU_HOC } from "@/lib/disc/engine-goc/config/disc-nguong";
import { LOP_CAO_NHAT_DUNG_BAN_QUAN_SAT } from "@/lib/disc/engine-goc/modules/test/dinh-tuyen";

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
    /**
     * Về con: CHỈ bậc học là bắt buộc (luồng DISC mới không hỏi năm sinh). `namSinh` TUỲ CHỌN — client cũ / đường có năm sinh thật (portal, sổ gia đình)
     * vẫn gửi được, khi đó giữ nguyên chốt tuổi và lứa chữ theo tuổi. Thiếu ⇒ bộ đề và lứa chữ theo LỚP; KHÔNG điền năm sinh giả.
     */
    con: z.object({ namSinh: z.number().int().optional(), bacHoc: z.enum(BAC_HOC), /** Chỉ lớp 3: xem `duDu8Schema`. */ duDu8: duDu8Schema }).strict(),
    bai: z.object({ phuHuynh: baiSchema, hocSinh: baiSchema }).strict(),
  })
  .strict();

// ── NỘI DUNG báo cáo GIỚI HẠN + gợi ý chung (Owner 02/12 P0) — chỉ MÁY CHỦ dựng, trình duyệt vẽ nguyên văn ─────────────────────────────────────────
// Hai loại chữ, tách bạch:
//  1. `NOI_DUNG_GIOI_HAN` — câu SỰ THẬT về cách trả lời (không phải nhận định về người). DO W2 VIẾT, KHÔNG phải văn bản chuyên môn đã ký; diễn đạt lại từ
//     `CHU_KET_QUA.phang` («hầu hết câu đều ở mức giữa»), BỎ chữ «Làm lại». `lyDo` là câu Owner duyệt 28/12: bản chưa rõ nhóm cũng xảy ra khi câu trả lời trải đều, không chỉ khi chọn mức giữa. Không tính từ nói về trẻ, không Robot, không điểm.
//  2. Gợi ý chung — NGUYÊN VĂN `DIEN_GIAI.DEU.cauHoiToiNay` (văn bản đã duyệt, không khoá theo nhóm trội), đại từ thay bằng `thayChuThe` của engine. Không viết thêm.
// Người đọc báo cáo là NGƯỜI LỚN (`"boMe"`).
// Ở ĐÂY (không tách tệp) vì chỉ `cham.ts` được import engine-goc (lưới [ENG-P09]).
/** Một khối chữ DUY NHẤT, để đọc/duyệt một chỗ. `{chuThe}` thay bằng `thayChuThe`. */
export const NOI_DUNG_GIOI_HAN = {
  tieuDe: "Phần này chưa đủ rõ để chọn ra nhóm nổi bật",
  lyDo: "Các câu trả lời chưa nghiêng rõ về nhóm nào nên bốn nhóm chưa tách được khỏi nhau. Vì vậy Sata Robo không hiển thị điểm và không gán Robot cho phần này.",
  luuY: "Độ tin cậy của phần này thấp. Đây không phải kết luận về {chuThe}, và không cần làm lại bài để xem tiếp.",
} as const;

/** Câu hỏi chung theo id. Thiếu câu trong văn bản duyệt ⇒ NÉM (không trả khối rỗng). */
export function goiYChungCoChu(ids: readonly IdGoiYChung[], maBoDe: MaBoDe): GoiYChungCoChu[] {
  const cau = DIEN_GIAI.DEU.cauHoiToiNay;
  return ids.map((id) => {
    const i = ID_GOI_Y_CHUNG.indexOf(id);
    const goc = cau[i];
    if (!goc) throw new Error(`Không có câu gợi ý chung cho ${id}`);
    return { id, noiDung: thayChuThe(goc, maBoDe, "boMe") };
  });
}

/** Báo cáo GIỚI HẠN đầy đủ chữ cho người đọc ở bộ đề `maBoDe`. */
export function noiDungGioiHan(maBoDe: MaBoDe, ids: readonly IdGoiYChung[]): NoiDungGioiHan {
  return {
    tieuDe: NOI_DUNG_GIOI_HAN.tieuDe,
    lyDo: NOI_DUNG_GIOI_HAN.lyDo,
    luuY: thayChuThe(NOI_DUNG_GIOI_HAN.luuY, maBoDe, "boMe"),
    goiY: goiYChungCoChu(ids, maBoDe),
  };
}

const MA_BO_DE_CO_CHU: readonly string[] = ["MN", "TH", "THCS", "PH", "QS"];

/**
 * Báo cáo GIỚI HẠN cho dòng ĐÃ LƯU (cổng phụ huynh, `/disc/xem`): `maBoDe` đọc từ DB nên không tin tuyệt đối — lạ ⇒ dùng đại từ của bộ QS (người lớn đọc về «con»)
 * thay vì ném. Người đọc là người lớn.
 */
export function noiDungGioiHanDaLuu(maBoDe: string, ids: readonly IdGoiYChung[] = ID_GOI_Y_CHUNG): NoiDungGioiHan {
  const ma = (MA_BO_DE_CO_CHU.includes(maBoDe) ? maBoDe : "QS") as MaBoDe;
  return noiDungGioiHan(ma, ids);
}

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

/**
 * Căn cứ chọn LỨA CHỮ của báo cáo bộ QS: tuổi THẬT, hoặc lứa nêu TƯỜNG MINH (suy từ lớp bằng `luaTuLop`). Không có nhánh «thiếu ⇒ rơi về TH» ngầm:
 * nơi gọi buộc phải khai một trong hai. Bộ PH không có lứa theo tuổi ⇒ `null`.
 */
export type CanCuLua = { readonly tuoi: number } | { readonly lua: LuaTuoi };

/**
 * Lứa chữ theo LỚP (luồng không có năm sinh): mầm non và lớp 1–2 ⇒ MN (các em làm bộ MN do người lớn trả lời hộ — cùng `LOP_CAO_NHAT_DUNG_BAN_QUAN_SAT`
 * của engine; có năm sinh thì `luaTuoiTu("MN", …)` cũng luôn ra MN); lớp 3–5 ⇒ TH; lớp ≥ 6 ⇒ THCS (cùng mốc bộ đề tự làm: THCS bắt đầu ở lớp 6).
 * KHÔNG phải tuổi suy từ lớp: không dựng con số nào đưa vào `tuoi`.
 * Khác hôm nay ở MỘT ô: bé lớp 6 dưới 12 tuổi (đầu năm học) trước đây ra lứa TH, nay ra THCS — báo Owner.
 */
export function luaTuLop(bacHoc: string): LuaTuoi | null {
  if (bacHoc === "MN") return "MN";
  const so = Number(bacHoc);
  if (!Number.isInteger(so) || so < 1 || so > 12 || String(so) !== bacHoc) return null;
  if (so <= LOP_CAO_NHAT_DUNG_BAN_QUAN_SAT) return "MN";
  return so > LOP_CUOI_TIEU_HOC ? "THCS" : "TH";
}

export function dienGiaiMotNguoi(vai: "PH", kq: KetQuaNguoiDisc, maDienGiai: MaBoDe, canCu: null): KetQuaMotNguoi;
export function dienGiaiMotNguoi(vai: "HS", kq: KetQuaNguoiDisc, maDienGiai: MaBoDe, canCu: CanCuLua): KetQuaMotNguoi;
export function dienGiaiMotNguoi(vai: "PH" | "HS", kq: KetQuaNguoiDisc, maDienGiai: MaBoDe, canCu: CanCuLua | null): KetQuaMotNguoi {
  const diem = kq.diem;
  const xepHang = kq.xepHang!;
  const kieu = xepKieu(diem, xepHang);
  // Bộ MN (người lớn trả lời hộ) luôn là lứa MN — KHÔNG để căn cứ theo lớp/tuổi đè lên (lớp 3 «chưa đủ 8 tuổi» làm bộ MN nhưng `luaTuLop("3")` = TH).
  const theoBoDe = maDienGiai === "MN" ? null : canCu;
  const d = layDienGiaiDay({ diem, xepHang, maBoDe: maDienGiai, ...(theoBoDe && "tuoi" in theoBoDe ? { tuoi: theoBoDe.tuoi } : {}), ...(theoBoDe && "lua" in theoBoDe ? { lua: theoBoDe.lua } : {}) });
  const noiBat = kieu.loai === "deu" ? [] : kieu.loai === "don" ? [kieu.truc] : [xepHang[0]!, xepHang[1]!];
  const cauRao = vai === "HS" ? CHU_KET_QUA.cauRaoTre : null;
  const phanLoai = phanLoaiTuDiem(diem);
  return {
    ok: true,
    vai,
    phanLoai,
    ...(phanLoai.goiY.length > 0 ? { goiYChung: goiYChungCoChu(phanLoai.goiY, maDienGiai) } : {}),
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

/**
 * Kết quả MỘT người ở tầng GIỚI HẠN (hàng rào «trả lời phẳng»): không điểm, không Robot, không nhận định, không bắt làm lại. MỘT nơi dựng — màn web,
 * `/disc/xem` và cổng phụ huynh đều gọi hàm này.
 */
export function ketQuaGioiHanCongKhai(vai: "PH" | "HS", maDienGiai: MaBoDe): KetQuaMotNguoi {
  const phanLoai = phanLoaiGioiHan();
  const nd = noiDungGioiHan(maDienGiai, phanLoai.goiY);
  return { ok: false, vai, lyDo: "TRA_LOI_PHANG", thongBao: `${nd.lyDo} ${nd.luuY}`, phanLoai, gioiHan: nd };
}

export function chamCongKhai(thoVao: unknown, engine: DiscEngine, namNay: number): PhanHoiKetQua {
  const p = yeuCauKetQuaSchema.safeParse(thoVao);
  if (!p.success) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE" };
  const { con, bai } = p.data;
  // Có năm sinh thật ⇒ cùng khoảng với `kiemTraHoSo` của đường lưu. Không có ⇒ không có tuổi (KHÔNG dựng).
  const tuoiCon = con.namSinh === undefined ? undefined : namNay - con.namSinh;
  if (tuoiCon !== undefined && (tuoiCon < 2 || tuoiCon > 20)) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE" };

  const boPH = engine.chonBoDe({ vai: "PH", namNay });
  const boHS = engine.chonBoDe({
    vai: "HS",
    bacHoc: con.bacHoc,
    ...(con.namSinh === undefined ? {} : { namSinh: con.namSinh }),
    ...(con.duDu8 === undefined ? {} : { duDu8: con.duDu8 }),
    namNay,
  });
  if (!boPH || !boHS || boPH.ma !== bai.phuHuynh.maBoDe || boHS.ma !== bai.hocSinh.maBoDe) {
    return { ok: false, loi: "BO_DE_KHONG_KHOP" };
  }

  const rPH = engine.cham(bai.phuHuynh.maBoDe, bai.phuHuynh.traLoi);
  const rHS = engine.cham(bai.hocSinh.maBoDe, bai.hocSinh.traLoi);
  for (const r of [rPH, rHS]) if (!r.ok && r.lyDo !== "TRA_LOI_PHANG") return { ok: false, loi: "BAI_CHUA_HOP_LE" };

  const maDienGiaiCon: MaBoDe = boHS.ma === "MN" ? "MN" : "QS";
  // Lứa chữ: tuổi THẬT nếu có, không thì lứa theo LỚP (`luaTuLop`). Bậc học đã qua `z.enum(BAC_HOC)` nên luôn có lứa.
  // Bộ MN (con làm bản người lớn trả lời hộ) ⇒ lứa MN theo BỘ ĐỀ trước, giống `luaTuoiTu("MN", …)` của đường có năm sinh.
  const luaCon: LuaTuoi | null = boHS.ma === "MN" ? "MN" : luaTuLop(con.bacHoc);
  if (tuoiCon === undefined && luaCon === null) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE" };
  const canCuLuaCon: CanCuLua = tuoiCon !== undefined ? { tuoi: tuoiCon } : { lua: luaCon! };
  // Chấm TỪNG người: một bài «trả lời phẳng» không giấu mất kết quả của người kia.
  // Bài «trả lời phẳng» (HL-1) KHÔNG còn là ngõ cụt: ra báo cáo GIỚI HẠN trung thực (không điểm, không Robot, không bắt làm lại).
  const phuHuynh: KetQuaMotNguoi = rPH.ok ? dienGiaiMotNguoi("PH", rPH.ketQua, "PH", null) : ketQuaGioiHanCongKhai("PH", "PH");
  const hocSinh: KetQuaMotNguoi = rHS.ok ? dienGiaiMotNguoi("HS", rHS.ketQua, maDienGiaiCon, canCuLuaCon) : ketQuaGioiHanCongKhai("HS", maDienGiaiCon);

  return {
    ok: true,
    ketQua: {
      // Danh mục bốn nhóm (kèm tên Robot) CHỈ đi cùng khi có ít nhất một phía có điểm. Cả hai phía GIỚI HẠN ⇒ `[]`: không gán Robot, kể cả ở JSON (Codex W7).
      // Phía giới hạn không bao giờ mang tên nhân vật trong object của chính nó (test canh).
      nhom: phuHuynh.ok || hocSinh.ok ? MA_TRUC.map(nhomHienThi) : [],
      phuHuynh,
      hocSinh,
      ghepDoi: rPH.ok && rHS.ok ? ghepDoiTu(rPH.ketQua, rHS.ketQua) : null,
    },
  };
}

/** Số câu THỰC phát ra của từng bộ (đọc từ `chonBoDe().cauHoi.length`); vắng ⇒ coi như bộ đầy đủ. */
export type SoCauPhatRa = Readonly<Record<string, number>>;

/**
 * Khoảng phút «a–b» của một bộ đề theo bảng của engine (`PHUT_UOC_LUONG`, tính cho bộ ĐẦY ĐỦ). Bộ phát ra ít câu hơn (bộ 16 câu,
 * `DISC_BO_DE_16_ENABLED`) ⇒ co theo tỉ lệ số câu, làm tròn RA NGOÀI (sàn đầu dưới, trần đầu trên) — không hứa nhanh hơn thật.
 */
function khoangPhut(ma: string, soCau?: SoCauPhatRa): readonly [number, number] | null {
  const m = /^(\d+)–(\d+)$/.exec(PHUT_UOC_LUONG[ma] ?? "");
  if (!m) return null;
  const [a, b] = [Number(m[1]), Number(m[2])];
  const phat = soCau?.[ma];
  const day = laMaBoDe(ma) ? napBoDe(ma).cau.length : 0;
  if (!phat || !day || phat >= day) return [a, b];
  return [Math.max(1, Math.floor((a * phat) / day)), Math.ceil((b * phat) / day)];
}

/** Thời gian ước lượng TỪNG PHẦN: bài ba/mẹ, và khoảng phủ mọi bộ của con. */
export function phutTheoPhan(maBoDeCon: readonly string[], soCau?: SoCauPhatRa): { baMe: string; con: string } | null {
  const ph = khoangPhut("PH", soCau);
  const con = maBoDeCon.map((ma) => khoangPhut(ma, soCau)).filter((x) => x !== null);
  if (!ph || con.length === 0) return null;
  return { baMe: `${ph[0]}–${ph[1]}`, con: `${Math.min(...con.map((x) => x[0]))}–${Math.max(...con.map((x) => x[1]))}` };
}

/** Tổng thời gian ước lượng cho MỘT lượt (bài ba/mẹ + bài con) theo bảng của engine, vd «11–16». */
export function phutMotLuot(maBoDeCon: readonly string[], soCau?: SoCauPhatRa): string | null {
  const ph = khoangPhut("PH", soCau);
  const con = maBoDeCon.map((ma) => khoangPhut(ma, soCau)).filter((x) => x !== null);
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
