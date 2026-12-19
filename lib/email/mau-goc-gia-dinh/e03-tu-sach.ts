// lib/email/mau-goc-gia-dinh/e03-tu-sach.ts — E03 «Tủ sách» THEO LỚP của con (Owner 03/12 §2): thư mang NỘI DUNG dùng được ngay, không chỉ liên kết. THUẦN: không DB, không đồng hồ, không env.
//
// Nguồn nội dung = tài liệu do Sata Robo sở hữu CÓ SẴN trong repo (không sách bên thứ ba, không URL R2, không tệp đính kèm):
//   · `THU_THACH` (30 thử thách tự biên soạn, khoá theo NHÓM TUỔI 6–7 / 8–9 / 10–12) — chỉ lấy câu mà ĐỀ TỰ ĐỦ BẰNG CHỮ (email không vẽ được hình);
//   · `HOAT_DONG_STEM` (21 hoạt động STEM tại nhà, khoá theo khoảng tuổi) — in đủ vật liệu, bước làm, câu hỏi gợi mở, giải thích, an toàn.
// Chọn món bằng DỮ LIỆU (loại đề, khoảng tuổi), không ghi cứng mã. Mọi con số/tên trong thư đến thẳng từ hai nguồn trên.
//
// QUY ĐỔI LỚP → NHÓM TUỔI là SUY DIỄN (repo khoá nội dung theo tuổi, không theo lớp): lớp N ≈ N+5 tuổi. Lớp 1–2 → 6–7, lớp 3–4 → 8–9, lớp 5–7 → 10–12
// (khớp ngưỡng «lớp ≤ 2» của `lib/disc/ho-so.ts`). Thư luôn ghi rõ «biên soạn cho nhóm … tuổi». Cần Ban Đào tạo/Owner xác nhận bảng này.
//
// TRUNG THỰC: không đủ dữ liệu lớp ⇒ KHÔNG bịa theo lớp:
//   · lớp chưa biết  ⇒ `gioi-han` / `thieu-lop`: chỉ một hoạt động mà chính dữ liệu ghi phủ cả dải 6–12 tuổi, gắn nhãn «chưa chọn theo lớp»;
//   · lớp ngoài phạm vi (mầm non, lớp 8–12) ⇒ `gioi-han` / `ngoai-pham-vi`: nói thẳng chưa có bộ phù hợp, không gửi bộ khác thay thế.
// Riêng tư: thư KHÔNG có tên/định danh của con; chỉ nhãn «lớp N». Chủ đề và preheader TĨNH. Chỉ gửi tới email ĐÃ XÁC MINH — việc đó là của bên gọi.
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { HOAT_DONG_STEM, type HoatDong } from "@/lib/goc-gia-dinh/qua/tu-sach-stem";
import { THU_THACH, deBai, type NhomTuoi, type ThuThach } from "@/lib/goc-gia-dinh/qua/tu-sach-thu-thach";
import { MAU_THUONG_HIEU, thoatHtml } from "../khung-thuong-hieu";
import { khoiCongHocVien, type ThamSoKhoiCong } from "./khoi-cong-hoc-vien";
import { anhRobot, doan, dungMau, hopLuuY, khoiQuaTang, tieuDeLon, type MauEmail } from "./thanh-phan";

const DT = SATA_ROBO_PHONE.hien;
const m = MAU_THUONG_HIEU;
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const TIEU_DE_E03 = "Bộ tài liệu Tủ sách dành cho con";
export const PREHEADER_E03 = "Thử thách tư duy và hoạt động STEM đọc ngay trong thư, chọn theo lớp của con.";

/** Quy đổi lớp → nhóm tuổi biên soạn. SUY DIỄN (lớp N ≈ N+5 tuổi), xem đầu tệp. Lớp ngoài bảng không có nhóm. */
export const NHOM_THEO_LOP: Readonly<Record<string, NhomTuoi>> = { "1": "6-7", "2": "6-7", "3": "8-9", "4": "8-9", "5": "10-12", "6": "10-12", "7": "10-12" };
const KHOANG_TUOI: Readonly<Record<NhomTuoi, readonly [number, number]>> = { "6-7": [6, 7], "8-9": [8, 9], "10-12": [10, 12] };
/** Dải tuổi chung của toàn bộ nội dung (dùng cho ca thiếu lớp). */
const DAI_CHUNG: readonly [number, number] = [6, 12];

export const SO_THU_THACH_TOI_DA = 6;
export const SO_HOAT_DONG = 3;

/** Dạng đề mà `deBai` viết ĐỦ BẰNG CHỮ. Các dạng còn lại nói «hình bên / lưới bên / tấm bìa bên» — email không vẽ được ⇒ không dùng. */
const DANG_DE_TU_DU: ReadonlySet<string> = new Set(["day-so", "day-hinh", "xep-hang", "chia-do", "quay-huong", "dau-chan", "tra-tien", "bat-tay", "cua-go", "can-thang-bang", "tuoi", "thu-trong-tuan", "doi-cau", "dem-chu-nhat", "duong-ngan"]);

export type PhanLoaiLop = { kieu: "nhom"; nhom: NhomTuoi; lop: string } | { kieu: "thieu-lop" } | { kieu: "ngoai-pham-vi"; nhan: string };

/** Nhận lớp ở dạng `BacHoc` ("MN","1".."12") hoặc số nguyên 1–12. Mọi thứ khác (null, rác, 2.5, NaN, 13) = KHÔNG BIẾT lớp, không đoán. */
export function phanLoaiLop(v: unknown): PhanLoaiLop {
  const s = typeof v === "number" ? (Number.isInteger(v) ? String(v) : "") : typeof v === "string" ? v.trim() : "";
  if (!(BAC_HOC as readonly string[]).includes(s)) return { kieu: "thieu-lop" };
  const nhom = NHOM_THEO_LOP[s];
  if (nhom) return { kieu: "nhom", nhom, lop: s };
  return { kieu: "ngoai-pham-vi", nhan: s === "MN" ? "mầm non" : `lớp ${s}` };
}

/** «6–10 tuổi» → [6, 10]. Không đọc được ⇒ null (test đòi MỌI hoạt động đọc được). */
export function docKhoangTuoi(chu: string): readonly [number, number] | null {
  const kq = /^(\d{1,2})\s*[–-]\s*(\d{1,2})\s*tuổi$/.exec(chu.trim());
  if (!kq) return null;
  const a = Number(kq[1]);
  const b = Number(kq[2]);
  return a <= b ? [a, b] : null;
}

const phuToanDai = (h: HoatDong, [tu, den]: readonly [number, number]): boolean => {
  const k = docKhoangTuoi(h.tuoi);
  return k !== null && k[0] <= tu && k[1] >= den;
};

/** Thử thách của nhóm, đề tự đủ bằng chữ, dễ → khó, tối đa `SO_THU_THACH_TOI_DA`. */
export function chonThuThach(nhom: NhomTuoi): ThuThach[] {
  return THU_THACH.filter((t) => t.nhom === nhom && DANG_DE_TU_DU.has(t.du.loai))
    .map((t, i) => ({ t, i }))
    .sort((a, b) => a.t.doKho - b.t.doKho || a.i - b.i)
    .slice(0, SO_THU_THACH_TOI_DA)
    .map((x) => x.t);
}

/** Hoạt động STEM mà khoảng tuổi ghi trong dữ liệu PHỦ TOÀN BỘ nhóm (không lấy hoạt động chỉ vừa một phần nhóm). */
export function chonHoatDong(nhom: NhomTuoi): HoatDong[] {
  return HOAT_DONG_STEM.filter((h) => phuToanDai(h, KHOANG_TUOI[nhom])).slice(0, SO_HOAT_DONG);
}

/** Hoạt động mà dữ liệu ghi phủ cả dải 6–12 tuổi — chỉ dùng cho ca chưa biết lớp. */
export function chonHoatDongChung(): HoatDong[] {
  return HOAT_DONG_STEM.filter((h) => phuToanDai(h, DAI_CHUNG)).slice(0, 1);
}

// ───────────────────────── dựng khối HTML/text ─────────────────────────
type Khoi = { html: string; text: string[] };

const tieuMuc = (chu: string): string => `<h2 style="margin:22px 0 8px 0;font-family:${FONT};font-size:18px;line-height:1.35;font-weight:700;color:${m.chu};border-bottom:2px solid ${m.cam};padding-bottom:4px;">${thoatHtml(chu)}</h2>`;
const mucNho = (chu: string): string => `<p style="margin:12px 0 4px 0;font-family:${FONT};font-size:14px;line-height:1.5;font-weight:700;color:${m.chu};">${thoatHtml(chu)}</p>`;
const dsDanhSach = (tag: "ul" | "ol", muc: readonly string[]): string =>
  `<${tag} style="margin:0 0 10px 0;padding:0 0 0 22px;font-family:${FONT};font-size:14.5px;line-height:1.65;color:${m.chu};">${muc.map((x) => `<li style="margin:0 0 3px 0;">${thoatHtml(x)}</li>`).join("")}</${tag}>`;
const the = (trong: string): string => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px 0;"><tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border:1px solid ${m.vien};border-radius:10px;padding:12px 14px;">${trong}</td></tr></table>`;
const sao = (n: 1 | 2 | 3): string => `Mức ${n}/3`;

function khoiThuThach(ds: readonly ThuThach[], nhom: NhomTuoi): Khoi {
  const nhan = nhom.replace("-", "–");
  const html = [
    tieuMuc(`Thử thách tư duy · nhóm ${nhan} tuổi`),
    doan("Con thử tự giải trước, ba mẹ chưa xem đáp án ngay nhé. Đáp án và lời giải nằm ở cuối thư.", "font-size:14px;"),
    ...ds.map((t, i) =>
      the(
        `<p style="margin:0 0 4px 0;font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${m.chu};">Thử thách ${i + 1} · ${thoatHtml(t.ten)}</p>` +
          `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:12.5px;line-height:1.4;color:${m.chuPhu};">Kỹ năng: ${thoatHtml(t.kyNang)} · ${sao(t.doKho)}</p>` +
          `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.65;color:${m.chu};">${thoatHtml(deBai(t.du))}</p>`,
      ),
    ),
  ].join("");
  const text = ["", `THỬ THÁCH TƯ DUY · NHÓM ${nhan} TUỔI`, "Con thử tự giải trước; đáp án và lời giải ở cuối thư.", ...ds.flatMap((t, i) => ["", `Thử thách ${i + 1} · ${t.ten} (Kỹ năng: ${t.kyNang} · ${sao(t.doKho)})`, deBai(t.du)])];
  return { html, text };
}

function khoiHoatDong(ds: readonly HoatDong[], tieuDeMuc: string): Khoi {
  const html = [
    tieuMuc(tieuDeMuc),
    ...ds.map((h, i) =>
      the(
        `<p style="margin:0 0 2px 0;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:700;color:${m.chu};">Hoạt động ${i + 1} · ${thoatHtml(h.ten)}</p>` +
          `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:12.5px;line-height:1.4;color:${m.chuPhu};">${thoatHtml(h.tuoi)} · khoảng ${h.phut} phút · ${h.canNguoiLon ? "CẦN người lớn cùng làm" : "con tự làm, người lớn để mắt"}</p>` +
          `<p style="margin:0 0 4px 0;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${m.chu};"><b>Mục tiêu:</b> ${thoatHtml(h.mucTieu)}</p>` +
          mucNho("Chuẩn bị") +
          dsDanhSach("ul", h.vatLieu) +
          mucNho("Các bước") +
          dsDanhSach("ol", h.buoc) +
          mucNho("Hỏi con") +
          dsDanhSach("ul", h.hoi) +
          `<p style="margin:0 0 8px 0;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${m.chu};"><b>Vì sao như vậy:</b> ${thoatHtml(h.viSao)}</p>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${m.camNhat}" style="background:${m.camNhat};border-radius:8px;padding:10px 12px;font-family:${FONT};font-size:14px;line-height:1.6;color:${m.chu};"><b>An toàn:</b> ${thoatHtml(h.anToan)}${h.canNguoiLon ? " Hoạt động này cần người lớn cùng làm." : ""}</td></tr></table>`,
      ),
    ),
  ].join("");
  const text = [
    "",
    tieuDeMuc.toUpperCase(),
    ...ds.flatMap((h, i) => [
      "",
      `Hoạt động ${i + 1} · ${h.ten}`,
      `${h.tuoi} · khoảng ${h.phut} phút · ${h.canNguoiLon ? "CẦN người lớn cùng làm" : "con tự làm, người lớn để mắt"}`,
      `Mục tiêu: ${h.mucTieu}`,
      "Chuẩn bị:",
      ...h.vatLieu.map((v) => `- ${v}`),
      "Các bước:",
      ...h.buoc.map((b, j) => `${j + 1}. ${b}`),
      "Hỏi con:",
      ...h.hoi.map((q) => `- ${q}`),
      `Vì sao như vậy: ${h.viSao}`,
      `An toàn: ${h.anToan}${h.canNguoiLon ? " Hoạt động này cần người lớn cùng làm." : ""}`,
    ]),
  ];
  return { html, text };
}

function khoiDapAn(ds: readonly ThuThach[]): Khoi {
  const html = [
    tieuMuc("Đáp án và lời giải"),
    doan("Chỉ xem sau khi con đã thử xong.", "font-size:14px;"),
    ...ds.map(
      (t, i) =>
        `<p style="margin:0 0 10px 0;font-family:${FONT};font-size:14.5px;line-height:1.65;color:${m.chu};"><b>Thử thách ${i + 1} · ${thoatHtml(t.ten)}:</b> đáp án <b>${thoatHtml(t.dapAn)}</b>. ${thoatHtml(t.giai)}</p>`,
    ),
  ].join("");
  const text = ["", "ĐÁP ÁN VÀ LỜI GIẢI", ...ds.map((t, i) => `Thử thách ${i + 1} · ${t.ten}: đáp án ${t.dapAn}. ${t.giai}`)];
  return { html, text };
}

export type ThamSoE03TheoLop = {
  /** Lớp THẬT của con từ hồ sơ gia đình: `BacHoc` ("MN","1".."12") hoặc số nguyên. `null`/không rõ ⇒ ca thiếu lớp (thư giới hạn, không bịa). */
  bacHoc: string | number | null;
  /**
   * Email nhận thư ĐÃ được xác minh phù hợp (W4 cung cấp hàm kiểm). MẶC ĐỊNH `false` ⇒ FAIL-CLOSED: thư chỉ nói chưa xác minh, KHÔNG có lớp/nội dung theo lớp,
   * KHÔNG có khối tài khoản (không bao giờ in mật khẩu khởi tạo ra thư cho email chưa xác minh). Hàm này THUẦN, không phải điểm gửi.
   */
  emailDaXacMinh?: boolean;
  /** Khối «cổng học viên» dùng chung của khung W1 (`khoiCongHocVien`): có ⇒ thắng `khoiCuoi`/`urlQuaTang`. */
  cong?: ThamSoKhoiCong;
  /** Khối cuối thư do bên gọi dựng sẵn (khối «cổng học viên» của khung dùng chung cho tài khoản mới/đã có). Có ⇒ thay khối quà mặc định. */
  khoiCuoi?: { html: string; text: readonly string[] };
  /** Khi KHÔNG có `khoiCuoi`: trang bộ quà → khối «Rất nhiều món quà khác…» + nút. Không truyền ⇒ không có khối. */
  urlQuaTang?: string;
  tenQuaKhac?: readonly string[];
};

export type KetQuaE03 =
  | { kieu: "day-du"; nhom: NhomTuoi; lop: string; soThuThach: number; soHoatDong: number; mau: MauEmail }
  | { kieu: "gioi-han"; lyDo: "thieu-lop" | "ngoai-pham-vi" | "chua-xac-minh"; mau: MauEmail };

const LY_DO_NHAN = "Bạn nhận thư này vì đã yêu cầu tài liệu tại Tủ sách Góc gia đình Sata Robo. Thư chỉ phục vụ yêu cầu đó; việc nhận tài liệu không đăng ký bạn nhận tin quảng cáo hay tư vấn.";
const GHI_CHU_NOI_DUNG = "Tài liệu do Sata Robo biên soạn. Hoạt động STEM chỉ mang tính trải nghiệm tại nhà: luôn có người lớn bên cạnh và làm theo phần «An toàn» của từng hoạt động.";

function ghep(p: ThamSoE03TheoLop, dau: Khoi[]): MauEmail {
  const cuoi: Khoi | null = p.cong ? khoiCongHocVien(p.cong) : p.khoiCuoi ? { html: p.khoiCuoi.html, text: ["", ...p.khoiCuoi.text] } : p.urlQuaTang ? khoiQuaTang(p.urlQuaTang, p.tenQuaKhac) : null;
  return dungMau({
    tieuDe: TIEU_DE_E03,
    preheader: PREHEADER_E03,
    thanHtml: [...dau.map((k) => k.html), hopLuuY(thoatHtml(`${GHI_CHU_NOI_DUNG} ${LY_DO_NHAN}`)), ...(cuoi ? [cuoi.html] : [])],
    dongText: [...dau.flatMap((k) => k.text), "", GHI_CHU_NOI_DUNG, LY_DO_NHAN, ...(cuoi ? cuoi.text : [])],
  });
}

const dauThu = (tieuDeLonChu: string, ...doanChu: string[]): Khoi => ({
  html: [anhRobot(), tieuDeLon(tieuDeLonChu), doan("Chào gia đình mình,"), ...doanChu.map((d) => doan(thoatHtml(d)))].join(""),
  text: ["Chào gia đình mình,", "", ...doanChu],
});

export function mauE03TuSachTheoLop(p: ThamSoE03TheoLop): KetQuaE03 {
  // FAIL-CLOSED: chưa xác minh email ⇒ không đụng tới lớp của con, không khối tài khoản/mật khẩu, không khối quà.
  if (p.emailDaXacMinh !== true) {
    const dau = dauThu(
      "Tủ sách: cần xác minh email trước khi gửi bộ tài liệu",
      "Sata Robo chưa xác minh được địa chỉ email này nên chưa gửi bộ tài liệu theo lớp của con. Vui lòng xác minh email rồi yêu cầu lại tại Tủ sách.",
      `Cần hỗ trợ, bạn gọi hoặc nhắn Zalo ${DT}.`,
    );
    return { kieu: "gioi-han", lyDo: "chua-xac-minh", mau: dungMau({ tieuDe: TIEU_DE_E03, preheader: PREHEADER_E03, thanHtml: [dau.html, hopLuuY(thoatHtml(LY_DO_NHAN))], dongText: [...dau.text, "", LY_DO_NHAN] }) };
  }
  const pl = phanLoaiLop(p.bacHoc);

  if (pl.kieu === "nhom") {
    const nhan = pl.nhom.replace("-", "–");
    const thuThach = chonThuThach(pl.nhom);
    const hoatDong = chonHoatDong(pl.nhom);
    if (thuThach.length === 0 || hoatDong.length === 0) throw new Error(`[email-ggd] E03: nguồn nội dung không có món cho nhóm ${pl.nhom}`);
    const dau = dauThu(`Tủ sách cho bé lớp ${pl.lop}`, `Đây là bộ thử thách và hoạt động Sata Robo biên soạn cho nhóm ${nhan} tuổi, chọn theo lớp ${pl.lop} của con. Mọi nội dung đọc và dùng được ngay trong thư này.`);
    const a = khoiThuThach(thuThach, pl.nhom);
    const b = khoiHoatDong(hoatDong, `Hoạt động STEM tại nhà · nhóm ${nhan} tuổi`);
    const c = khoiDapAn(thuThach);
    return { kieu: "day-du", nhom: pl.nhom, lop: pl.lop, soThuThach: thuThach.length, soHoatDong: hoatDong.length, mau: ghep(p, [dau, a, b, c]) };
  }

  if (pl.kieu === "thieu-lop") {
    const chung = chonHoatDongChung();
    const dau = dauThu(
      "Tủ sách: một hoạt động dùng được cho nhiều lứa tuổi",
      "Sata Robo chưa có thông tin lớp của con nên chưa chọn bộ tài liệu theo lớp. Để không gửi sai lứa tuổi, thư này chỉ có một hoạt động mà tài liệu ghi là phù hợp cho cả dải 6–12 tuổi.",
      `Khi có lớp của con, gia đình có thể nhận bộ thử thách và hoạt động chọn đúng lớp. Cần hỗ trợ, bạn gọi hoặc nhắn Zalo ${DT}.`,
    );
    const b = khoiHoatDong(chung, "Hoạt động chung · chưa chọn theo lớp");
    return { kieu: "gioi-han", lyDo: "thieu-lop", mau: ghep(p, chung.length ? [dau, b] : [dau]) };
  }

  const dau = dauThu(
    "Tủ sách chưa có bộ phù hợp cho lứa tuổi này",
    `Bộ tài liệu Tủ sách hiện được biên soạn cho các bé học lớp 1–7 (khoảng 6–12 tuổi). Với ${pl.nhan}, Sata Robo chưa có bộ phù hợp để gửi, và chúng tôi không gửi bộ khác thay thế để tránh sai lứa tuổi.`,
    `Bạn cần tư vấn thêm, vui lòng gọi hoặc nhắn Zalo ${DT}.`,
  );
  return { kieu: "gioi-han", lyDo: "ngoai-pham-vi", mau: ghep(p, [dau]) };
}
