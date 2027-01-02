/**
 * ĐỘNG CƠ DISC THẬT — adapter nối `engine-goc/**` (mã vendoring từ repo DISC, commit 5630a1c5) vào hợp đồng
 * `DiscEngine` (`./engine.ts`).
 *
 * CHỈ MÁY CHỦ (`server-only`): bộ câu hỏi kèm cột trục/đảo chiều chính là KHOÁ CHẤM. Nó không được vào bundle
 * trình duyệt; client chỉ nhận `boDeChoKhach()` (id + nội dung câu) qua `POST /api/disc/bo-de`.
 *
 * Quyền dùng mã dựa trên CHỈ ĐẠO CỦA BGĐ + tài liệu bàn giao của chủ repo DISC — xem
 * `docs/disc-tich-hop/12-engine-tich-hop.md` mục "XÁC NHẬN QUYỀN DÙNG" (chưa có chữ ký văn bản). Nội dung chuyên
 * môn Gói A/B chưa ký ⇒ `DISC_ENABLED` vẫn TẮT với khách thật.
 *
 * Luật giữ nguyên từ hợp đồng: server CHẤM LẠI từ câu trả lời thô; không có đường nào để điểm do client khai đi vào
 * kết quả (hàm `cham` chỉ nhận id→giá trị rồi tự tính).
 */
import "server-only";

import { PHIEN_BAN_BO_DE } from "@/lib/disc/engine-goc/config/disc-cau-hoi";
import { THU_TU } from "@/lib/disc/engine-goc/config/disc-thu-tu";
import { isDiscBoDe16Enabled } from "@/lib/flags";
import { LOP_MAM_NON } from "@/lib/disc/engine-goc/config/disc-nguong";
import type { BoDe, MaBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";
import { laMaBoDe, napBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/nap";
import { cham as chamGoc } from "@/lib/disc/engine-goc/modules/report/cham";
import {
  TUOI_TU_DANH_GIA_TOI_THIEU,
  boDeChoThanhVien,
  dinhTuyen,
  laBanQuanSat,
} from "@/lib/disc/engine-goc/modules/test/dinh-tuyen";

import type { BoDeDisc, DauVaoChonBoDe, DiscEngine, DoiTuongBoDe, KetQuaCham, TraLoiTho } from "./engine";

/** Commit của repo DISC mà `engine-goc` được chép từ đó. Đổi mã gốc ⇒ đổi hằng này + chạy lại golden. */
export const COMMIT_DISC_GOC = "5630a1c5605e580d688c5e8f52dedf4052aaed5c";

/** Phiên bản động cơ ghi cùng mỗi bài (`engineVersion`): mã gốc + phiên bản ngân hàng câu. ≤ 40 ký tự. */
export const PHIEN_BAN_ENGINE = `sr-disc/${PHIEN_BAN_BO_DE}+${COMMIT_DISC_GOC.slice(0, 7)}`;

/** Bộ đề mà hợp đồng SataRobo phát ra. QS (người lớn quan sát con ≥ 8 tuổi) KHÔNG nằm trong hồ sơ PH+HS. */
const BO_DE_PHAT_RA: readonly DoiTuongBoDe[] = ["MN", "TH", "THCS", "PH"];

function laBoDePhatRa(ma: string): ma is DoiTuongBoDe {
  return (BO_DE_PHAT_RA as readonly string[]).includes(ma);
}

const boNho = new Map<string, BoDeDisc>();

/** Hậu tố phiên bản của bộ rút gọn: `1.1` ⇒ `1.1-r16`. Khác phiên bản ⇒ không đối chiếu với bài đầy đủ (`doi-chieu.ts`, `portal-doc.ts`). */
export const HAU_TO_RUT_GON = "-r16";
const SO_CAU_MOI_VONG = 4;
const cauRutGonNho = new Map<MaBoDe, ReadonlySet<string>>();

/**
 * BỘ 16 CÂU (cờ `DISC_BO_DE_16_ENABLED`, Owner 19/12/2026). Luật chọn TẤT ĐỊNH, không chọn câu theo cảm tính:
 * thứ tự gốc (`disc-thu-tu.ts`) xếp theo VÒNG 4 câu đủ D-I-S-C và mỗi câu đảo chiều nằm ở một vòng riêng ⇒ GIỮ các vòng có câu đảo, BỎ các vòng
 * không có. Kết quả (test `[DISC-R16-01]` ghim): mỗi bộ 16 câu, mỗi trục 3 thuận + 1 đảo (đúng khuôn bộ QS 16 câu của engine gốc), câu đầu vẫn
 * thuận, không hai câu đảo liền nhau. Bộ đã ≤ 16 câu giữ nguyên. Chuẩn hoá điểm của engine chia theo số câu từng trục nên thang 0–100 giữ nghĩa.
 */
export function cauRutGon(ma: MaBoDe): ReadonlySet<string> {
  const daCo = cauRutGonNho.get(ma);
  if (daCo) return daCo;
  const goc = napBoDe(ma);
  const dao = new Map(goc.cau.map((c) => [c.ma, c.dao]));
  const thuTu = THU_TU[ma];
  const giu: string[] = [];
  for (let i = 0; i < thuTu.length; i += SO_CAU_MOI_VONG) {
    const vong = thuTu.slice(i, i + SO_CAU_MOI_VONG);
    if (thuTu.length <= 16 || vong.some((m) => dao.get(m) === true)) giu.push(...vong);
  }
  const ra = Object.freeze(new Set(giu));
  cauRutGonNho.set(ma, ra);
  return ra;
}

function laRutGon(ma: MaBoDe): boolean {
  return isDiscBoDe16Enabled() && cauRutGon(ma).size < napBoDe(ma).cau.length;
}

/**
 * Dựng `BoDeDisc` bằng pick TƯỜNG MINH: chỉ `id` + `noiDung` của câu. Cột `truc`/`dao`/`soiGuong` của câu gốc là
 * khoá chấm — không bao giờ được rơi vào object này (kể cả ở runtime, không chỉ ở kiểu TS).
 */
function dungBoDe(ma: DoiTuongBoDe): BoDeDisc {
  // Cờ đọc LÚC CHẠY ⇒ khoá bộ nhớ gồm cả trạng thái cờ (bật/tắt không cần khởi động lại tiến trình).
  const rutGon = laRutGon(ma);
  const khoa = `${ma}|${rutGon ? "r16" : "day"}`;
  const daCo = boNho.get(khoa);
  if (daCo) return daCo;
  const goc: BoDe = napBoDe(ma);
  const giu = cauRutGon(ma);
  const cau = rutGon ? goc.cau.filter((c) => giu.has(c.ma)) : goc.cau;
  const bo: BoDeDisc = Object.freeze({
    ma,
    phienBan: rutGon ? `${PHIEN_BAN_BO_DE}${HAU_TO_RUT_GON}` : PHIEN_BAN_BO_DE,
    doiTuong: ma,
    nguoiLonTraLoiHo: laBanQuanSat(ma),
    cauHoi: Object.freeze(cau.map((c) => Object.freeze({ id: c.ma, noiDung: c.noiDung }))),
    // Thang + câu dẫn là phần HIỂN THỊ (nhãn các mức), không phải khoá chấm — cần để client gửi đúng giá trị 1..mucToiDa của bộ đề.
    cauDan: goc.cauDan,
    thang: Object.freeze(goc.thang.map((m) => Object.freeze({ gia: m.giaTri, nhan: m.nhan, ...(m.mat ? { mat: m.mat } : {}) }))),
  });
  boNho.set(khoa, bo);
  return bo;
}

/** "MN" → lớp mầm non; "1".."12" → số lớp. Chuỗi khác ⇒ undefined (không đoán). */
function lopCuaBac(bacHoc: string | undefined): string | undefined {
  if (bacHoc === undefined) return undefined;
  if (bacHoc === "MN") return LOP_MAM_NON;
  return /^(?:[1-9]|1[0-2])$/.test(bacHoc) ? bacHoc : undefined;
}

function chonBoDe(d: DauVaoChonBoDe): BoDeDisc | null {
  // `namSinh` TUỲ CHỌN. Có thì phải hợp lệ (số nguyên, tuổi 0..120); không có thì KHÔNG bao giờ dựng năm sinh giả.
  const coNamSinh = d.namSinh !== undefined;
  if (!Number.isInteger(d.namNay)) return null;
  let tuoi: number | null = null;
  if (coNamSinh) {
    if (!Number.isInteger(d.namSinh)) return null;
    tuoi = d.namNay - (d.namSinh as number);
    if (tuoi < 0 || tuoi > 120) return null;
  }

  if (d.vai === "PH") {
    const kq = dinhTuyen({ doiTuong: "phu-huynh", mucTieu: "toi" });
    return kq.xong && laBoDePhatRa(kq.boDe) ? dungBoDe(kq.boDe) : null;
  }

  // HS: không tự đoán khi thiếu/lạ bậc học.
  const lop = lopCuaBac(d.bacHoc);
  if (lop === undefined) return null;
  const theoLop = boDeChoThanhVien("con", lop);
  if (!theoLop) return null;
  // ADR-002 của DISC: dưới 8 tuổi KHÔNG tự đánh giá — kể cả khi bậc học đã là lớp 3+ (năm sinh khai lệch lớp).
  // Cùng luật với `nguoiLonQuanSat` của `ho-so.ts`; dùng đúng hằng của engine gốc.
  // CHỈ áp khi CÓ năm sinh thật. Thiếu năm sinh (luồng chỉ hỏi lớp) ⇒ theo lớp: lớp mầm non/1–2 đã rơi vào bộ quan sát (MN) — xem
  // `engine-that.bang-lop.test.ts`, ghim mọi lớp có tuổi chuẩn < 8 ⇒ bộ quan sát.
  // Lớp 3 KHÔNG năm sinh: «chưa đủ 8 tuổi» (`duDu8 === false`) đi vào cùng nhánh này — kết quả trùng khít `namSinh = namNay − 7`. Năm sinh thật luôn thắng.
  const chuaDu8 = tuoi !== null ? tuoi < TUOI_TU_DANH_GIA_TOI_THIEU : lop === "3" && d.duDu8 === false;
  const ma: MaBoDe = chuaDu8 && !laBanQuanSat(theoLop.boDe) ? "MN" : theoLop.boDe;
  return laBoDePhatRa(ma) ? dungBoDe(ma) : null;
}

function layBoDe(ma: string): BoDeDisc | null {
  return laMaBoDe(ma) && laBoDePhatRa(ma) ? dungBoDe(ma) : null;
}

/**
 * CHẤM LẠI từ câu trả lời thô. Kiểm đầu vào TRƯỚC khi chạm engine gốc:
 *  - id lạ (không thuộc bộ đề) ⇒ GIA_TRI_KHONG_HOP_LE (engine gốc im lặng bỏ qua — ở biên server thì từ chối);
 *  - giá trị không phải số nguyên 1..mucToiDa ⇒ GIA_TRI_KHONG_HOP_LE (engine gốc nhận cả 2,5 — chặt hơn ở đây);
 *  - thiếu câu ⇒ THIEU_CAU_TRA_LOI — TRỪ khi bài trả lời ĐÚNG ĐỦ bộ 16 câu (`cauRutGon`): chấm theo bộ rút gọn, phiên bản `…-r16`.
 *    Nhận cả hai dạng BẤT KỂ cờ: bài mở trước lúc bật/tắt cờ vẫn chấm được, không ai mất bài đang làm;
 *  - hàng rào "trả lời phẳng" (HL-1) ⇒ TRA_LOI_PHANG.
 * Thời gian làm bài KHÔNG tin client ⇒ truyền `null` (HL-4 bị bỏ qua, đúng ngữ nghĩa của engine gốc).
 */
function cham(ma: string, traLoi: TraLoiTho): KetQuaCham {
  if (!laMaBoDe(ma) || !laBoDePhatRa(ma)) return { ok: false, lyDo: "BO_DE_KHONG_TON_TAI" };
  const bo = napBoDe(ma);
  if (typeof traLoi !== "object" || traLoi === null || Array.isArray(traLoi)) {
    return { ok: false, lyDo: "GIA_TRI_KHONG_HOP_LE" };
  }

  const maCau = new Set(bo.cau.map((c) => c.ma));
  const sach: Record<string, number> = {};
  for (const khoa of Object.keys(traLoi)) {
    if (!maCau.has(khoa)) return { ok: false, lyDo: "GIA_TRI_KHONG_HOP_LE" };
    const v: unknown = (traLoi as Record<string, unknown>)[khoa];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > bo.mucToiDa) {
      return { ok: false, lyDo: "GIA_TRI_KHONG_HOP_LE" };
    }
    sach[khoa] = v;
  }
  const co = (m: string) => Object.prototype.hasOwnProperty.call(sach, m);
  let boCham: BoDe = bo;
  let phienBan = PHIEN_BAN_BO_DE;
  if (bo.cau.some((c) => !co(c.ma))) {
    const giu = cauRutGon(ma);
    const dungBoRutGon = giu.size < bo.cau.length && [...giu].every(co) && Object.keys(sach).every((k) => giu.has(k));
    if (!dungBoRutGon) return { ok: false, lyDo: "THIEU_CAU_TRA_LOI" };
    boCham = { ...bo, cau: bo.cau.filter((c) => giu.has(c.ma)) };
    phienBan = `${PHIEN_BAN_BO_DE}${HAU_TO_RUT_GON}`;
  }

  const kq = chamGoc(boCham, sach, null);
  if (!kq.hopLe) {
    return { ok: false, lyDo: kq.lyDo === "THIEU_CAU" ? "THIEU_CAU_TRA_LOI" : "TRA_LOI_PHANG" };
  }
  return {
    ok: true,
    ketQua: {
      diem: { D: kq.diem.D, I: kq.diem.I, S: kq.diem.S, C: kq.diem.C },
      maBoDe: ma,
      phienBanBoDe: phienBan,
      canhBao: kq.canhBao,
      xepHang: kq.xepHang,
    },
  };
}

export const engineThat: DiscEngine = Object.freeze({
  phienBan: PHIEN_BAN_ENGINE,
  chonBoDe,
  layBoDe,
  cham,
});
