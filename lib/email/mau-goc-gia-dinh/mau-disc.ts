// lib/email/mau-goc-gia-dinh/mau-disc.ts — E01 DISC: thư HIỂN THỊ TRỰC TIẾP kết quả của ba/mẹ và con (FA, Owner 03/12 §2). THUẦN: không DB, không đồng hồ, không env.
//
// Nhận KẾT QUẢ THẬT của đúng lượt (`KetQuaCongKhai` — đúng kiểu máy chủ dựng bằng `dungKetQuaCongKhaiTuBai`); KHÔNG tự chấm, KHÔNG đổi thuật toán/ngưỡng.
// MỌI quyết định «bày chữ nào» lấy từ `docTheoDiem` / `ghepDoiTheoDiem` (`lib/disc/chu-theo-diem.ts`) — cùng hàm màn web, hồ sơ và PDF dùng.
//   · Có điểm hợp lệ  ⇒ Robot (TÊN, không ảnh riêng từng nhóm: repo CHƯA có ảnh chính thức theo nhóm), thanh điểm BẢNG (td width %, không JS, không SVG),
//     diễn giải xu hướng, gợi ý giao tiếp (con) / tự chăm mình (ba mẹ).
//   · Trả lời phẳng (độ phân hoá thấp) ⇒ BÁO CÁO GIỚI HẠN trung thực: không điểm, không Robot — chữ lấy nguyên từ `gioiHan` do máy chủ dựng.
//   · Thiếu kết quả (null) ⇒ ném lỗi: KHÔNG dựng kết quả giả.
// QUYỀN RIÊNG TƯ: thư chứa kết quả của trẻ ⇒ chỉ dựng khi bên gọi xác nhận `emailDaXacMinh: true`. Chưa xác minh ⇒ ném lỗi (thà không gửi);
// bên gọi quay về thư liên kết `mauE01HoSoRobot`. Thư KHÔNG có tên/ngày sinh/lớp của trẻ; mọi URL ảnh là ảnh chung của thương hiệu.
import { docTheoDiem, ghepDoiTheoDiem, type CachDoc } from "@/lib/disc/chu-theo-diem";
import type { KetQuaCongKhai, KetQuaMotNguoi, MaNhom, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import { MAU_THUONG_HIEU, URL_WEBSITE, thoatHtml } from "../khung-thuong-hieu";
import { khoiCongHocVien, type TaiKhoanEmail } from "./khoi-cong-hoc-vien";
import { anhRobot, doan, dungMau, hopLuuY, tieuDeLon, type MauEmail } from "./thanh-phan";

const m = MAU_THUONG_HIEU;
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
/** Màu thanh theo nhóm; nhãn chữ + số điểm luôn đi kèm nên không dựa vào màu. */
const MAU_NHOM: Record<MaNhom, string> = { D: "#DC2626", I: "#EA580C", S: "#16A34A", C: "#2563EB" };
const THU_TU: readonly MaNhom[] = ["D", "I", "S", "C"];

export type ThamSoE01KetQua = {
  /** Kết quả THẬT của lượt (cả hai người). `null` ⇒ không dựng (không có kết quả giả). */
  ketQua: KetQuaCongKhai | null;
  /** Email nhận đã được xác minh phù hợp. `false` ⇒ KHÔNG dựng thư chứa dữ liệu của trẻ. */
  emailDaXacMinh: boolean;
  taiKhoan: TaiKhoanEmail;
  /** CTA «Khám phá bộ quà tặng» (`urlCongPhuHuynh…`). */
  urlQuaTang: string;
  urlDangNhap?: string;
};

const h2 = (chu: string) => `<h2 style="margin:22px 0 8px 0;font-family:${FONT};font-size:18px;line-height:1.35;font-weight:700;color:${m.chu};">${thoatHtml(chu)}</h2>`;
const h3 = (chu: string) => `<p style="margin:14px 0 4px 0;font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${m.chu};">${thoatHtml(chu)}</p>`;
const dsGach = (ds: readonly string[]) => `<ul style="margin:0 0 12px 0;padding:0 0 0 20px;font-family:${FONT};font-size:14.5px;line-height:1.65;color:${m.chu};">${ds.map((t) => `<li style="margin:0 0 4px 0;">${thoatHtml(t)}</li>`).join("")}</ul>`;
const dongP = (chu: string, kieu = "") => doan(thoatHtml(chu), kieu);

/** Một thanh điểm bằng BẢNG: hai ô `width` theo %, không ảnh/JS/SVG. Điểm 0 ⇒ chỉ ô nền; 100 ⇒ chỉ ô màu. */
export function thanhDiem(n: NhomHienThi, diem: number): string {
  const d = Math.max(0, Math.min(100, Math.round(diem)));
  const o = (w: number, mau: string) => `<td width="${w}%" bgcolor="${mau}" style="width:${w}%;background:${mau};height:12px;line-height:12px;font-size:1px;">&nbsp;</td>`;
  const thanh = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${d > 0 ? o(d, MAU_NHOM[n.ma]) : ""}${d < 100 ? o(100 - d, "#E5E7EB") : ""}</tr></table>`;
  return `<tr><td style="padding:5px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-family:${FONT};font-size:14px;line-height:1.4;color:${m.chu};padding:0 0 3px 0;"><b>${thoatHtml(n.ten)}</b> <span style="color:${m.chuPhu};">· ${thoatHtml(n.nhanVat)}</span></td><td align="right" style="font-family:${FONT};font-size:14px;line-height:1.4;font-weight:700;color:${m.chu};padding:0 0 3px 8px;white-space:nowrap;">${d}/100</td></tr><tr><td colspan="2">${thanh}</td></tr></table></td></tr>`;
}

/**
 * Ảnh Robot CHÍNH THỨC theo nhóm (cùng bộ ảnh `public/pub` của trang giới thiệu DISC và kho quà). URL cố định theo MÃ NHÓM — không chứa dữ liệu của trẻ.
 * GIỚI HẠN: các ảnh này chỉ có dạng WebP trong repo; Outlook bản máy tính KHÔNG hiện WebP ⇒ ở đó chỉ thấy khung `alt` (tên Robot vẫn in thành chữ ngay cạnh).
 * Gmail/Apple Mail/Outlook web/Outlook mobile hiện được. Không tự sinh PNG mới (cần bản PNG chính thức nếu muốn phủ Outlook máy tính).
 */
export const urlAnhRobotNhom = (ma: MaNhom): string => `${URL_WEBSITE}/pub/${ANH_ROBOT[ma]}.webp`;
const anhRobotNhom = (n: NhomHienThi): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 8px auto;"><tr><td align="center" style="padding:0 6px;"><img src="${urlAnhRobotNhom(n.ma)}" width="96" height="96" alt="${thoatHtml(n.nhanVat)}, Robot tính cách nhóm ${thoatHtml(n.ten)} của Sata Robo" style="display:block;border:0;outline:none;width:96px;height:96px;"></td></tr></table>`;

const nhomTheoThuTu = (nhom: readonly NhomHienThi[]): NhomHienThi[] => THU_TU.map((ma) => nhom.find((n) => n.ma === ma)).filter((n): n is NhomHienThi => !!n);

const bieuDo = (nhom: readonly NhomHienThi[], diem: Record<MaNhom, number>): string =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px 0;">${nhomTheoThuTu(nhom).map((n) => thanhDiem(n, diem[n.ma])).join("")}</table>`;

type Phan = { html: string[]; text: string[] };

function phanMotNguoi(k: KetQuaMotNguoi, nhom: readonly NhomHienThi[], tieuDe: string): Phan {
  const html: string[] = [h2(tieuDe)];
  const text: string[] = ["", tieuDe.toUpperCase()];
  if (!k.ok) {
    const g = k.gioiHan;
    html.push(hopLuuY(`<b>${thoatHtml(g.tieuDe)}</b><br>${thoatHtml(g.lyDo)}`), dongP(g.luuY));
    text.push(g.tieuDe, g.lyDo, g.luuY);
    if (g.goiY.length) {
      html.push(h3("Gợi ý chung để trò chuyện"), dsGach(g.goiY.map((x) => x.noiDung)));
      text.push("Gợi ý chung để trò chuyện:", ...g.goiY.map((x) => `- ${x.noiDung}`));
    }
    return { html, text };
  }
  const cd: CachDoc = docTheoDiem(k, nhom);
  html.push(`<p style="margin:0 0 8px 0;font-family:${FONT};font-size:16px;line-height:1.5;font-weight:700;color:${m.tim};">${thoatHtml(cd.tieuDe)}</p>`);
  text.push(cd.tieuDe);
  if (cd.neuTen.length) {
    const ten = cd.neuTen.map((n) => n.nhanVat).join(" · ");
    html.push(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>${cd.neuTen.slice(0, 2).map((n) => `<td>${anhRobotNhom(n)}</td>`).join("")}</tr></table>`, dongP(`Robot tính cách: ${ten}`, "font-weight:700;"));
    text.push(`Robot tính cách: ${ten}`);
  }
  html.push(bieuDo(nhom, k.diem));
  text.push(...nhomTheoThuTu(nhom).map((n) => `${n.ten} (${n.nhanVat}): ${Math.round(k.diem[n.ma])}/100`));
  if (cd.ghiChuDongDinh) {
    html.push(dongP(cd.ghiChuDongDinh, "font-size:13px;"));
    text.push(cd.ghiChuDongDinh);
  }
  if (k.canhBao.length) {
    html.push(hopLuuY(k.canhBao.map((c) => thoatHtml(c)).join("<br>")));
    text.push(...k.canhBao);
  }
  // Diễn giải xu hướng — chỉ khi hàm chữ-theo-điểm cho phép; ngược lại một câu sự thật thay thế.
  if (cd.vietPhanMot) {
    if (cd.pha) {
      html.push(h3(cd.pha.tieuDe), dongP(cd.pha.than));
      text.push(cd.pha.tieuDe, cd.pha.than);
    }
    html.push(h3("Thường trông như thế nào"), dongP(k.trongNhuTheNao), h3("Thế mạnh khi ở đúng chỗ"), dongP(k.diemManh));
    text.push("Thường trông như thế nào:", k.trongNhuTheNao, "Thế mạnh khi ở đúng chỗ:", k.diemManh);
    if (cd.choCanDeY) {
      html.push(h3("Chỗ cần để ý"), dongP(cd.choCanDeY));
      text.push("Chỗ cần để ý:", cd.choCanDeY);
    }
  } else if (cd.cauThay) {
    html.push(dongP(cd.cauThay));
    text.push(cd.cauThay);
  }
  // Gợi ý giao tiếp & đồng hành: con ⇒ lời khuyên cho người lớn; ba/mẹ ⇒ tự chăm mình.
  if (cd.loiKhuyen) {
    const l = cd.loiKhuyen;
    html.push(h3("Gợi ý giao tiếp với con"), dongP(l.noiTheNao), h3("Nên nói"), dsGach(l.cauNenNoi), h3("Nên tránh"), dsGach(l.cauNenTranh), h3("Khi con căng thẳng"), dongP(l.khiCangThang), h3("Đồng hành cùng con"), dongP(l.cungHocTheNao), h3("Một việc tối nay"), dongP(l.motViecToiNay));
    text.push("Gợi ý giao tiếp với con:", l.noiTheNao, "Nên nói:", ...l.cauNenNoi.map((c) => `- ${c}`), "Nên tránh:", ...l.cauNenTranh.map((c) => `- ${c}`), "Khi con căng thẳng:", l.khiCangThang, "Đồng hành cùng con:", l.cungHocTheNao, "Một việc tối nay:", l.motViecToiNay);
  }
  if (cd.tuMinh) {
    const t = cd.tuMinh;
    html.push(h3("Khi ba/mẹ căng thẳng"), dongP(t.khiCangThang), h3("Tập thêm"), dongP(t.tapThem), h3("Một việc tối nay"), dongP(t.motViecToiNay));
    text.push("Khi ba/mẹ căng thẳng:", t.khiCangThang, "Tập thêm:", t.tapThem, "Một việc tối nay:", t.motViecToiNay);
  }
  if (cd.cauHoi.length) {
    html.push(h3("Câu hỏi để trò chuyện tối nay"), dsGach(cd.cauHoi));
    text.push("Câu hỏi để trò chuyện tối nay:", ...cd.cauHoi.map((c) => `- ${c}`));
  }
  if (k.goiYChung?.length) {
    html.push(h3("Gợi ý chung để trò chuyện"), dsGach(k.goiYChung.map((x) => x.noiDung)));
    text.push("Gợi ý chung để trò chuyện:", ...k.goiYChung.map((x) => `- ${x.noiDung}`));
  }
  return { html, text };
}

export function mauE01KetQuaDisc(p: ThamSoE01KetQua): MauEmail {
  if (!p.ketQua) throw new Error("[email-ggd] E01: thiếu kết quả thật của lượt — không dựng kết quả giả");
  if (!p.emailDaXacMinh) throw new Error("[email-ggd] E01: email chưa xác minh — không đưa kết quả của trẻ vào thư");
  const kq = p.ketQua;
  const gioiHanHet = !kq.phuHuynh.ok && !kq.hocSinh.ok;
  const motPhia = !kq.phuHuynh.ok !== !kq.hocSinh.ok;
  const ph = phanMotNguoi(kq.phuHuynh, kq.nhom, "Kết quả của ba/mẹ");
  const hs = phanMotNguoi(kq.hocSinh, kq.nhom, "Kết quả của con");
  const gd = ghepDoiTheoDiem(kq);
  const ghep: Phan = { html: [], text: [] };
  if (gd) {
    ghep.html.push(h2("Điểm giống và khác giữa ba/mẹ và con"), dongP(gd.moTa));
    ghep.text.push("", "ĐIỂM GIỐNG VÀ KHÁC GIỮA BA/MẸ VÀ CON", gd.moTa);
    if (gd.choVenh.length) {
      for (const v of gd.choVenh) {
        ghep.html.push(h3(v.ten), dongP(v.choBoMe), dongP(v.thoaThuan));
        ghep.text.push(`${v.ten}: ${v.choBoMe}`, v.thoaThuan);
      }
    } else if (gd.ratGiongNhau) {
      ghep.html.push(dongP(gd.ratGiongNhau));
      ghep.text.push(gd.ratGiongNhau);
    }
  }
  const cong = khoiCongHocVien({ taiKhoan: p.taiKhoan, urlQuaTang: p.urlQuaTang, ...(p.urlDangNhap ? { urlDangNhap: p.urlDangNhap } : {}) });
  const tieuDe = gioiHanHet ? "Báo cáo giới hạn Robot tính cách của gia đình bạn" : "Kết quả Robot tính cách của gia đình bạn";
  const preheader = gioiHanHet ? "Lượt làm này chưa đủ độ phân hoá để chấm điểm — mời bạn xem báo cáo giới hạn." : "Kết quả của ba/mẹ và con, kèm gợi ý giao tiếp và đồng hành.";
  const mo = gioiHanHet
    ? "Cảm ơn bạn đã hoàn thành hành trình khám phá tại Góc gia đình Sata Robo. Ở lượt làm này, các câu trả lời chưa đủ khác biệt để Sata Robo chấm điểm đáng tin; vì vậy thư này là báo cáo giới hạn, không có điểm hay Robot."
    : "Cảm ơn bạn đã hoàn thành hành trình khám phá tại Góc gia đình Sata Robo. Dưới đây là kết quả của ba/mẹ và con trong lượt làm vừa rồi.";
  const luuYRiengTu = "Thư này chứa kết quả của con, chỉ gửi tới email bạn đã xác minh. Vui lòng không chuyển tiếp. Kết quả chỉ mang tính tham khảo để gia đình hiểu và đồng hành, không phải chẩn đoán hay đánh giá năng lực.";
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon(gioiHanHet ? "Báo cáo giới hạn của gia đình" : "Kết quả Robot tính cách của gia đình"),
      doan("Chào gia đình mình,"),
      dongP(mo),
      ...(motPhia ? [hopLuuY("Một trong hai bài có độ phân hoá thấp nên phần đó được trình bày dưới dạng báo cáo giới hạn, không có điểm.")] : []),
      ...ph.html,
      ...hs.html,
      ...ghep.html,
      hopLuuY(thoatHtml(luuYRiengTu)),
      cong.html,
    ],
    dongText: ["Chào gia đình mình,", "", mo, ...ph.text, ...hs.text, ...ghep.text, "", luuYRiengTu, ...cong.text],
  });
}
