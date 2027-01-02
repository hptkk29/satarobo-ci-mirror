// lib/email/mau-goc-gia-dinh/mau-suc-khoe.ts — E02 «Kết quả công cụ Sức khỏe» (FA-W2). THUẦN: không DB, không đồng hồ (`homNay` do bên gọi truyền), không env.
//
// Chỉ thị Owner 03/12: email Sức khỏe phải HIỂN THỊ KẾT QUẢ THẬT của công cụ vừa dùng (chỉ số, nhận xét, cảnh báo, hướng dẫn), mỗi công cụ một biến thể;
// không gửi mẫu cẩm nang chung. Tệp này KHÔNG có câu hỏi, công thức, ngưỡng hay lời khuyên y khoa nào của riêng nó: mọi thứ lấy từ
//   · `ketQuaCongCu` (thẻ của động cơ) + `dongHienThi`/`soLieuHienThi` (cách trình bày đã duyệt ở Public Site),
//   · `dienGiaiWho` (bảng WHO) cho BMI trẻ em và chiều cao theo tuổi,
//   · `duocMoiSauKetQua` — MỘT vị từ quyết «có được mời không» (cờ đỏ, mức «Nên gặp chuyên gia», WHO khuyên gặp bác sĩ).
// Hàm dựng nhận ĐÚNG đầu vào của lượt (tuổi, giới, đáp án). Thiếu dữ liệu ⇒ trả `{ ok: false }`, KHÔNG dựng kết quả giả.
//
// Biểu đồ = BẢNG + `width` phần trăm (không JS, không SVG, không ảnh). Chữ bên cạnh luôn nói đủ, không dựa vào màu.
// Ca NGHIÊM TRỌNG (`nghiemTrong: true`): không khối quà, không tài khoản/cổng học viên, không CTA, không lời mời học; chỉ thông tin an toàn + hướng dẫn đi khám.
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { dungDuocChoTuoi, ketQuaCongCu, nsTuThang, THANG_NGUOI_LON, type GioiTinh, type KetQuaCongCu, type MaCongCu, type TraLoi } from "@/lib/suc-khoe/cong-cu/adapter";
import { duocMoiSauKetQua, whoKhuyenBacSi } from "@/lib/suc-khoe/cong-cu/duoc-moi";
import { dongHienThi, soLieuHienThi } from "@/lib/suc-khoe/cong-cu/trinh-bay";
import { dienGiaiWho, type DienGiaiWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";
import { goiYTheoDoiTuong, NOI_DUNG } from "@/components/public/suc-khoe/v2/noi-dung";
import { MAU_THUONG_HIEU, thoatHtml } from "../khung-thuong-hieu";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { anhRobot, doan, dongLienKetDuPhong, dungMau, hopLuuY, khoiQuaTang, nutBam, tieuDeLon, urlHttpsTuyetDoi, type MauEmail } from "./thanh-phan";

const m = MAU_THUONG_HIEU;
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DT = SATA_ROBO_PHONE.hien;

const NG = (Dong as unknown as { NG: { thieu: number; thua: number; beo: number; nang: number } }).NG;
const LOI = (Dong as unknown as { LOI: { id: string; o?: [string, string | number][] }[] }).LOI;

export type DauVaoSucKhoe = {
  ma: MaCongCu;
  /** Tuổi theo THÁNG TRÒN của người được xem (đã tính ở nơi nhận kết quả, cùng cách với màn công cụ). */
  thang: number;
  gt: GioiTinh | "";
  mt: boolean;
  /** Đáp án của đúng lượt này. */
  tl: TraLoi;
  /** `YYYY-MM-DD` — bên gọi truyền (hàm thuần, không đọc đồng hồ). */
  homNay: string;
  /** Cờ hiển thị chuẩn WHO (`HIEN_THI_CHUAN_WHO`) — bên gọi truyền để mẫu không đọc hằng toàn cục. */
  coWho: boolean;
};

export type ThamSoSucKhoe = DauVaoSucKhoe & {
  /** Liên kết xem lại kết quả trên website (tuỳ chọn). */
  urlXemLai?: string;
  /** Khối giới thiệu cổng học viên do khung dùng chung dựng (FA-W1). CHỈ dùng khi KHÔNG nghiêm trọng. */
  khoiCuoi?: { html: string; text: readonly string[] };
  /** Dự phòng khi chưa có `khoiCuoi`: khối «món quà khác». CHỈ dùng khi KHÔNG nghiêm trọng. */
  urlQuaTang?: string;
  tenQuaKhac?: readonly string[];
};

export type LyDoKhongDung = "tuoi-khong-hop-le" | "thieu-gioi-tinh" | "thieu-cau-tra-loi" | "cong-cu-tat";
export type KetQuaDungSucKhoe = { ok: true; nghiemTrong: boolean; loaiNghiemTrong: "co-do" | "gap-chuyen-gia" | null; mau: MauEmail } | { ok: false; lyDo: LyDoKhongDung };

const MUC: Record<string, { nhan: string; chu: string; nen: string; vien: string }> = {
  on: { nhan: "Ổn", chu: "#166534", nen: "#F0FDF4", vien: "#86EFAC" },
  cy: { nhan: "Nên chú ý", chu: m.camDam, nen: m.camNhat, vien: "#FDBA74" },
  gap: { nhan: "Nên gặp chuyên gia", chu: "#991B1B", nen: "#FEF2F2", vien: "#FCA5A5" },
};

const soViet = (n: number, leTe = 1) => (Math.round(n * 10 ** leTe) / 10 ** leTe).toString().replace(".", ",");
const hoa1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const phanTram = (v: number, tu: number, den: number) => Math.min(100, Math.max(0, ((v - tu) / (den - tu)) * 100));
const pc = (n: number) => `${Math.round(n * 10) / 10}%`;
const chuTuoi = (thang: number) => (thang < 24 ? `${thang} tháng tuổi` : `${Math.floor(thang / 12)} tuổi`);

// ───────────────────────── Biểu đồ dạng BẢNG ─────────────────────────
type Hinh = { html: string; text: string[] };

/** Thanh có dải khuyến nghị tô nền + mũi tên đánh dấu giá trị. `dai` tuỳ chọn. */
function thanDo(i: { tu: number; den: number; giaTri: number; dai?: readonly [number, number]; nhan: string; chuThich: string }): Hinh {
  const vi = phanTram(i.giaTri, i.tu, i.den);
  const a = i.dai ? phanTram(i.dai[0], i.tu, i.den) : 0;
  const b = i.dai ? phanTram(i.dai[1], i.tu, i.den) : 0;
  const o = (w: number, nen: string) => (w > 0 ? `<td width="${pc(w)}" bgcolor="${nen}" style="width:${pc(w)};background:${nen};height:14px;line-height:14px;font-size:0;">&nbsp;</td>` : "");
  const dai = i.dai ? o(a, m.vien) + o(b - a, "#C4B5FD") + o(100 - b, m.vien) : o(100, m.vien);
  const trai = Math.min(vi, 94);
  const mui = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="${pc(trai)}" style="width:${pc(trai)};font-size:0;line-height:0;">&nbsp;</td><td style="font-family:${FONT};font-size:12px;line-height:16px;color:${m.chu};white-space:nowrap;">&#9650; <b>${thoatHtml(i.nhan)}</b></td></tr></table>`;
  return {
    html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 12px 0;"><tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-radius:7px;"><tr>${dai}</tr></table>${mui}<p style="margin:2px 0 0 0;font-family:${FONT};font-size:12.5px;line-height:1.55;color:${m.chuPhu};">${thoatHtml(i.chuThich)}</p></td></tr></table>`,
    text: [`${i.nhan} ${i.chuThich}`],
  };
}

/** Cột ngang: nhãn · thanh tô theo % · chữ. */
function cotNgang(dong: { nhan: string; chu: string; gia: number; toiDa: number }[]): Hinh {
  const hang = dong
    .map((d) => {
      const w = Math.max(2, phanTram(d.gia, 0, d.toiDa));
      return `<tr><td width="26%" style="width:26%;padding:4px 6px 4px 0;font-family:${FONT};font-size:13px;color:${m.chu};">${thoatHtml(d.nhan)}</td><td style="padding:4px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${m.vien}" style="background:${m.vien};"><tr><td width="${pc(w)}" bgcolor="${m.tim}" style="width:${pc(w)};background:${m.tim};height:14px;line-height:14px;font-size:0;">&nbsp;</td><td style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td><td width="34%" style="width:34%;padding:4px 0 4px 8px;font-family:${FONT};font-size:13px;color:${m.chu};">${thoatHtml(d.chu)}</td></tr>`;
    })
    .join("");
  return { html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 12px 0;">${hang}</table>`, text: dong.map((d) => `${d.nhan}: ${d.chu}`) };
}

/** Dãy ô đếm (ngày, phần): ô đầy / nửa / trống + chữ. */
function oDem(tong: number, day: number, chuThich: string): Hinh {
  const o = Array.from({ length: tong }, (_, k) => {
    const nen = k < Math.floor(day) ? m.tim : k < day ? "#C4B5FD" : m.vien;
    return `<td width="${pc(100 / tong)}" style="width:${pc(100 / tong)};padding:0 2px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${nen}" style="background:${nen};height:18px;line-height:18px;font-size:0;border-radius:4px;">&nbsp;</td></tr></table></td>`;
  }).join("");
  return {
    html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 12px 0;"><tr>${o}</tr></table><p style="margin:-6px 0 12px 0;font-family:${FONT};font-size:12.5px;line-height:1.55;color:${m.chuPhu};">${thoatHtml(chuThich)}</p>`,
    text: [chuThich],
  };
}

const nhanLuaChon = (tl: TraLoi, id: string): string => LOI.find((x) => x.id === id)?.o?.find((o) => String(o[1]) === String(tl[id]))?.[0] ?? "";
const docSo = (v: unknown) => Number(String(v ?? "").trim().replace(",", "."));

/** Hình thói quen của công cụ — cùng dữ liệu và cùng chữ chú thích với `HinhThoiQuen` ở Public Site. */
function hinhThoiQuen(ma: MaCongCu, kq: KetQuaCongCu): Hinh | null {
  const { c, tl } = kq;
  if (ma === "giac-ngu" && Number.isFinite(c.gio)) {
    return thanDo({ tu: 4, den: 18, giaTri: c.gio, dai: c.kh, nhan: `Đã chọn: ${nhanLuaChon(tl, c.g === "u5" ? "ngu_u5" : "ngu_gio").toLowerCase()}.`, chuThich: `Dải tô đậm là khuyến nghị ${c.kh[0]}–${c.kh[1]} giờ cho tuổi này.` });
  }
  if (ma === "man-hinh") {
    const d = c.g === "u5" ? { nhan: "Mỗi ngày", id: "mh_u5" } : { nhan: "Ngày đi học", id: "mh_thuong" };
    return cotNgang([{ nhan: d.nhan, chu: nhanLuaChon(tl, d.id), gia: docSo(tl[d.id]), toiDa: 4 }]);
  }
  if (ma === "van-dong") {
    if (c.nl) return thanDo({ tu: 0, den: 420, giaTri: c.phutTuan, dai: [150, 300], nhan: `Đã chọn: ${nhanLuaChon(tl, "vd_tuan").toLowerCase()} mỗi tuần.`, chuThich: "Dải tô đậm là 150–300 phút vận động vừa mỗi tuần (WHO 2020)." });
    if (c.g !== "u5") return oDem(7, docSo(tl.vd60), `${tl.vd60} trong 7 ngày gần đây vận động đủ tổng cộng ít nhất 60 phút.`);
    return null;
  }
  if (ma === "dinh-duong" && tl.an_rq !== undefined) return oDem(5, docSo(tl.an_rq), `Rau và trái cây: đã chọn «${nhanLuaChon(tl, "an_rq").toLowerCase()}», mốc trên thẻ là 5 phần mỗi ngày.`);
  if (ma === "bmi" && c.nl && !c.mt) {
    return thanDo({ tu: 14, den: 36, giaTri: c.bmi, dai: [NG.thieu, NG.thua], nhan: `BMI ${soViet(c.bmi)}.`, chuThich: `Dải tô đậm là khoảng ${soViet(NG.thieu)} đến dưới ${soViet(NG.thua)} cho người trưởng thành châu Á.` });
  }
  return null;
}

// ───────────────────────── Khung WHO ─────────────────────────
const chuPhanVi = (p: DienGiaiWho["phanVi"]) => (p === null ? null : p === "duoi-1" ? "dưới phân vị 1" : p === "tren-99" ? "trên phân vị 99" : `khoảng phân vị ${p}`);

/** Cùng câu chữ và cùng nhánh với `KhungWho` ở Public Site (test `[FA-SK-WHO]` so với mã nguồn của nó). Không thêm nhãn hay ngưỡng. */
function khungWho(d: DienGiaiWho, soDo: string, duoiSo?: string): Hinh {
  const dv = d.chiSo === "bmi" ? "kg/m²" : "cm";
  const ten = d.chiSo === "bmi" ? "BMI theo tuổi" : "Chiều cao theo tuổi";
  const phanVi = chuPhanVi(d.phanVi);
  const ngoai = d.phanVi === null;
  const loiDiKham = ngoai ? "Ba mẹ đo lại một lần cho chắc; nếu số vẫn vậy, nên mang số đo đến bác sĩ." : null;
  const tom = d.nhan
    ? `Theo quy ước của WHO, mức này thuộc nhóm ${d.nhan.tiengViet}. Đây là phép so với bảng, không phải chẩn đoán; nên trao đổi với bác sĩ hoặc chuyên gia dinh dưỡng.`
    : d.coBangNhan
      ? d.chiSo === "bmi"
        ? "Mức này không thuộc nhóm thừa cân, béo phì hay gầy mà trang WHO nêu."
        : "Mức này không thấp hơn mốc mà WHO dùng để định nghĩa thấp còi."
      : "Sata Robo chỉ đưa vị trí trên bảng, không xếp nhóm cho tuổi này vì chưa đối chiếu được quy ước xếp nhóm từ nguồn WHO.";
  const chiTiet = `${soViet(d.giaTri)} ${dv} · điểm z ${soViet(d.z, 2)}${phanVi ? ` · ${phanVi}` : ""}`;
  const thang = thanDo({
    tu: -3,
    den: 3,
    giaTri: Math.max(-3, Math.min(3, d.z)),
    dai: [-2, 2],
    nhan: `z ${soViet(d.z, 2)}`,
    chuThich: `Thang điểm z (độ lệch chuẩn): 0 là mức giữa của bảng; ở tuổi ${d.thang} tháng, mức giữa là ${soViet(d.trungVi)} ${dv}, mốc −2 SD là ${soViet(d.tru2)} và +2 SD là ${soViet(d.cong2)} ${dv}.`,
  });
  const nguonVi = `Nguồn bảng: ${d.bang.ten}. Tuổi tính theo tháng tròn từ tháng và năm sinh, có thể lệch 1 tháng. Nếu còn băn khoăn, hỏi bác sĩ luôn là cách an toàn.`;
  const p = (s: string, kieu = "") => `<p style="margin:0 0 8px 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${m.chu};${kieu}">${s}</p>`;
  const html = [
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0;"><tr><td style="border:1px solid ${m.vien};border-radius:10px;padding:14px 16px;">`,
    `<p style="margin:0 0 8px 0;font-family:${FONT};font-size:16px;font-weight:700;color:${m.chu};">${thoatHtml(ten)} so với bảng WHO</p>`,
    !d.nhan && loiDiKham ? p(`<b>${thoatHtml(loiDiKham)}</b>`) : "",
    p(thoatHtml(tom)),
    d.nhan && loiDiKham ? p(`<b>${thoatHtml(loiDiKham)}</b>`) : "",
    p(`<b>${thoatHtml(soDo)}</b>`),
    duoiSo ? p(thoatHtml(duoiSo)) : "",
    p(`Chi tiết số liệu: ${thoatHtml(chiTiet)}`, "font-size:13px;"),
    ngoai ? p("Số này nằm ngoài khoảng ±3 SD, nơi WHO không quy đổi ra phân vị.", "font-size:13px;") : "",
    d.nhan ? p(`Quy ước xếp nhóm, nguyên văn: «${thoatHtml(d.nhan.nguyenVan)}» (${thoatHtml(d.nhan.nguonTen)}).`, "font-size:13px;") : "",
    thang.html,
    typeof d.phanVi === "number" ? p(`Nói dễ hiểu: trong 100 trẻ cùng tuổi, cùng giới theo bảng tham chiếu, khoảng ${d.phanVi} trẻ có chỉ số thấp hơn.`, "font-size:13px;") : "",
    p(thoatHtml(nguonVi), `font-size:12px;color:${m.chuPhu};`),
    `</td></tr></table>`,
  ].join("");
  const text = [
    `${ten} so với bảng WHO`,
    ...(!d.nhan && loiDiKham ? [loiDiKham] : []),
    tom,
    ...(d.nhan && loiDiKham ? [loiDiKham] : []),
    soDo,
    ...(duoiSo ? [duoiSo] : []),
    `Chi tiết số liệu: ${chiTiet}`,
    ...(ngoai ? ["Số này nằm ngoài khoảng ±3 SD, nơi WHO không quy đổi ra phân vị."] : []),
    ...(d.nhan ? [`Quy ước xếp nhóm, nguyên văn: «${d.nhan.nguyenVan}» (${d.nhan.nguonTen}).`] : []),
    ...thang.text,
    ...(typeof d.phanVi === "number" ? [`Nói dễ hiểu: trong 100 trẻ cùng tuổi, cùng giới theo bảng tham chiếu, khoảng ${d.phanVi} trẻ có chỉ số thấp hơn.`] : []),
    nguonVi,
  ];
  return { html, text };
}

// ───────────────────────── Linh kiện của thư ─────────────────────────
const tieuMuc = (s: string) => `<h2 style="margin:18px 0 8px 0;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:700;color:${m.chu};">${thoatHtml(s)}</h2>`;

function huyHieuMuc(ma: string, tieuDe: string): string {
  const k = MUC[ma];
  if (!k) return "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 12px 0;"><tr><td bgcolor="${k.nen}" style="background:${k.nen};border:1px solid ${k.vien};border-radius:8px;padding:8px 14px;font-family:${FONT};font-size:14px;line-height:1.4;color:${k.chu};"><b>${thoatHtml(tieuDe)}: ${thoatHtml(k.nhan)}</b></td></tr></table>`;
}

const hopDo = (tieuDe: string, thanChu: string): string =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 14px 0;"><tr><td bgcolor="#FEF2F2" style="background:#FEF2F2;border:1px solid #FCA5A5;border-radius:10px;padding:14px 16px;font-family:${FONT};font-size:15px;line-height:1.6;color:#7F1D1D;"><b style="font-size:16px;">${thoatHtml(tieuDe)}</b><br>${thanChu}</td></tr></table>`;

const CHU_GIOI_HAN = "Đây là thông tin tham khảo, không phải chẩn đoán và không thay thế bác sĩ.";
/** Owner 23/12/2026: bỏ «Gọi 115» khỏi Sức khỏe — chỉ còn lời khuyên đến cơ sở y tế. */
const CHU_KHAN_CAP = "Hãy đến cơ sở y tế gần nhất.";

/** Tuổi hợp lệ + `NguoiCongCu` đúng như `docTuoi` (không thêm luật nào). */
function nguoiTuDauVao(d: DauVaoSucKhoe) {
  const tangTruong = d.ma === "chieu-cao" || (d.ma === "bmi" && d.coWho);
  const tre = d.thang < THANG_NGUOI_LON;
  const treTangTruong = tangTruong && (d.ma === "chieu-cao" || tre);
  const hoiMangThai = d.thang >= THANG_NGUOI_LON && d.thang < 720;
  const mt = hoiMangThai && d.mt;
  return { tre, treTangTruong, canGioiTinh: treTangTruong && d.coWho, ng: { ns: nsTuThang(d.thang, d.homNay), gt: (mt ? "nu" : treTangTruong ? d.gt : "") as GioiTinh | "", mt } };
}

/** Dựng E02 từ KẾT QUẢ THẬT của lượt. Không đủ dữ liệu để có kết quả ⇒ `{ ok: false }` (bên gọi KHÔNG gửi thư kết quả; có thể gửi thư khác). */
export function mauE02KetQuaSucKhoe(p: ThamSoSucKhoe): KetQuaDungSucKhoe {
  const nd = NOI_DUNG[p.ma];
  if (!nd) return { ok: false, lyDo: "thieu-cau-tra-loi" };
  if (!Number.isInteger(p.thang) || p.thang < 0 || !dungDuocChoTuoi(p.ma, p.thang)) return { ok: false, lyDo: "tuoi-khong-hop-le" };
  if (p.ma === "chieu-cao" && !p.coWho) return { ok: false, lyDo: "cong-cu-tat" };
  const { tre, canGioiTinh, ng } = nguoiTuDauVao(p);
  if (canGioiTinh && !p.gt) return { ok: false, lyDo: "thieu-gioi-tinh" };
  const kq = ketQuaCongCu(p.ma, ng, p.tl);
  if (!kq) return { ok: false, lyDo: "thieu-cau-tra-loi" };

  const gioi = p.gt === "nam" || p.gt === "nu" ? p.gt : null;
  const whoBmi = p.coWho && p.ma === "bmi" && tre && gioi ? dienGiaiWho("bmi", gioi, kq.c.thang, kq.c.bmi) : null;
  const whoCao = p.coWho && p.ma === "chieu-cao" && gioi ? dienGiaiWho("cao", gioi, kq.c.thang, kq.c.cao) : null;
  if (p.ma === "chieu-cao" && !whoCao) return { ok: false, lyDo: "tuoi-khong-hop-le" }; // ngoài phạm vi bảng chuẩn: không bịa số

  const duocMoi = duocMoiSauKetQua({ coDo: kq.coDo, canHoTro: false, muc: kq.the ? [kq.the.muc] : [], whoKhuyenBacSi: whoKhuyenBacSi(whoBmi) || whoKhuyenBacSi(whoCao) });
  const nghiemTrong = !duocMoi;
  const loaiNghiemTrong = !nghiemTrong ? null : kq.coDo ? "co-do" : "gap-chuyen-gia";
  const url = p.urlXemLai ? urlHttpsTuyetDoi(p.urlXemLai, "urlXemLai") : null;

  // ── Ca có cờ đỏ: CHỈ an toàn + đi khám. Gợi ý thường (như Public Site) chỉ đọc sau khi được khám nên không đưa vào thư.
  if (loaiNghiemTrong === "co-do") {
    const tieuDe = "Thông tin an toàn quan trọng từ Sata Robo";
    const preheader = "Vui lòng đọc thông tin an toàn và liên hệ cơ sở y tế khi cần.";
    return {
      ok: true,
      nghiemTrong,
      loaiNghiemTrong,
      mau: dungMau({
        tieuDe,
        preheader,
        thanHtml: [
          tieuDeLon("Có dấu hiệu cần liên hệ y tế ngay"),
          doan("Chào gia đình mình,"),
          doan(`Trong công cụ «${thoatHtml(nd.ten)}» bạn vừa dùng tại Góc gia đình Sata Robo, bạn đã chọn một dấu hiệu cần lưu ý ngay về sức khỏe.`),
          hopDo("Cần liên hệ y tế ngay", `${thoatHtml(CHU_KHAN_CAP)} Đừng chờ hết bài hay chờ gợi ý trên website. Các gợi ý thông thường chỉ nên đọc sau khi đã được bác sĩ khám.`),
          hopLuuY(`<b>${thoatHtml(CHU_GIOI_HAN)}</b>`),
          ...(url ? [nutBam(url, "Xem lại thông tin an toàn"), dongLienKetDuPhong(url)] : []),
          doan(`Cần trao đổi thêm, bạn có thể gọi hoặc nhắn Zalo ${thoatHtml(DT)}.`),
          ghiChuRiengTu(),
        ],
        dongText: [
          "Chào gia đình mình,",
          "",
          `Trong công cụ «${nd.ten}» bạn vừa dùng tại Góc gia đình Sata Robo, bạn đã chọn một dấu hiệu cần lưu ý ngay về sức khỏe.`,
          "",
          `CẦN LIÊN HỆ Y TẾ NGAY: ${CHU_KHAN_CAP} Đừng chờ hết bài hay chờ gợi ý trên website. Các gợi ý thông thường chỉ nên đọc sau khi đã được bác sĩ khám.`,
          CHU_GIOI_HAN,
          ...(url ? ["", `Xem lại thông tin an toàn: ${url}`] : []),
          "",
          `Cần trao đổi thêm: gọi hoặc nhắn Zalo ${DT}.`,
          CHU_RIENG_TU,
        ],
      }),
    };
  }

  // ── Ca còn lại: kết quả đầy đủ. `gap-chuyen-gia` thêm lời đi khám và bỏ mọi khối cuối thư.
  const tuoiChu = chuTuoi(kq.c.thang);
  const doiTuong = tre ? `Con · ${tuoiChu}` : `Người lớn · ${tuoiChu}`;
  const soLieuGoc = kq.the ? soLieuHienThi(kq.the, { ng, tl: kq.tl, coWho: !!whoBmi }) : "";
  const soLieu = hoa1(soLieuGoc);
  const hinh = hinhThoiQuen(p.ma, kq);
  const mucThe = kq.the && kq.the.muc !== "chua" ? kq.the.muc : null;
  const dong = kq.the ? dongHienThi(kq.the, !!whoBmi) : [];
  const who = whoBmi ? khungWho(whoBmi, soLieu || `BMI ${soViet(whoBmi.giaTri)} kg/m²`) : whoCao ? khungWho(whoCao, `${soViet(whoCao.giaTri)} cm`, `${gioi === "nam" ? "Con trai" : "Con gái"} · ${whoCao.thang} tháng tuổi`) : null;
  const goiY = goiYTheoDoiTuong(nd, !tre);
  const cuoi = nghiemTrong ? null : p.khoiCuoi ? { html: p.khoiCuoi.html, text: [...p.khoiCuoi.text] } : p.urlQuaTang ? khoiQuaTang(p.urlQuaTang, p.tenQuaKhac) : null;
  const tieuDe = `Kết quả công cụ ${nd.ten} của gia đình bạn`;
  const preheader = nghiemTrong ? "Kết quả và lời khuyên nên gặp chuyên gia." : `Kết quả công cụ «${nd.ten}» bạn vừa dùng tại Góc gia đình Sata Robo.`;
  const loiDiKham = "Kết quả này thuộc nhóm nên được chuyên gia y tế xem xét. Bạn nên mang kết quả này tới bác sĩ hoặc cơ sở y tế gần nhất để được tư vấn.";
  const dsDong = dong.length
    ? `<ul style="margin:0 0 12px 0;padding:0 0 0 20px;">${dong.map((d) => `<li style="margin:0 0 8px 0;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${m.chu};">${thoatHtml(d.noiDung)}<br><span style="font-size:12px;color:${m.chuPhu};">${thoatHtml(d.chuaDuyet ? d.nguon : `Nguồn: ${d.nguon}`)}</span></li>`).join("")}</ul>`
    : "";
  const dsViec = `<ol style="margin:0 0 12px 0;padding:0 0 0 22px;">${goiY.viecLam.map((v) => `<li style="margin:0 0 6px 0;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${m.chu};">${thoatHtml(v)}</li>`).join("")}</ol>`;

  return {
    ok: true,
    nghiemTrong,
    loaiNghiemTrong,
    mau: dungMau({
      tieuDe,
      preheader,
      thanHtml: [
        ...(nghiemTrong ? [] : [anhRobot()]),
        tieuDeLon(`Kết quả: ${nd.ten.charAt(0).toLowerCase()}${nd.ten.slice(1)}`),
        doan("Chào gia đình mình,"),
        doan(`Đây là kết quả công cụ «${thoatHtml(nd.ten)}» bạn vừa dùng tại Góc gia đình Sata Robo. ${thoatHtml(doiTuong)}.`),
        ...(nghiemTrong ? [hopDo("Nên gặp chuyên gia", `${thoatHtml(loiDiKham)} Nếu có dấu hiệu đáng lo ngại hoặc cần hỗ trợ khẩn cấp: ${thoatHtml(CHU_KHAN_CAP.toLowerCase())}`)] : []),
        ...(mucThe ? [huyHieuMuc(mucThe, nd.ten)] : []),
        ...(who ? [] : soLieu ? [doan(`<b>${thoatHtml(soLieu)}</b>`)] : []),
        ...(hinh ? [hinh.html] : []),
        ...(who ? [who.html] : []),
        ...(dong.length ? [tieuMuc("Hiểu kết quả"), dsDong] : []),
        hopLuuY(`<b>Giới hạn của công cụ:</b> ${thoatHtml(nd.gioiHan)} ${thoatHtml(CHU_GIOI_HAN)}`),
        tieuMuc("Việc làm được ngay"),
        dsViec,
        tieuMuc("Cả nhà cùng làm"),
        doan(thoatHtml(goiY.caNha)),
        ...(url ? [nutBam(url, "Xem lại kết quả trên website", "phu"), dongLienKetDuPhong(url)] : []),
        ghiChuRiengTu(),
        ...(cuoi ? [cuoi.html] : []),
      ],
      dongText: [
        "Chào gia đình mình,",
        "",
        `Đây là kết quả công cụ «${nd.ten}» bạn vừa dùng tại Góc gia đình Sata Robo. ${doiTuong}.`,
        ...(nghiemTrong ? ["", `NÊN GẶP CHUYÊN GIA: ${loiDiKham} Nếu có dấu hiệu đáng lo ngại hoặc cần hỗ trợ khẩn cấp: ${CHU_KHAN_CAP.toLowerCase()}`] : []),
        ...(mucThe ? ["", `${nd.ten}: ${MUC[mucThe]!.nhan}`] : []),
        ...(who ? [] : soLieu ? [soLieu] : []),
        ...(hinh ? ["", ...hinh.text] : []),
        ...(who ? ["", ...who.text] : []),
        ...(dong.length ? ["", "Hiểu kết quả:", ...dong.map((d) => `- ${d.noiDung} (${d.chuaDuyet ? d.nguon : `Nguồn: ${d.nguon}`})`)] : []),
        "",
        `Giới hạn của công cụ: ${nd.gioiHan} ${CHU_GIOI_HAN}`,
        "",
        "Việc làm được ngay:",
        ...goiY.viecLam.map((v, k) => `${k + 1}. ${v}`),
        "",
        `Cả nhà cùng làm: ${goiY.caNha}`,
        ...(url ? ["", `Xem lại kết quả trên website: ${url}`] : []),
        "",
        CHU_RIENG_TU,
        ...(cuoi ? cuoi.text : []),
      ],
    }),
  };
}

const CHU_RIENG_TU = "Thư có thông tin sức khỏe của gia đình, chỉ gửi tới email đã được xác minh. Vui lòng không chuyển tiếp thư cho người khác. Bạn nhận thư này vì đã yêu cầu nhận kết quả qua email.";
function ghiChuRiengTu(): string {
  return doan(thoatHtml(CHU_RIENG_TU), "font-size:12.5px;color:#4B5563;");
}

