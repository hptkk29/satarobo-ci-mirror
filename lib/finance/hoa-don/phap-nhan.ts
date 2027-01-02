// lib/finance/hoa-don/phap-nhan.ts — pháp nhân phát hành hoá đơn + thuế suất theo loại
// đơn. THUẦN: không Prisma, không DB.
//
// ─────────────────────────────────────────────────────────────────────────────
// BA PHÁP NHÂN (24/10/2026, chủ dự án khai: "3 công ty 3 pháp nhân") — HAI ĐẦU ĐO TỪ HOÁ ĐƠN THẬT
//
//   · STEM ROBOTICS & AI · MST 0402341056 — phát hành hoá đơn của CS1 (thêm 24/10/2026, theo thông tin chủ dự án cung cấp;
//     CHƯA có tờ hoá đơn thật nào để đo phần mềm phát hành / ký hiệu ⇒ `phanMem` và `kyHieu` cố ý để TRỐNG, kế toán tự
//     khai ký hiệu ở màn Cấu hình ký hiệu).
//
// Hai pháp nhân còn lại — ĐO TỪ HOÁ ĐƠN THẬT, KHÔNG PHẢI DỮ LIỆU BẨN
//
// Ba tờ ở `E:\websatarobo data\hoadon` (14/09/2026) mang HAI đơn vị bán khác nhau, hai mã
// số thuế khác nhau, hai phần mềm phát hành khác nhau:
//
//   · CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC SATA ROBO  · MST 0402301783
//     258 Lê Thanh Nghị, Phường Hòa Cường, TP Đà Nẵng · ký hiệu 1C26TSR · MISA meInvoice
//   · CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC NEW VISION · MST 0402341070
//     114–116 Hoàng Diệu, Phường Hải Châu, TP Đà Nẵng · ký hiệu 1C26MNV · VIN HOADON
//
// ⚠️ ĐỪNG SUY PHÁP NHÂN TỪ ĐỊA CHỈ CƠ SỞ. "114–116 Hoàng Diệu" TRÙNG địa chỉ CS2
// (CLAUDE.md § Business context), còn "258 Lê Thanh Nghị" không phải cơ sở nào — nó là trụ
// sở đăng ký. Khớp theo địa chỉ là đúng ngẫu nhiên một nửa rồi sai vĩnh viễn nửa còn lại;
// cùng họ với bẫy `Center("hoi-so").address = "Đà Nẵng"` khớp lỏng mọi chuỗi cơ sở đã ghi
// trong memory. Ánh xạ cơ sở → pháp nhân là DỮ LIỆU KHAI (`macDinhTheoCoSo`), không suy.
//
// ⚠️ HỆ THỐNG KHÔNG TỰ KÝ HOÁ ĐƠN. Cả ba tờ đều mang **Mã CQT** (mã cơ quan thuế cấp) và
// **chữ ký số của pháp nhân** — hai thứ chỉ MISA/VIN tạo ra được. Từ 30/09 (bước 1) hệ thống
// có thể NHỜ MISA phát hành qua API khi kế toán bấm "Phát hành qua MISA" (chỉ pháp nhân
// `phanMem = "MISA meInvoice"` — `laPhapNhanMisa`; MISA ký HSM); còn lại vẫn là dựng ĐÚNG bộ
// số cho kế toán làm ở phần mềm phát hành rồi tải lên. Xem docs/ke-toan-hoa-don/PLAN.md "Bước 1".
// ─────────────────────────────────────────────────────────────────────────────

import { KIEU_GIA, type KieuGia } from "@/lib/finance/hoa-don/tinh-hoa-don";

export type PhapNhan = {
  /** Mã do người vận hành đặt, dùng làm khoá tham chiếu. */
  ma: string;
  /** Tên đầy đủ in ở dòng "Đơn vị bán hàng". */
  ten: string;
  maSoThue: string;
  diaChi: string;
  dienThoai?: string;
  /** Hộp thư nhận yêu cầu xuất hoá đơn (BLĐ 22/09/2026 khai cho Sata Robo). */
  email?: string;
  website?: string;
  /** "1C26TSR" — ký hiệu hoá đơn năm nay của pháp nhân đó. */
  kyHieu?: string;
  /** Phần mềm phát hành, để kế toán biết xuất file theo khuôn nào. */
  phanMem?: string;
  ghiChu?: string;
  bat: boolean;
  /**
   * DỮ LIỆU THỬ (UAT), KHÔNG phải pháp nhân pháp lý. Chỉ `PHAP_NHAN_UAT` mang cờ này, và chỉ môi trường TEST mới nhìn thấy nó
   * (`phap-nhan-theo-moi-truong.ts`). Pháp nhân thật KHÔNG BAO GIỜ có cờ này.
   */
  laDuLieuThu?: true;
};

/** Thuế suất + quy ước giá, khai theo TỪNG loại đơn. */
export type ThueTheoLoaiDon = {
  /** `OrderType` của Prisma, hoặc "TAT_CA" cho dòng phủ chung. */
  loaiDon: string;
  thueSuat: number;
  kieuGia: KieuGia;
  ghiChu?: string;
  /**
   * Khoảng NGÀY LẬP HOÁ ĐƠN (yyyy-mm-dd, lịch VN, gồm cả hai đầu) mà dòng này có hiệu lực. Thiếu = không giới hạn phía đó.
   * Mức thuế đổi theo thời gian (8% → 10% từ 01/01/2027) nên MỘT loại đơn có thể có nhiều dòng, miễn khoảng ngày không chồng nhau
   * (`kiemCauHinhHoaDon`). Ngày dùng để chọn dòng là ngày hoá đơn SẼ mang — `thueChoLoaiDon` bắt buộc truyền nó.
   */
  tuNgay?: string;
  denNgay?: string;
};

export type CauHinhHoaDon = {
  phapNhan: PhapNhan[];
  /** `Center.code` → `PhapNhan.ma`. Kế toán vẫn đổi được lúc xuất. */
  macDinhTheoCoSo: { maCoSo: string; maPhapNhan: string }[];
  /** Dùng khi cơ sở của đơn không có dòng khai nào. */
  phapNhanMacDinh?: string;
  thue: ThueTheoLoaiDon[];
};

/** Ngày cuối cùng còn áp 8% và ngày đầu tiên áp 10% (lịch VN, ngày lập hoá đơn). Hai hằng LIỀN KỀ — `[THD-03]` ghim. */
export const NGAY_CUOI_THUE_8 = "2026-12-31";
export const NGAY_DAU_THUE_10 = "2027-01-01";

/**
 * Mặc định dựng từ ĐÚNG ba tờ hoá đơn đo được — không phải số bịa để form có gì hiển thị.
 *
 * `macDinhTheoCoSo` để RỖNG có chủ đích: ba tờ mẫu không đủ để kết luận cơ sở nào phát
 * hành qua pháp nhân nào (tờ New Vision ghi tên một học viên, không ghi cơ sở). Đoán ở đây
 * là gán sai mã số thuế lên hoá đơn thật. Kế toán khai một lần ở màn Cấu hình vận hành.
 *
 * ⚠️ CẬP NHẬT 15/09/2026 — `macDinhTheoCoSo` KHÔNG còn rỗng: chủ dự án đã chốt
 * *"cs1 là satarobo còn cs2 là new vision"*. Xem chú thích ngay tại ô đó, kèm số phiếu đã
 * in SAI pháp nhân trong lúc ô này còn trống.
 */
export const CAU_HINH_HOA_DON_MAC_DINH: CauHinhHoaDon = {
  phapNhan: [
    {
      ma: "SATA_ROBO",
      ten: "CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC SATA ROBO",
      maSoThue: "0402301783",
      // ⚠️ ĐỊA CHỈ ĐỔI THEO QUYẾT ĐỊNH BLĐ 22/09/2026 (hồ sơ Bộ Công Thương).
      // Trước đó ô này là "258 Lê Thanh Nghị…" — ĐO TỪ HOÁ ĐƠN THẬT (1C26TSR-86,
      // 1C26TSR-127), tức đó là địa chỉ đang in trên tờ do MISA phát hành.
      // BLĐ chốt dùng 211 Nguyễn Hữu Thọ cho chứng từ, khớp địa chỉ khai trong hồ sơ BCT.
      // ⇒ KẾ TOÁN PHẢI ĐỔI ĐỊA CHỈ TRONG MISA meInvoice cho khớp; nếu không, phiếu thu
      //   của hệ thống và hoá đơn của MISA sẽ in hai địa chỉ khác nhau cho cùng một đơn.
      diaChi: "211 Nguyễn Hữu Thọ, Phường Hòa Cường, Thành phố Đà Nẵng, Việt Nam",
      dienThoai: "0837.312.860",
      email: "ketoan@satarobo.vn",
      kyHieu: "1C26TSR",
      phanMem: "MISA meInvoice",
      ghiChu:
        "Địa chỉ/điện thoại/email theo quyết định BLĐ 22/09/2026. Ký hiệu + phần mềm đo từ hoá đơn 1C26TSR-86 và 1C26TSR-127 (16/07 và 04/09/2026).",
      bat: true,
    },
    {
      ma: "NEW_VISION",
      ten: "CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC NEW VISION",
      maSoThue: "0402341070",
      diaChi: "114 - 116 Hoàng Diệu, Phường Hải Châu, Thành phố Đà Nẵng, Việt Nam",
      dienThoai: "0702.193.933",
      email: "ketoan.cs2@satarobo.vn",
      website: "https://satarobo.vn",
      kyHieu: "1C26MNV",
      phanMem: "VIN HOADON",
      ghiChu:
        "Đo từ hoá đơn 1C26MNV-13 (29/08/2026). Địa chỉ TRÙNG CS2 — trùng thật, đừng dùng địa chỉ để suy pháp nhân.",
      bat: true,
    },
    {
      ma: "STEM_ROBOTICS_AI",
      ten: "CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC STEM ROBOTICS & AI",
      maSoThue: "0402341056",
      diaChi: "211 Nguyễn Hữu Thọ, Phường Hòa Cường, Thành phố Đà Nẵng, Việt Nam",
      dienThoai: "0818.823.720",
      email: "ketoan.cs1@satarobo.vn",
      // Không `kyHieu`: chưa có hoá đơn thật để đo (kế toán tự khai ở màn Cấu hình ký hiệu).
      // `phanMem` = VIN HOADON theo chủ dự án chốt 03/11/2026 (chat): «CS1, CS2 sử dụng Vin-hoadon để phát hành hoá đơn, Sata Robo dùng MISA».
      // ⇒ `laPhapNhanMisa` vẫn false (không hiện nút MISA), `nhaCungCapApiCuaPhapNhan` = VIN_HOADON. Tài khoản + cách ký (HSM/USB) do kế toán Hội sở
      // tự khai ở «Kết nối & ký», không phải ở mã.
      phanMem: "VIN HOADON",
      ghiChu: "Thêm 24/10/2026 theo thông tin xuất hoá đơn CS1 do chủ dự án cung cấp. Phần mềm phát hành = VIN HOADON (chủ dự án chốt 03/11/2026); ký hiệu CHƯA xác minh.",
      bat: true,
    },
  ],
  /**
   * ÁNH XẠ CƠ SỞ → PHÁP NHÂN — chủ dự án chốt 15/09/2026:
   * *"cs1 là satarobo còn cs2 là new vision đấy nhé"*.
   *
   * Trước đó ô này để RỖNG có chủ đích vì ba tờ mẫu không nói được điều này (tờ New Vision
   * ghi tên một học viên, không ghi cơ sở). Nay có người quyết nên khai thẳng.
   *
   * ⚠️ HỆ QUẢ ĐO ĐƯỢC CỦA VIỆC BỎ TRỐNG: `phapNhanChoDon` rơi về `phapNhanMacDinh`, nên
   * phiếu RCP-CS2-26-0011 của đơn ORD-260915-000010 (cơ sở **CS2**) in ra "CÔNG TY … SATA
   * ROBO · MST 0402301783" — SAI PHÁP NHÂN, sai mã số thuế, trên giấy đưa phụ huynh. Bỏ
   * trống không phải trạng thái trung tính: nó im lặng chọn pháp nhân đầu tiên.
   *
   * ⚠️ Vẫn KHÔNG suy từ địa chỉ. Địa chỉ New Vision ("114–116 Hoàng Diệu") TRÙNG địa chỉ
   * CS2, nên lần này suy theo địa chỉ sẽ đúng — đúng NGẪU NHIÊN. Sata Robo đăng ký ở "258
   * Lê Thanh Nghị", không phải cơ sở nào, nên cùng phép suy đó lại không tìm ra CS1. Đây là
   * DỮ LIỆU KHAI, và chỉ người vận hành mới nói được.
   *
   * ⚠️ `maCoSo` là `Center.code` ("CS1"/"CS2"), KHÔNG phải `Center.id` (id là slug
   * "co-so-nguyen-huu-tho"). Đo trên DB 15/09: code CS1 · CS2 · CS91 · CS92 · HO · ITLI_HO.
   */
  macDinhTheoCoSo: [
    { maCoSo: "CS1", maPhapNhan: "SATA_ROBO" },
    // ⚠️ ĐỔI THEO QUYẾT ĐỊNH BLĐ 22/09/2026: CS2 trước đây ánh xạ sang NEW_VISION (chốt
    // 15/09), nay mọi chứng từ phát sinh qua website đều đứng tên SATA ROBO — pháp nhân
    // đăng ký hồ sơ Bộ Công Thương. Pháp nhân NEW_VISION GIỮ NGUYÊN trong danh sách vì
    // hoá đơn cũ đã phát hành dưới tên đó; chỉ gỡ ánh xạ mặc định.
    { maCoSo: "CS2", maPhapNhan: "SATA_ROBO" },
  ],
  phapNhanMacDinh: "SATA_ROBO",
  thue: [
    {
      loaiDon: "TAT_CA",
      thueSuat: 8,
      kieuGia: KIEU_GIA.DA_GOM_THUE,
      denNgay: NGAY_CUOI_THUE_8,
      ghiChu:
        "8% là mức trên cả ba tờ đo được. Quy ước giá mặc định lấy theo 2/3 tờ (1C26TSR-86 và 1C26MNV-13): số khách trả ĐÃ GỒM thuế. Tờ còn lại (1C26TSR-127, học phí) lại CHƯA GỒM — kế toán khai riêng dòng COURSE nếu đúng là vậy. Hiệu lực đến hết 31/12/2026.",
    },
    {
      // Owner 29/12/2026: «từ 1/1/2027 thuế tăng từ 8% lên 10%». Cùng quy ước giá (đã gồm thuế) — tổng khách trả KHÔNG đổi, phần thuế tách ra lớn hơn.
      // ⚠️ Ngày áp dụng = ngày LẬP HOÁ ĐƠN (giả định của phiên, kế toán xác nhận): thu 30/12 mà xuất 02/01 ⇒ 10%.
      loaiDon: "TAT_CA",
      thueSuat: 10,
      kieuGia: KIEU_GIA.DA_GOM_THUE,
      tuNgay: NGAY_DAU_THUE_10,
      ghiChu: "10% từ 01/01/2027 (Owner 29/12/2026). Ngày áp dụng theo ngày lập hoá đơn.",
    },
  ],
};

/**
 * PHÁP NHÂN UAT — DỮ LIỆU THỬ, CHỈ DÙNG Ở MÔI TRƯỜNG TEST (chủ dự án chốt 25/10/2026, phương án 2).
 *
 * Vì sao có: pháp nhân phát hành khai CỨNG ở `CAU_HINH_HOA_DON_MAC_DINH` (ba pháp nhân thật) và `kiemCauHinhCoSo` từ chối mã khác, nên UAT
 * hoá đơn trên TEST không có pháp nhân nào "không thật" để dùng — chỉ còn cách in tên/MST doanh nghiệp thật lên hoá đơn thử.
 *
 * ⛔ KHÔNG ĐƯỢC thêm vào `CAU_HINH_HOA_DON_MAC_DINH`. Nó chỉ tới tay người dùng qua `cauHinhHoaDonChoMoiTruong()` và hàm đó chỉ nối nó vào
 * khi host ứng dụng là `test.*` VÀ không phải production thật. Lưới `[PNT-W1]` canh cả hai.
 *
 * Phân biệt dữ liệu thử với dữ liệu pháp lý, ba lớp độc lập:
 *   · tên mở đầu `[UAT — DỮ LIỆU THỬ…]` ⇒ snapshot `HoaDonDienTu.phapNhanTen` tự khai mình là giả;
 *   · MST `9900000091`: dải 99… + chữ số kiểm tra SAI (đúng phải là 4) ⇒ không thể là MST đã cấp cho doanh nghiệp nào (`[PNT-04]` tính lại);
 *   · cờ `laDuLieuThu: true`; không `phanMem`/`kyHieu` ⇒ không có nút "Phát hành qua MISA" (không đường nào ký hay phát hành thật).
 */
export const PHAP_NHAN_UAT: PhapNhan = {
  ma: "UAT_THU",
  ten: "[UAT — DỮ LIỆU THỬ, KHÔNG PHẢI PHÁP NHÂN THẬT] CÔNG TY THỬ NGHIỆM",
  maSoThue: "9900000091",
  diaChi: "Địa chỉ thử nghiệm — không phải địa chỉ thật",
  email: "khong-gui@example.invalid",
  ghiChu: "Dữ liệu UAT chỉ có ở môi trường TEST. Không phải pháp nhân pháp lý; hoá đơn mang pháp nhân này KHÔNG phát hành thật và không được đem làm chứng từ.",
  laDuLieuThu: true,
  bat: true,
};

/** Giá trị `phanMem` của pháp nhân phát hành qua MISA meInvoice — đo từ hoá đơn thật (1C26TSR-86, -127). */
export const PHAN_MEM_MISA = "MISA meInvoice" as const;

/**
 * Bước 1 (30/09) — pháp nhân này có phát hành được qua cổng MISA meInvoice không. MỘT chỗ quyết, cho cả
 * nút trên màn lẫn action: pháp nhân dùng phần mềm khác (NEW_VISION = VIN HOADON) ⇒ không — hoá đơn của
 * họ không thể ký bằng HSM của MISA. So ĐÚNG giá trị khai (không `includes`): một pháp nhân khai lơ mơ
 * thì thà không hiện nút còn hơn gửi sai phần mềm.
 */
export function laPhapNhanMisa(p: Pick<PhapNhan, "phanMem"> | null | undefined): boolean {
  return p?.phanMem?.trim() === PHAN_MEM_MISA;
}

/** Giá trị `phanMem` của pháp nhân phát hành qua VIN-HOADON — đo từ hoá đơn thật 1C26MNV-13 (NEW_VISION). */
export const PHAN_MEM_VIN = "VIN HOADON" as const;

/** Nhà cung cấp mà hệ thống PHÁT HÀNH QUA API được (có cổng `CongHoaDon`). */
export type NhaCungCapApi = "MISA_MEINVOICE" | "VIN_HOADON";

/** Tên in trên màn cho từng nhà cung cấp API — MỘT chỗ, để chữ "MISA" không bị chép cứng ở nơi phát hành bằng VIN. */
export const TEN_NHA_CUNG_CAP_API: Readonly<Record<NhaCungCapApi, string>> = Object.freeze({
  MISA_MEINVOICE: "MISA",
  VIN_HOADON: "VIN-HOADON",
});

/**
 * Pháp nhân này phát hành qua API của nhà cung cấp nào. So ĐÚNG giá trị `phanMem` khai (không `includes`) — khai lơ mơ
 * thì `null` (thà không có nút còn hơn gửi sai phần mềm). KHÔNG có nhánh "mặc định MISA": thiếu `phanMem` là `null`.
 */
export function nhaCungCapApiCuaPhapNhan(p: Pick<PhapNhan, "phanMem"> | null | undefined): NhaCungCapApi | null {
  const pm = p?.phanMem?.trim();
  if (pm === PHAN_MEM_MISA) return "MISA_MEINVOICE";
  if (pm === PHAN_MEM_VIN) return "VIN_HOADON";
  return null;
}

/** Pháp nhân có phát hành được qua MỘT cổng API nào (MISA hoặc VIN) không. */
export function laPhapNhanPhatHanhQuaApi(p: Pick<PhapNhan, "phanMem"> | null | undefined): boolean {
  return nhaCungCapApiCuaPhapNhan(p) !== null;
}

export const laNhaCungCapApi = (v: unknown): v is NhaCungCapApi => v === "MISA_MEINVOICE" || v === "VIN_HOADON";

/**
 * [05/11/2026] NHÀ CUNG CẤP HIỆU LỰC của một pháp nhân = nhà cung cấp trên DÒNG KẾT NỐI đã lưu (`daChon`, Quản trị tối cao chọn ở «Kết nối & ký»)
 * nếu pháp nhân có dòng; không có dòng ⇒ giá trị mặc định khai trong mã (`phanMem`). Prod chưa có dòng nào ⇒ hành vi y hệt trước khi có lựa chọn này.
 *
 * ⚠️ MỘT chỗ quyết cho mọi nơi ra quyết định theo nhà cung cấp (chọn cổng · ghi nhà cung cấp lên hoá đơn · hiện nút · kiểm kết nối). `daChon` là THAM SỐ BẮT BUỘC
 * (luật 7): quên truyền = `tsc` đỏ, không phải lặng lẽ dùng mặc định rồi ghi hoá đơn «MISA» trong khi đã gửi qua VIN. Giá trị lạ trong DB bị bỏ qua (rơi về mặc định).
 */
export function nhaCungCapHieuLuc(p: Pick<PhapNhan, "phanMem"> | null | undefined, daChon: string | null | undefined): NhaCungCapApi | null {
  return laNhaCungCapApi(daChon) ? daChon : nhaCungCapApiCuaPhapNhan(p);
}

/**
 * Bản sao pháp nhân mang `phanMem` ĐÚNG với nhà cung cấp hiệu lực — để mọi vị từ cũ (`laPhapNhanPhatHanhQuaApi`, `nhaCungCapApiCuaPhapNhan`) và dòng chữ «… phát hành» trên
 * phiếu thu đọc đúng mà không phải sửa từng nơi. `ncc = null` ⇒ trả nguyên bản (không bịa phần mềm).
 */
export function phapNhanVoiNhaCungCap<T extends Pick<PhapNhan, "phanMem">>(p: T, ncc: NhaCungCapApi | null): T {
  if (ncc === null) return p;
  const phanMem = ncc === "MISA_MEINVOICE" ? PHAN_MEM_MISA : PHAN_MEM_VIN;
  return p.phanMem?.trim() === phanMem ? p : { ...p, phanMem };
}

const LA_NGAY = /^\d{4}-\d{2}-\d{2}$/;
const laNgayThat = (s: string): boolean => {
  if (!LA_NGAY.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`).getTime();
  // Tháng 13 ⇒ NaN (toISOString sẽ NÉM RangeError, không trả false); 30/02 ⇒ tràn sang tháng sau nên so lại chuỗi.
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
};

/** Dòng thuế `t` có hiệu lực vào ngày `ngay` (yyyy-mm-dd) không. Thiếu mốc nào = không giới hạn phía đó. */
const thueConHieuLuc = (t: ThueTheoLoaiDon, ngay: string): boolean =>
  (t.tuNgay === undefined || t.tuNgay <= ngay) && (t.denNgay === undefined || ngay <= t.denNgay);

/**
 * Thuế suất + quy ước giá cho một loại đơn TẠI MỘT NGÀY. Dòng khai ĐÍCH DANH loại đơn (và còn hiệu lực ngày đó) thắng dòng
 * "TAT_CA" còn hiệu lực ngày đó.
 *
 * `ngay` = ngày LẬP HOÁ ĐƠN (yyyy-mm-dd, lịch VN). BẮT BUỘC, không mặc định (luật 7): mức thuế đổi theo thời gian (8% → 10% từ
 * 01/01/2027), nên quên truyền ngày là in sai thuế trên chứng từ. Người gọi tự đưa ngày vào — hàm không đọc đồng hồ.
 *
 * ⚠️ KHÔNG có mặc định mức thuế: không dòng nào hiệu lực ngày đó ⇒ NÉM. (Bản cũ rơi về 8% — sau 01/01/2027 đó là in thuế cũ lên
 * chứng từ mà không lỗi nào báo; một hoá đơn in nhầm mức thuế là sai tờ khai.) Cấu hình đang chạy phủ liên tục — lưới `[THD-04]`.
 */
export function thueChoLoaiDon(
  loaiDon: string,
  cauHinh: Pick<CauHinhHoaDon, "thue">,
  ngay: string,
): { thueSuat: number; kieuGia: KieuGia } {
  if (!laNgayThat(ngay)) throw new Error(`Ngày tính thuế không hợp lệ: "${ngay}" (cần yyyy-mm-dd)`);
  const dung = cauHinh.thue.find((t) => t.loaiDon === loaiDon && thueConHieuLuc(t, ngay));
  const chung = cauHinh.thue.find((t) => t.loaiDon === "TAT_CA" && thueConHieuLuc(t, ngay));
  const d = dung ?? chung;
  if (!d) throw new Error(`Cấu hình hoá đơn không có dòng thuế nào hiệu lực ngày ${ngay} cho loại đơn "${loaiDon}"`);
  return { thueSuat: d.thueSuat, kieuGia: d.kieuGia };
}

/**
 * Pháp nhân gợi ý cho một đơn: theo cơ sở của đơn, rồi tới mặc định chung, rồi tới pháp
 * nhân ĐANG BẬT đầu tiên. Trả `null` khi không còn gì bật — màn phải bắt chọn tay chứ
 * KHÔNG được im lặng in một mã số thuế nào đó lên hoá đơn.
 */
export function phapNhanChoDon(
  maCoSo: string | null | undefined,
  cauHinh: CauHinhHoaDon,
): PhapNhan | null {
  const dangBat = cauHinh.phapNhan.filter((p) => p.bat);
  const tim = (ma: string | undefined) =>
    ma ? (dangBat.find((p) => p.ma === ma) ?? null) : null;

  const theoCoSo = maCoSo
    ? tim(cauHinh.macDinhTheoCoSo.find((m) => m.maCoSo === maCoSo)?.maPhapNhan)
    : null;
  return theoCoSo ?? tim(cauHinh.phapNhanMacDinh) ?? dangBat[0] ?? null;
}

/**
 * Luật NGHIỆP VỤ của cấu hình hoá đơn — zod ở registry chỉ kiểm hình dạng.
 * Trả mảng câu tiếng Việt; rỗng = hợp lệ. Đường ghi PHẢI gọi hàm này.
 */
export function kiemCauHinhHoaDon(c: CauHinhHoaDon): string[] {
  const loi: string[] = [];

  if (c.phapNhan.length === 0) loi.push("Phải khai ít nhất một pháp nhân.");
  if (c.phapNhan.length > 0 && !c.phapNhan.some((p) => p.bat)) {
    loi.push("Phải có ít nhất một pháp nhân đang bật.");
  }

  const daGap = new Set<string>();
  for (const p of c.phapNhan) {
    if (daGap.has(p.ma)) loi.push(`Mã pháp nhân bị trùng: ${p.ma}`);
    daGap.add(p.ma);
    // MST doanh nghiệp Việt Nam: 10 số, hoặc 13 số dạng đơn vị phụ thuộc (10-3).
    const so = p.maSoThue.replace(/[\s-]/g, "");
    if (!/^\d{10}$|^\d{13}$/.test(so)) {
      loi.push(
        `Mã số thuế của "${p.ten}" phải là 10 hoặc 13 chữ số (đang: ${p.maSoThue}).`,
      );
    }
    if (p.diaChi.trim().length < 5) {
      loi.push(
        `Pháp nhân "${p.ten}" thiếu địa chỉ — địa chỉ là trường bắt buộc trên hoá đơn.`,
      );
    }
  }

  const maHopLe = new Set(c.phapNhan.map((p) => p.ma));
  for (const m of c.macDinhTheoCoSo) {
    if (!maHopLe.has(m.maPhapNhan)) {
      loi.push(
        `Cơ sở "${m.maCoSo}" trỏ tới pháp nhân không tồn tại: ${m.maPhapNhan}`,
      );
    }
  }
  if (c.phapNhanMacDinh && !maHopLe.has(c.phapNhanMacDinh)) {
    loi.push(`Pháp nhân mặc định không tồn tại: ${c.phapNhanMacDinh}`);
  }

  for (const [i, t] of c.thue.entries()) {
    for (const [ten, v] of [["tuNgay", t.tuNgay], ["denNgay", t.denNgay]] as const) {
      if (v !== undefined && !laNgayThat(v)) loi.push(`Dòng thuế "${t.loaiDon}": ${ten} "${v}" không phải ngày yyyy-mm-dd.`);
    }
    if (t.tuNgay !== undefined && t.denNgay !== undefined && laNgayThat(t.tuNgay) && laNgayThat(t.denNgay) && t.tuNgay > t.denNgay) {
      loi.push(`Dòng thuế "${t.loaiDon}": tuNgay (${t.tuNgay}) sau denNgay (${t.denNgay}).`);
    }
    // Hai dòng CÙNG loại đơn mà khoảng ngày chồng nhau = không biết dùng dòng nào (bản cũ lặng lẽ lấy dòng đầu).
    for (const u of c.thue.slice(i + 1)) {
      if (u.loaiDon !== t.loaiDon) continue;
      const chong = (u.tuNgay ?? "0000-00-00") <= (t.denNgay ?? "9999-99-99") && (t.tuNgay ?? "0000-00-00") <= (u.denNgay ?? "9999-99-99");
      if (chong) loi.push(`Loại đơn "${t.loaiDon}" được khai thuế hai lần trong cùng một khoảng ngày.`);
    }
    // Không chặn cứng vào {0,5,8,10}: mức thuế là chính sách nhà nước, đổi thì đổi ở màn
    // chứ không phải sửa mã. Chỉ chặn số vô nghĩa.
    if (t.thueSuat < 0 || t.thueSuat > 100) {
      loi.push(`Thuế suất của "${t.loaiDon}" phải trong khoảng 0–100%.`);
    }
  }
  if (!c.thue.some((t) => t.loaiDon === "TAT_CA")) {
    loi.push(
      "Phải có dòng thuế 'TAT_CA' làm mức phủ chung — thiếu nó thì loại đơn chưa khai sẽ rơi về mặc định trong mã.",
    );
  }

  return loi;
}
