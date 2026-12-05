// lib/email/mau-goc-gia-dinh/cac-mau.ts — NĂM MẪU email Góc gia đình (E01–E05). THUẦN: không DB, không đồng hồ, không env; mỗi mẫu trả `{ tieuDe, preheader, html, text }`.
//
// Nguồn: Owner directive 01/12/2026 §2. Phạm vi file này CHỈ là nội dung + hình dạng thư; KHÔNG gửi (gửi là việc của `lib/email/{send,queue}.ts`, W4/W5 nối vào),
// KHÔNG tạo token/liên kết bảo mật (bên gọi truyền URL đã dựng).
//
// Quy ước chung (kiểm bằng test):
//   · KHÔNG tên/điểm/chỉ số/dữ liệu của trẻ trong thân thư E01–E03 (thư có thể bị chuyển tiếp/đọc ở hộp thư chung). Dữ liệu chỉ nằm sau liên kết bảo mật.
//   · Khối «Niềm vui chưa dừng lại ở đây! Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.» + nút «Khám phá bộ quà tặng» (Owner 02/12; tên quà khác chỉ in khi bên gọi truyền `tenQuaKhac` = quà THẬT đang bật) là OPT-IN theo tham số `urlQuaTang` (không truyền ⇒ không có khối). E01 BẮT BUỘC có (Owner §2).
//     E02 thường và E03: bên gọi chủ động truyền. E02 cảnh báo nghiêm trọng: KHÔNG có tham số này (kiểu dữ liệu không cho truyền) ⇒ không thể lọt khối quà/mời tuyển sinh.
//   · Chủ đề thư TĨNH (không chèn tên người) để không rò dữ liệu ở danh sách hộp thư và không lệch giữa các lần gửi.
//   · E04 (tài khoản) KHÔNG đổi nghiệp vụ: cùng lời, cùng biến với mã `ACCOUNT_ACTIVATED` (`template-codes.ts`) — chỉ đưa lên khung mới; URL đăng nhập là tham số.
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { thoatHtml } from "../khung-thuong-hieu";
import { CAU_QUA_TANG, NUT_QUA_TANG, TIEU_QUA_TANG, anhRobot, doan, dongLienKetDuPhong, dungMau, hopLuuY, khoiQuaTang, nutBam, tenNguoi, tieuDeLon, urlHttpsTuyetDoi, type MauEmail } from "./thanh-phan";

const DT = SATA_ROBO_PHONE.hien;

// ───────────────────────── E01 — Hồ sơ Robot tính cách ─────────────────────────
export type ThamSoE01 = {
  /** Liên kết BẢO MẬT tới đúng hồ sơ của đúng lượt khảo sát (W4 dựng: token ngẫu nhiên, có hạn). */
  urlHoSo: string;
  /** Hạn dùng liên kết, ĐÃ định dạng sẵn (vd. `dinhDangHanVn(hetHan)`). In bằng chữ rõ trong thư. */
  hanLienKet: string;
  /** Trang bộ quà tặng của Góc gia đình (bên gọi truyền; không hardcode miền). */
  urlQuaTang: string;
  /** Tên các bộ quà THẬT đang bật (đã áp cờ), in dưới «Niềm vui chưa dừng lại…». Bỏ trống ⇒ chỉ câu + nút, không liệt kê. */
  tenQuaKhac?: readonly string[];
};

export function mauE01HoSoRobot(p: ThamSoE01): MauEmail {
  const han = tenNguoi(p.hanLienKet, "");
  if (!han) throw new Error("[email-ggd] E01: thiếu hạn liên kết (hanLienKet)");
  const url = urlHttpsTuyetDoi(p.urlHoSo, "urlHoSo");
  const qua = khoiQuaTang(p.urlQuaTang, p.tenQuaKhac);
  const tieuDe = "Hồ sơ Robot tính cách của gia đình bạn đã sẵn sàng";
  const preheader = "Mở hồ sơ bằng liên kết bảo mật dành riêng cho gia đình mình.";
  const lienKetHetHan = `Liên kết dùng được đến ${han}. Sau thời điểm đó, bạn có thể quay lại trang khảo sát để yêu cầu gửi lại hồ sơ.`;
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon("Hồ sơ Robot tính cách của gia đình đã sẵn sàng"),
      doan("Chào gia đình mình,"),
      doan("Cảm ơn bạn đã hoàn thành hành trình khám phá tại Góc gia đình Sata Robo. Hồ sơ Robot tính cách đã sẵn sàng — bấm nút bên dưới để xem."),
      nutBam(url, "Mở hồ sơ của gia đình"),
      dongLienKetDuPhong(url),
      hopLuuY(
        `<b>Liên kết bảo mật, dành riêng cho gia đình mình.</b> ${thoatHtml(lienKetHetHan)} Vì lý do riêng tư, thư này không chứa kết quả của con; vui lòng không chuyển tiếp thư cho người khác.`,
      ),
      doan("Bạn nhận thư này vì đã yêu cầu gửi hồ sơ qua email.", "font-size:12.5px;color:#4B5563;"),
      qua.html,
    ],
    dongText: [
      "Chào gia đình mình,",
      "",
      "Hồ sơ Robot tính cách của gia đình đã sẵn sàng.",
      `Mở hồ sơ của gia đình: ${url}`,
      "",
      lienKetHetHan,
      "Liên kết bảo mật, dành riêng cho gia đình mình. Thư này không chứa kết quả của con; vui lòng không chuyển tiếp cho người khác.",
      "Bạn nhận thư này vì đã yêu cầu gửi hồ sơ qua email.",
      ...qua.text,
    ],
  });
}

// ───────────────────────── E02 — Cẩm nang Sức khỏe ─────────────────────────
export type ThamSoE02 =
  | {
      loai: "THUONG";
      /** Liên kết mở cẩm nang (bên gọi truyền). */
      urlCamNang: string;
      /** Tuỳ chọn: truyền ⇒ có khối «món quà khác». Mặc định KHÔNG có. */
      urlQuaTang?: string;
      tenQuaKhac?: readonly string[];
    }
  | {
      /** Cảnh báo nghiêm trọng: CHỈ thông tin an toàn + liên hệ. Không có ô nào để truyền quà/tuyển sinh/khuyến mại (chủ đích). */
      loai: "CANH_BAO_NGHIEM_TRONG";
      /** Tuỳ chọn: liên kết xem lại nội dung an toàn trên website. */
      urlCamNang?: string;
    };

export function mauE02CamNangSucKhoe(p: ThamSoE02): MauEmail {
  if (p.loai === "CANH_BAO_NGHIEM_TRONG") {
    const url = p.urlCamNang ? urlHttpsTuyetDoi(p.urlCamNang, "urlCamNang") : null;
    const tieuDe = "Thông tin an toàn quan trọng từ Sata Robo";
    const preheader = "Vui lòng đọc thông tin an toàn và liên hệ khi cần.";
    const luuY = "Thông tin trên website chỉ mang tính tham khảo, không thay thế chẩn đoán hay tư vấn của bác sĩ. Nếu con có biểu hiện đáng lo ngại hoặc cần hỗ trợ khẩn cấp, hãy liên hệ ngay cơ sở y tế gần nhất hoặc gọi 115.";
    return dungMau({
      tieuDe,
      preheader,
      // KHÔNG anh Robot / mừng vui: giọng thư phải nghiêm túc.
      thanHtml: [
        tieuDeLon("Thông tin an toàn quan trọng"),
        doan("Chào gia đình mình,"),
        doan("Nội dung bạn vừa xem tại Góc gia đình có phần cần lưu ý về an toàn. Sata Robo gửi thư này để bạn có thông tin và cách liên hệ khi cần."),
        hopLuuY(`<b>${thoatHtml(luuY)}</b>`),
        ...(url ? [nutBam(url, "Xem lại thông tin an toàn"), dongLienKetDuPhong(url)] : []),
        doan(`Cần trao đổi thêm, bạn có thể gọi hoặc nhắn Zalo ${thoatHtml(DT)}.`),
        doan("Bạn nhận thư này vì đã yêu cầu nhận thông tin sức khỏe.", "font-size:12.5px;color:#4B5563;"),
      ],
      dongText: [
        "Chào gia đình mình,",
        "",
        "Nội dung bạn vừa xem tại Góc gia đình có phần cần lưu ý về an toàn. Sata Robo gửi thư này để bạn có thông tin và cách liên hệ khi cần.",
        "",
        luuY,
        ...(url ? ["", `Xem lại thông tin an toàn: ${url}`] : []),
        "",
        `Cần trao đổi thêm: gọi hoặc nhắn Zalo ${DT}.`,
        "Bạn nhận thư này vì đã yêu cầu nhận thông tin sức khỏe.",
      ],
    });
  }
  const url = urlHttpsTuyetDoi(p.urlCamNang, "urlCamNang");
  const qua = p.urlQuaTang ? khoiQuaTang(p.urlQuaTang, p.tenQuaKhac) : null;
  const tieuDe = "Cẩm nang Sức khỏe của gia đình bạn";
  const preheader = "Mở cẩm nang Sức khỏe bạn đã yêu cầu tại Góc gia đình Sata Robo.";
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon("Cẩm nang Sức khỏe của gia đình đã sẵn sàng"),
      doan("Chào gia đình mình,"),
      doan("Cẩm nang Sức khỏe bạn đã yêu cầu tại Góc gia đình Sata Robo đã sẵn sàng. Bấm nút bên dưới để mở."),
      nutBam(url, "Mở cẩm nang Sức khỏe"),
      dongLienKetDuPhong(url),
      hopLuuY("Cẩm nang chỉ mang tính tham khảo cho gia đình, không thay thế tư vấn của bác sĩ. Thư này không chứa chỉ số hay kết quả của con."),
      doan("Bạn nhận thư này vì đã yêu cầu nhận cẩm nang.", "font-size:12.5px;color:#4B5563;"),
      ...(qua ? [qua.html] : []),
    ],
    dongText: [
      "Chào gia đình mình,",
      "",
      "Cẩm nang Sức khỏe bạn đã yêu cầu tại Góc gia đình Sata Robo đã sẵn sàng.",
      `Mở cẩm nang Sức khỏe: ${url}`,
      "",
      "Cẩm nang chỉ mang tính tham khảo cho gia đình, không thay thế tư vấn của bác sĩ. Thư này không chứa chỉ số hay kết quả của con.",
      "Bạn nhận thư này vì đã yêu cầu nhận cẩm nang.",
      ...(qua ? qua.text : []),
    ],
  });
}

// ───────────────────────── E03 — Bộ tài liệu Tủ sách ─────────────────────────
export type ThamSoE03 = {
  /** Liên kết mở bộ tài liệu (bên gọi truyền). */
  urlTaiLieu: string;
  /** Tuỳ chọn: truyền ⇒ có khối «món quà khác». Mặc định KHÔNG có. */
  urlQuaTang?: string;
  tenQuaKhac?: readonly string[];
};

export function mauE03BoTaiLieuTuSach(p: ThamSoE03): MauEmail {
  const url = urlHttpsTuyetDoi(p.urlTaiLieu, "urlTaiLieu");
  const qua = p.urlQuaTang ? khoiQuaTang(p.urlQuaTang, p.tenQuaKhac) : null;
  const tieuDe = "Bộ tài liệu Tủ sách bạn đã yêu cầu";
  const preheader = "Mở bộ tài liệu Tủ sách của Góc gia đình Sata Robo.";
  const lyDo = "Bạn nhận thư này vì đã yêu cầu tài liệu tại Tủ sách Góc gia đình Sata Robo. Thư chỉ phục vụ yêu cầu đó; việc nhận tài liệu không đăng ký bạn nhận tin quảng cáo hay tư vấn.";
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon("Bộ tài liệu Tủ sách của bạn đã sẵn sàng"),
      doan("Chào gia đình mình,"),
      doan("Bộ tài liệu bạn đã yêu cầu tại Tủ sách Góc gia đình Sata Robo đã sẵn sàng. Bấm nút bên dưới để mở và tải về."),
      nutBam(url, "Mở bộ tài liệu"),
      dongLienKetDuPhong(url),
      hopLuuY(thoatHtml(lyDo)),
      ...(qua ? [qua.html] : []),
    ],
    dongText: ["Chào gia đình mình,", "", "Bộ tài liệu bạn đã yêu cầu tại Tủ sách Góc gia đình Sata Robo đã sẵn sàng.", `Mở bộ tài liệu: ${url}`, "", lyDo, ...(qua ? qua.text : [])],
  });
}

// ───────────────────────── E04 — Xác nhận tài khoản ─────────────────────────
// ĐÃ CÓ mã `ACCOUNT_ACTIVATED` (template-codes.ts) + `enqueueAccountActivated` (triggers.ts): giữ NGUYÊN lời và biến, chỉ lên khung mới.
export type ThamSoE04 = {
  tenPhuHuynh?: string | null;
  /** Như `childName` của trigger hiện có (tên con của CHÍNH tài khoản vừa kích hoạt). Bỏ trống ⇒ không nhắc tên con. */
  tenCon?: string | null;
  /** Trang đăng nhập cổng phụ huynh (bên gọi truyền; hiện trigger cũ ghi cứng hocvien.satarobo.vn). */
  urlDangNhap: string;
  /** Tuỳ chọn: trang bộ quà (CTA 2 «Khám phá bộ quà tặng»). Không truyền ⇒ không có khối; lời E04 giữ nguyên như `ACCOUNT_ACTIVATED`. */
  urlQuaTang?: string;
  tenQuaKhac?: readonly string[];
};

export function mauE04XacNhanTaiKhoan(p: ThamSoE04): MauEmail {
  const url = urlHttpsTuyetDoi(p.urlDangNhap, "urlDangNhap");
  const ten = tenNguoi(p.tenPhuHuynh, "quý phụ huynh");
  const con = tenNguoi(p.tenCon, "");
  const qua = p.urlQuaTang ? khoiQuaTang(p.urlQuaTang, p.tenQuaKhac) : null;
  const tieuDe = "Tài khoản phụ huynh Sata Robo đã kích hoạt";
  const preheader = "Bạn có thể đăng nhập để theo dõi việc học của con.";
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon("Tài khoản đã kích hoạt"),
      doan(`Chào <b>${thoatHtml(ten)}</b>,`),
      doan(`Tài khoản theo dõi học tập${con ? ` của bé <b>${thoatHtml(con)}</b>` : ""} đã được kích hoạt.`),
      nutBam(url, "Đăng nhập cổng phụ huynh"),
      dongLienKetDuPhong(url),
      doan("Nếu bạn không yêu cầu tài khoản này, vui lòng liên hệ Sata Robo để được hỗ trợ.", "font-size:12.5px;color:#4B5563;"),
      ...(qua ? [qua.html] : []),
    ],
    dongText: [`Chào ${ten},`, "", `Tài khoản theo dõi học tập${con ? ` của bé ${con}` : ""} đã được kích hoạt.`, `Đăng nhập: ${url}`, "", "Nếu bạn không yêu cầu tài khoản này, vui lòng liên hệ Sata Robo để được hỗ trợ.", ...(qua ? qua.text : [])],
  });
}

// ───────────────────────── E05 — Xác nhận buổi trải nghiệm ─────────────────────────
// ĐO 01/12/2026: chưa có mã/trigger/seed nào cho thư xác nhận buổi trải nghiệm gửi phụ huynh (chỉ có thông báo NỘI BỘ `consult-notification.ts`) ⇒ viết mới.
export type ThamSoE05 = {
  tenPhuHuynh?: string | null;
  /** Thời điểm buổi trải nghiệm, ĐÃ định dạng sẵn (vd. «09:30, Thứ Bảy 06/12/2026»). Mẫu không tự suy ra giờ. */
  thoiGian: string;
  /** Tên cơ sở + địa chỉ, đã chốt ở bên gọi (vd. từ `SATA_ROBO_LOCATIONS`). */
  diaDiem: string;
  /** Tuỳ chọn: liên kết bản đồ chỉ đường. */
  urlBanDo?: string;
};

export function mauE05XacNhanTraiNghiem(p: ThamSoE05): MauEmail {
  const ten = tenNguoi(p.tenPhuHuynh, "quý phụ huynh");
  const gio = tenNguoi(p.thoiGian, "");
  const noi = tenNguoi(p.diaDiem, "", 200);
  if (!gio || !noi) throw new Error("[email-ggd] E05: thiếu thoiGian hoặc diaDiem");
  const ban = p.urlBanDo ? urlHttpsTuyetDoi(p.urlBanDo, "urlBanDo") : null;
  const tieuDe = "Xác nhận buổi trải nghiệm Robotics tại Sata Robo";
  const preheader = "Sata Robo đã nhận đăng ký buổi trải nghiệm của gia đình bạn.";
  const bang = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 16px 0;"><tr><td bgcolor="#FFF7ED" style="background:#FFF7ED;border:1px solid #E5E7EB;border-radius:10px;padding:14px 16px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#111827;"><b>Thời gian:</b> ${thoatHtml(gio)}<br><b>Địa điểm:</b> ${thoatHtml(noi)}</td></tr></table>`;
  return dungMau({
    tieuDe,
    preheader,
    thanHtml: [
      anhRobot(),
      tieuDeLon("Buổi trải nghiệm Robotics đã được xác nhận"),
      doan(`Chào <b>${thoatHtml(ten)}</b>,`),
      doan("Sata Robo xác nhận gia đình mình đã đăng ký một buổi trải nghiệm Robotics tại trung tâm. Thông tin buổi hẹn:"),
      bang,
      ...(ban ? [nutBam(ban, "Xem đường đi"), dongLienKetDuPhong(ban)] : []),
      doan(`Cần đổi lịch hoặc có thắc mắc, bạn gọi hoặc nhắn Zalo ${thoatHtml(DT)}, hoặc trả lời trực tiếp email này.`),
    ],
    dongText: [
      `Chào ${ten},`,
      "",
      "Sata Robo xác nhận gia đình mình đã đăng ký một buổi trải nghiệm Robotics tại trung tâm.",
      `Thời gian: ${gio}`,
      `Địa điểm: ${noi}`,
      ...(ban ? [`Xem đường đi: ${ban}`] : []),
      "",
      `Cần đổi lịch hoặc có thắc mắc: gọi hoặc nhắn Zalo ${DT}, hoặc trả lời trực tiếp email này.`,
    ],
  });
}

export { CAU_QUA_TANG, NUT_QUA_TANG, TIEU_QUA_TANG };
