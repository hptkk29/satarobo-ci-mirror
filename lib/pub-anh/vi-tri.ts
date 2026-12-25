import "server-only";

/**
 * D2 — SỔ VỊ TRÍ ẢNH (Owner 04/12/2026 mục IV). Mỗi dòng = một chỗ hiển thị ảnh trên trang công khai mà admin thay RIÊNG được.
 *
 * Nguồn:
 *   - vòng lặp (tab khoá theo lớp, mô hình robot, ảnh từng cơ sở): dựng từ CÙNG mô-đun dữ liệu trang dùng (`TAB_LOP`, `BO_ROBOT`,
 *     `operationalLocations`, `THONG_TIN_THEM_CO_SO`) + cùng hàm khoá `vi-tri-khoa.ts`;
 *   - ảnh khai trong cấu hình trang V3 (`components/public/v3/trang/*.ts`): bảng `VI_TRI_CAU_HINH` dưới đây. KHÔNG import cấu hình trang
 *     vào đây vì `dinh-nghia.ts` kéo theo component + CSS của khối công khai vào trang admin. Test [PAV-05] duyệt props cấu hình trang
 *     và đòi bảng này KHỚP từng cặp (mã, vt) ⇒ lệch là đỏ; test render [PAV-06] canh `data-vt` vẽ ra trên trang.
 *
 *   - khu «Khoá học» (danh sách, 9 trang khoá, 2 trang nhóm): bảng `VI_TRI_KHOA_HOC` (`vi-tri-khoa-hoc.ts`, test [PAV-08] canh khớp trang vẽ).
 *
 *   - khối «Góc gia đình / DISC» (bốn Robot ở `/`, `/goc-gia-dinh`, `/disc`): bảng `VI_TRI_GGD` (`components/public/goc-gia-dinh/v2/vi-tri-anh.ts`,
 *     test `vi-tri-anh.test.tsx` canh khớp trang vẽ).
 *
 * Chỗ gọi `<PubAnh>` chưa gắn `vt` (menu Góc gia đình ở đầu trang, màn làm bài / kết quả thật của DISC, bản DISC V1 khi cờ V2 tắt; logo + nút nổi
 * của khung chung CỐ Ý dùng chung — Owner 05/12 mục 1) vẫn dùng ảnh theo MÃ.
 */
import { operationalLocations } from "@/lib/locations";
import { THONG_TIN_THEM_CO_SO } from "@/lib/gioi-thieu/co-so-thuan";
import { TAB_LOP } from "@/lib/public-site/bindings/trang-chu";
import { BO_ROBOT } from "@/components/public/home/home-thuan";
import { VI_TRI_GGD } from "@/components/public/goc-gia-dinh/v2/vi-tri-anh";
import { layOAnh } from "./danh-muc";
import { duongXemTruocAnToan } from "./nhap-thuan";
import { NHAN_KHU_KHOA_HOC, NHAN_TRANG_KHOA_HOC, VI_TRI_KHOA_HOC } from "./vi-tri-khoa-hoc";
import {
  KHOA_HOC_DANH_SACH,
  LINH_VAT_XAC_THUC,
  MA_404_LINH_VAT,
  MA_MEGA_HOC_THU,
  MA_PHAP_LY_HO_TRO,
  MA_XAC_THUC_ROBOT,
  VT_404_LINH_VAT,
  VT_MEGA_HOC_THU,
  VT_PHAP_LY_HO_TRO,
  VT_XAC_THUC_ROBOT,
  vtChonKhoa,
  vtCoSo,
  vtCoSoGioiThieu,
  vtRobot,
} from "./vi-tri-khoa";
import { laKhoaViTri, type ViTriAnh } from "./vi-tri-thuan";

export type { ViTriAnh } from "./vi-tri-thuan";

const NHAN_TRANG: Readonly<Record<string, string>> = {
  "trang-chu": "Trang chủ",
  "lien-he": "Liên hệ",
  "ve-chung-toi": "Về chúng tôi",
  "tuyen-dung": "Tuyển dụng",
  "nhuong-quyen": "Nhượng quyền",
  "nha-dau-tu": "Nhà đầu tư",
  "tin-tuc": "Tin tức — trang bài viết",
  "xac-thuc": "Đăng nhập & kích hoạt",
  "khong-tim-thay": "Trang 404",
  "chinh-sach": "Chính sách (mọi trang)",
  chung: "Khung chung (mọi trang)",
  "goc-gia-dinh": "Góc gia đình",
  disc: "Khám phá DISC",
};

const NHAN_KHU: Readonly<Record<string, string>> = {
  "trang-chu/hero": "Đầu trang (hero)",
  "trang-chu/bat-dau": "Con bắt đầu từ đâu",
  "trang-chu/chon-khoa": "Chọn khoá theo lớp",
  "trang-chu/trong-90-phut": "Trong 90 phút",
  "trang-chu/robot": "Robot con sẽ lắp",
  "trang-chu/thi-dau": "Thi đấu",
  "trang-chu/hoi-dap": "Hỏi đáp",
  "lien-he/co-so": "Tìm cơ sở gần nhà",
  "ve-chung-toi/dau": "Đầu trang",
  "ve-chung-toi/cau-chuyen": "Câu chuyện của chúng tôi",
  "ve-chung-toi/ngoai-gio": "Ngoài giờ học",
  "ve-chung-toi/doi-ngu": "Đội ngũ sáng lập",
  "ve-chung-toi/co-so": "Hệ thống cơ sở",
  "ve-chung-toi/keu-goi": "Kêu gọi cuối trang",
  "tuyen-dung/dau": "Đầu trang (hero)",
  "tuyen-dung/mot-ngay": "Một ngày ở Sata Robo",
  "nhuong-quyen/dau": "Đầu trang (hero)",
  "nha-dau-tu/dau": "Đầu trang (hero)",
  "tin-tuc/bai": "Khung quanh bài viết (mọi bài)",
  "xac-thuc/cot-anh": "Linh vật cột trái (mỗi màn tài khoản một tư thế)",
  "khong-tim-thay/dau": "Thân trang 404",
  "chinh-sach/ho-tro": "Khối hỗ trợ cuối văn bản",
  "chung/dau-trang": "Đầu trang — menu Khoá học",
  "trang-chu/goc-gia-dinh": "Khối «Góc gia đình» (thẻ Khám phá DISC)",
  "goc-gia-dinh/the-disc": "Hàng «Khám phá DISC»",
  "disc/ket-qua-mau": "Minh hoạ màn kết quả",
};

/**
 * Trang mở khi xem trước. `/tin-tuc/bai-moi-nhat` là đường GIỮ CHỖ: action xem trước đổi thành bài đã đăng mới nhất (ảnh nằm trong khung
 * MỌI trang bài, không có ở `/tin-tuc`). 404 mở một đường chắc chắn không tồn tại.
 */
export const TRANG_BAI_MOI_NHAT = "/tin-tuc/bai-moi-nhat";
const TRANG_XEM: Readonly<Record<string, string>> = {
  "trang-chu": "/",
  "lien-he": "/lien-he",
  "ve-chung-toi": "/ve-chung-toi",
  "tuyen-dung": "/tuyen-dung",
  "nhuong-quyen": "/nhuong-quyen",
  "nha-dau-tu": "/nha-dau-tu",
  "tin-tuc": TRANG_BAI_MOI_NHAT,
  "xac-thuc": "/login",
  "khong-tim-thay": "/trang-khong-ton-tai-xem-truoc",
  "chinh-sach": "/chinh-sach-bao-mat",
  chung: "/",
  "goc-gia-dinh": "/goc-gia-dinh",
  disc: "/disc",
};

/** Nơi hiển thị THẬT của vị trí nằm trong một khung dùng cho nhiều route (hộp xác nhận nêu đúng, không chỉ trang xem trước). */
const HIEN_O: Readonly<Record<string, string>> = {
  "tin-tuc": "mọi trang bài /tin-tuc/<bài>",
  "khong-tim-thay": "mọi đường không tồn tại (trang 404)",
  "chinh-sach": "mọi trang chính sách / điều khoản (mục lục và từng văn bản)",
};

/**
 * Ảnh khai trong cấu hình trang V3 (mã + `vt` y như trong `trang-chu.ts`, `lien-he.ts`, `gioi-thieu.ts`; [PAV-05] canh khớp).
 * `theoCoSo`: khối vẽ ảnh MỘT lần cho MỖI cơ sở ⇒ mỗi cơ sở một vị trí `<vt>/<mã cơ sở>` (`vtCoSo`).
 */
export const VI_TRI_CAU_HINH: readonly { vt: string; ma: string; nhanO: string; theoCoSo?: true }[] = [
  { vt: "trang-chu/hero/anh-chinh", ma: "4e64fe8d1416507464a6f0265d287e76", nhanO: "Ảnh lớn đầu trang" },
  { vt: "trang-chu/hero/anh-2", ma: "115b2c0af08632a373b177181586bc33", nhanO: "Ảnh đầu trang thứ 2 (xoay)" },
  { vt: "trang-chu/hero/anh-3", ma: "0adb05dbf41a4b9e492350b8a32cbf8a", nhanO: "Ảnh đầu trang thứ 3 (xoay)" },
  { vt: "trang-chu/bat-dau/lop-1-4", ma: "a666ac3e1e338d2186c3c7704b0fa511", nhanO: "Thẻ «Lớp 1 đến lớp 4»" },
  { vt: "trang-chu/bat-dau/lop-5-8", ma: "adf64e0aa6eb46054b9ac6dc4bc2d038", nhanO: "Thẻ «Lớp 5 đến lớp 8»" },
  { vt: "trang-chu/trong-90-phut/lap-rap", ma: "a666ac3e1e338d2186c3c7704b0fa511", nhanO: "Bước «Lắp ráp»" },
  { vt: "trang-chu/trong-90-phut/lap-trinh", ma: "85fbe2407f3b02e50e40d7e94d1c1bb3", nhanO: "Bước «Lập trình»" },
  { vt: "trang-chu/trong-90-phut/chay-thu", ma: "905ff0dd9c6dc83a67626cb74cc37dd2", nhanO: "Bước «Chạy thử»" },
  { vt: "trang-chu/trong-90-phut/thuyet-trinh", ma: "0aeacc0ed1538886eb1414e95b12be57", nhanO: "Bước «Thuyết trình»" },
  { vt: "trang-chu/thi-dau/anh-lon", ma: "3baf3bfe1445c597a9ac1cf30f4ef9b3", nhanO: "Ảnh lớn lễ trao giải" },
  { vt: "trang-chu/thi-dau/chung-nhan-doi", ma: "0adb05dbf41a4b9e492350b8a32cbf8a", nhanO: "Ảnh nhỏ — hai học viên nhận chứng nhận" },
  { vt: "trang-chu/thi-dau/chung-nhan-btc", ma: "8688393802f9254473968dfd4a65ba7f", nhanO: "Ảnh nhỏ — nhận chứng nhận cùng BTC" },
  { vt: "trang-chu/hoi-dap/anh", ma: "85fbe2407f3b02e50e40d7e94d1c1bb3", nhanO: "Ảnh cạnh hỏi đáp" },
  { vt: "lien-he/co-so/anh", ma: "ae64602080af6eeebb18341c8404c4e4", nhanO: "Ảnh cơ sở", theoCoSo: true },
  { vt: "ve-chung-toi/dau/anh-chinh", ma: "817119f3691f9cd172643974d8b5d84c", nhanO: "Ảnh lớn đầu trang" },
  { vt: "ve-chung-toi/cau-chuyen/hoi-truong", ma: "f71e84fb731737f008e409125c96e7d5", nhanO: "Hội trường thi đấu" },
  { vt: "ve-chung-toi/ngoai-gio/ngay-hoi", ma: "817119f3691f9cd172643974d8b5d84c", nhanO: "Thẻ «Ngày hội»" },
  { vt: "ve-chung-toi/ngoai-gio/ban-be", ma: "0e5b07ed475d8ff299cd1364c7d6c4f6", nhanO: "Thẻ «Bạn bè»" },
  { vt: "ve-chung-toi/ngoai-gio/dau-truong", ma: "f71e84fb731737f008e409125c96e7d5", nhanO: "Thẻ «Đấu trường»" },
  { vt: "ve-chung-toi/doi-ngu/ho-dac-phuc", ma: "489df08e34c7798e26f6b4dab7d78f81", nhanO: "Ông Hồ Đắc Phúc" },
  { vt: "ve-chung-toi/doi-ngu/phung-ngoc-loi", ma: "4209a2aaa97e9e1118e16cc04c820955", nhanO: "Ông Phùng Ngọc Lợi" },
  { vt: "ve-chung-toi/doi-ngu/nguyen-khiem", ma: "104fdd55c4c6f6e2e0c60c89f0761366", nhanO: "Ông Nguyễn Khiêm" },
  { vt: "ve-chung-toi/keu-goi/linh-vat", ma: "da847c40d631e0b7a535a73c3172ac50", nhanO: "Linh vật cuối trang" },
  { vt: "tuyen-dung/dau/mot-buoi-hoc", ma: "85fbe2407f3b02e50e40d7e94d1c1bb3", nhanO: "Ảnh «Một buổi học tại Sata Robo»" },
  { vt: "tuyen-dung/dau/phong-lab", ma: "13da897c33250d37f7f5ee9047ef2b1b", nhanO: "Ảnh «Phòng Lab Robotics»" },
  { vt: "tuyen-dung/dau/chuan-bi-kit", ma: "115b2c0af08632a373b177181586bc33", nhanO: "Ảnh «Chuẩn bị bộ kit trước giờ học»" },
  { vt: "tuyen-dung/mot-ngay/lap-robot", ma: "029a284702854cdb0fb142cbce5bc3fb", nhanO: "Ảnh «Lắp robot cùng học viên»" },
  { vt: "tuyen-dung/mot-ngay/chay-thu", ma: "8fc7aaf0088b11dee2ad657e3688f291", nhanO: "Ảnh «Chạy thử trên sa bàn»" },
  { vt: "tuyen-dung/mot-ngay/phong-lab", ma: "13da897c33250d37f7f5ee9047ef2b1b", nhanO: "Ảnh «Phòng Lab»" },
  { vt: "nhuong-quyen/dau/linh-vat", ma: "9befff8c7810fdf04d94f687c7c23e67", nhanO: "Linh vật robot đầu trang" },
  { vt: "nha-dau-tu/dau/linh-vat", ma: "faf517459b9a7277f3119a2826f3ac7c", nhanO: "Linh vật robot đầu trang" },
  { vt: "tin-tuc/bai/cta-giua-bai", ma: "21be53cabd4ac017cdbde87433593cfb", nhanO: "Ảnh khối «Muốn con thử học Robotics?» giữa bài" },
  { vt: "tin-tuc/bai/cta-cot-ben", ma: "214f70bfc7cb9a92126b0a2e6207c48a", nhanO: "Ảnh khối «Học thử 1-1 miễn phí» cột bên" },
];

/**
 * Ảnh vẽ trong THÀNH PHẦN (không qua cấu hình trang): mã + khoá ở `vi-tri-khoa.ts`, test [PAV-09] canh tệp thành phần.
 * `trang` / `hienO` riêng từng dòng khi các vị trí cùng nhóm trang lại hiện ở route KHÁC nhau (linh vật từng màn tài khoản).
 */
const VI_TRI_THANH_PHAN: readonly { vt: string; ma: string; nhanO: string; trang?: string; hienO?: string }[] = [
  { vt: VT_XAC_THUC_ROBOT, ma: MA_XAC_THUC_ROBOT, nhanO: "Linh vật màn Đăng nhập", trang: "/login", hienO: "/login (và màn nhận bài DISC /kich-hoat?disc=1)" },
  { ...LINH_VAT_XAC_THUC.dangKy, nhanO: "Linh vật màn Đăng ký phụ huynh", trang: "/kich-hoat", hienO: "/kich-hoat?dang-ky=1 (khi bật tự đăng ký)" },
  { ...LINH_VAT_XAC_THUC.kichHoat, nhanO: "Linh vật màn Kích hoạt tài khoản", trang: "/kich-hoat", hienO: "/kich-hoat" },
  { ...LINH_VAT_XAC_THUC.quenMatKhau, nhanO: "Linh vật màn Quên mật khẩu", trang: "/quen-mat-khau", hienO: "/quen-mat-khau" },
  { ...LINH_VAT_XAC_THUC.doiMatKhau, nhanO: "Linh vật màn Đặt mật khẩu riêng", trang: "/doi-mat-khau", hienO: "/doi-mat-khau (chỉ phụ huynh; phiên nhân sự xem trước sẽ thấy khung cũ)" },
  { vt: VT_404_LINH_VAT, ma: MA_404_LINH_VAT, nhanO: "Linh vật robot" },
  { vt: VT_PHAP_LY_HO_TRO, ma: MA_PHAP_LY_HO_TRO, nhanO: "Linh vật khối hỗ trợ" },
];

/** Dòng sổ cho khu «Khoá học»: `khoa-hoc/<trang con>/<khu>/<ô>` ⇒ xem trước đúng trang con (`/khoa-hoc` hoặc `/khoa-hoc/<slug>`). */
function dongKhoaHoc(vt: string, ma: string, nhanO: string): ViTriAnh {
  const [, con, khu] = vt.split("/");
  return {
    vt,
    ma,
    trang: duongXemTruocAnToan(con === KHOA_HOC_DANH_SACH ? "/khoa-hoc" : `/khoa-hoc/${con}`),
    nhanTrang: `Khoá học — ${NHAN_TRANG_KHOA_HOC[con] ?? con}`,
    nhanKhu: NHAN_KHU_KHOA_HOC[khu] ?? khu,
    nhanO,
  };
}

function dong(vt: string, ma: string, nhanO: string, rieng: { trang?: string; hienO?: string } = {}): ViTriAnh {
  const [trang, khu] = vt.split("/");
  const hienO = rieng.hienO ?? HIEN_O[trang];
  return {
    vt,
    ma,
    trang: duongXemTruocAnToan(rieng.trang ?? TRANG_XEM[trang]),
    nhanTrang: NHAN_TRANG[trang] ?? trang,
    nhanKhu: NHAN_KHU[`${trang}/${khu}`] ?? khu,
    nhanO,
    ...(hienO ? { hienO } : {}),
  };
}

function dungSo(): ViTriAnh[] {
  const so: ViTriAnh[] = [];
  const coSo = operationalLocations();

  for (const c of VI_TRI_CAU_HINH) {
    if (!c.theoCoSo) {
      so.push(dong(c.vt, c.ma, c.nhanO));
      continue;
    }
    for (const l of coSo) {
      const vt = vtCoSo(c.vt, l.code);
      if (vt) so.push(dong(vt, c.ma, `${c.nhanO} — ${l.name} (${l.code})`));
    }
  }
  for (const t of TAB_LOP) so.push(dong(vtChonKhoa(t.slug), t.anh, `Tab «${t.nhanTab}»`));
  for (const b of BO_ROBOT) for (const m of b.moHinh) so.push(dong(vtRobot(b.id, m.ten), m.ma, `${b.ten} › ${m.ten}`));
  for (const l of coSo) {
    const them = THONG_TIN_THEM_CO_SO[l.code];
    if (them) so.push(dong(vtCoSoGioiThieu(l.code), them.anh, `Ảnh lớp học — ${l.name} (${l.code})`));
  }
  so.push(dong(VT_MEGA_HOC_THU, MA_MEGA_HOC_THU, "Ảnh học thử trong menu"));
  for (const t of VI_TRI_THANH_PHAN) so.push(dong(t.vt, t.ma, t.nhanO, { trang: t.trang, hienO: t.hienO }));
  for (const k of VI_TRI_KHOA_HOC) so.push(dongKhoaHoc(k.vt, k.ma, k.nhanO));
  // Khối GGD (bốn Robot DISC, 17 vị trí) — dựng riêng, KHÔNG xen vào khối trên để dễ rebase.
  for (const g of VI_TRI_GGD) so.push(dong(g.vt, g.ma, g.nhanO));

  // Gác sổ: khoá đúng dạng, không trùng, mã ảnh có trong danh mục. Sai ⇒ ném khi nạp (test [PAV-04] bắt trước khi lên TEST).
  const daCo = new Set<string>();
  for (const v of so) {
    if (!laKhoaViTri(v.vt)) throw new Error(`Sổ vị trí ảnh: khoá sai dạng «${v.vt}»`);
    if (daCo.has(v.vt)) throw new Error(`Sổ vị trí ảnh: khoá trùng «${v.vt}»`);
    if (!layOAnh(v.ma)) throw new Error(`Sổ vị trí ảnh: «${v.vt}» trỏ mã ảnh lạ «${v.ma}»`);
    daCo.add(v.vt);
  }
  return so;
}

let soDaDung: readonly ViTriAnh[] | null = null;

/** Toàn bộ sổ (dựng một lần cho mỗi tiến trình). */
export function soViTri(): readonly ViTriAnh[] {
  soDaDung ??= Object.freeze(dungSo().map((v) => Object.freeze(v)));
  return soDaDung;
}

/** Vị trí theo khoá; khoá lạ / sai dạng ⇒ `null` (server action từ chối). */
export function layViTri(vt: string): ViTriAnh | null {
  if (!laKhoaViTri(vt)) return null;
  return soViTri().find((v) => v.vt === vt) ?? null;
}
