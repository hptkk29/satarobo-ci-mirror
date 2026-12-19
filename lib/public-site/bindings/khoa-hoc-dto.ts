import "server-only";

/**
 * PS-v3 — DTO binding KHOÁ HỌC TẠI TRUNG TÂM (zod strictObject). Mọi con số tiền, ưu đãi, quà, giải thưởng, lời phụ huynh đi qua DTO —
 * KHÔNG qua props của trang (props chỉ mang chữ thương hiệu tĩnh). Giá đã qua cổng ẩn học phí (`dangAnHocPhi`) TRƯỚC khi vào DTO.
 */
import { z } from "zod";
import { anhRef } from "../kieu";

const chuoi = (n: number) => z.string().max(n);
const soTab = z.number().int().min(0).max(7);

/** Giá đã định dạng. `so` có thể là nhãn «Liên hệ trung tâm» khi website ẩn học phí (khi đó `donVi` rỗng). */
export const giaDto = z.strictObject({ so: chuoi(60), donVi: chuoi(60) });
export type GiaDto = z.infer<typeof giaDto>;

export const theKhoaDto = z.strictObject({
  slug: chuoi(60),
  href: chuoi(120),
  tieuDe: chuoi(120),
  moTa: chuoi(400),
  nhan: chuoi(80),
  anh: anhRef.nullable(),
  anhAlt: chuoi(160),
  gia: giaDto,
  giaPhu: chuoi(80),
  /** Chỉ số các tab lọc mà thẻ thuộc về (0 = Tất cả). */
  tabs: z.array(soTab).max(8),
});
export type TheKhoaDto = z.infer<typeof theKhoaDto>;

export const danhSachKhoaHocDto = z.strictObject({
  tab: z.array(z.strictObject({ nhan: chuoi(30), dem: chuoi(60) })).max(8),
  nhom: z
    .array(
      z.strictObject({
        ma: chuoi(20),
        tieuDe: chuoi(80),
        phu: chuoi(80),
        tabs: z.array(soTab).max(8),
        the: z.array(theKhoaDto).max(12),
        /** Khung «Lập trình Robot» chỉ có ở nhóm chuyên sâu. */
        boDo5Nam: z
          .strictObject({
            tabs: z.array(soTab).max(8),
            hang: z.array(z.strictObject({ lop: chuoi(30), ma: chuoi(30), href: chuoi(120) })).max(6),
          })
          .nullable(),
      }),
    )
    .max(4),
  giai: z
    .strictObject({
      tongGiai: chuoi(40),
      moTaTong: chuoi(200),
      hang: z.array(z.strictObject({ hang: chuoi(60), thuong: chuoi(200) })).max(8),
      ghiChu: chuoi(200),
      anh: anhRef.nullable(),
      cauQuocGia: z.array(chuoi(240)).max(6),
    })
    .nullable(),
  uuDai: z.array(z.strictObject({ khoa: chuoi(60), lon: chuoi(40), tieuDe: chuoi(120), moTa: chuoi(300) })).max(12),
  qua: z.strictObject({ tong: chuoi(40), muc: z.array(z.strictObject({ ten: chuoi(160), giaTri: chuoi(40) })).max(8) }),
  hanUuDai: chuoi(20),
  camNhan: z.strictObject({ noiDung: chuoi(600), ten: chuoi(100), vaiTro: chuoi(100) }).nullable(),
});
export type DanhSachKhoaHocDto = z.infer<typeof danhSachKhoaHocDto>;

const hocPhanDto = z.strictObject({
  ma: chuoi(20),
  tieuDe: chuoi(160),
  thongKe: chuoi(120),
  tomTat: chuoi(400),
  ketQua: chuoi(400),
  baiHoc: z.array(z.strictObject({ ten: chuoi(200), loai: chuoi(60) })).max(40),
});

/**
 * Khối RIÊNG từng khoá (Figma SRD·02, 03/12/2026) — chữ thiết kế từ `lib/khoa-hoc/noi-dung-khoa-rieng.ts`, mọi số tiền/giải/điều
 * kiện/tên bài từ nguồn đã công bố (xem binding). Một kiểu = một bố cục.
 */
const anhNull = anhRef.nullable();
const tieuDeRieng = chuoi(80);
export const khoiRiengDto = z.discriminatedUnion("kieu", [
  /** «Mùa thi của con»: ba chặng, chặng khoá luyện được đánh dấu. */
  z.strictObject({
    kieu: z.literal("mua-thi"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(300),
    chang: z.array(z.strictObject({ ten: chuoi(40), moTa: chuoi(160), trangThai: z.enum(["dang-luyen", "truoc", "sau"]) })).min(1).max(4),
  }),
  /** Các bước / thẻ (2–4) có ảnh tuỳ chọn; nền sáng hoặc tối; tuỳ chọn mũi tên, một ảnh lớn bên cạnh, và danh sách kỹ năng lồng. */
  z.strictObject({
    kieu: z.literal("buoc"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400).nullable(),
    nen: z.enum(["sang", "toi"]),
    muiTen: z.boolean(),
    buoc: z
      .array(z.strictObject({ nhan: chuoi(30).nullable(), ten: chuoi(80), moTa: chuoi(300), anh: anhNull, noiBat: z.boolean() }))
      .min(2)
      .max(4),
    anhBen: anhNull,
    kyNang: z.strictObject({ tieuDe: chuoi(60), muc: z.array(chuoi(100)).min(1).max(10) }).nullable(),
  }),
  /** Thư viện mô hình (ảnh mô hình + tên + kỹ năng). */
  z.strictObject({
    kieu: z.literal("mo-hinh"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400),
    muc: z.array(z.strictObject({ ten: chuoi(60), moTa: chuoi(120), anh: anhRef })).min(1).max(6),
  }),
  /** Danh sách chữ: «tường» tên dự án, danh sách hai cột, hay lưới kỹ năng; nền sáng / tối / tím. */
  z.strictObject({
    kieu: z.literal("luoi"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400).nullable(),
    nhan: chuoi(80).nullable(),
    nen: z.enum(["sang", "toi", "tim"]),
    dang: z.enum(["tuong", "danh-sach", "luoi"]),
    muc: z.array(chuoi(120)).min(1).max(12),
    anh: anhNull,
  }),
  /** Giải thưởng nội bộ (số lớn + bảng hạng) — đọc từ `getInternalAwards`/`getCommitments`. */
  z.strictObject({
    kieu: z.literal("giai"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400),
    so: chuoi(40),
    soMoTa: chuoi(200),
    hang: z.array(z.strictObject({ hang: chuoi(60), thuong: chuoi(120) })).min(1).max(8),
    ghiChu: z.array(chuoi(240)).max(4),
    anh: anhNull,
  }),
  /** Ba con số có chú thích — đọc từ `getCommitments`/`getInternalAwards`. */
  z.strictObject({
    kieu: z.literal("con-so"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400),
    muc: z.array(z.strictObject({ so: chuoi(40), tieuDe: chuoi(120), moTa: chuoi(300) })).min(1).max(4),
    anh: anhNull,
  }),
  /** Điều kiện (vd hoàn tiền Sata8) + ghi chú. */
  z.strictObject({
    kieu: z.literal("dieu-kien"),
    tieuDe: tieuDeRieng,
    moTa: chuoi(400),
    muc: z.array(z.strictObject({ ten: chuoi(80), moTa: chuoi(200) })).min(1).max(5),
    ghiChu: chuoi(300),
  }),
]);
export type KhoiRiengDto = z.infer<typeof khoiRiengDto>;

export const trangKhoaDto = z.strictObject({
  slug: chuoi(60),
  /** Tên hiển thị trên ô «Khoá đang xem» của popup đăng ký (cũng là `khoaTen` V2 gửi lên). */
  tenKhoa: chuoi(160),
  duongDan: z.array(z.strictObject({ nhan: chuoi(60), href: chuoi(120).nullable() })).max(4),
  nhan: chuoi(160),
  tieuDe: chuoi(160),
  moTa: chuoi(600),
  anhHero: anhRef.nullable(),
  anhHeroAlt: chuoi(160),
  thongSo: z.array(z.strictObject({ nhan: chuoi(40), giaTri: chuoi(120) })).max(6),
  nhanDuoc: z.array(z.strictObject({ tieuDe: chuoi(100), moTa: chuoi(300) })).max(6),
  kyNang: z.array(chuoi(100)).max(12),
  /** Figma Sata3 246:111966: thanh «Nền tảng → Chuyên sâu» trên lưới kỹ năng. */
  kyNangTruc: z.boolean().default(false),
  thuVien: z.array(anhRef).max(6),
  /** Biến thể tiêu đề «Con nhận được gì» / «Câu hỏi về {khoá}» theo Figma; null ⇒ dùng chữ của props khối. */
  tieuDeKetQua: chuoi(80).nullable().default(null),
  tieuDeHoiDap: chuoi(80).nullable().default(null),
  /** Hero «Phòng thi» (Sata1): nền tối không ảnh + đồng hồ; `phut` đọc từ bài «Thi thử N phút» của giáo trình. null ⇒ hero ảnh thường. */
  phongThi: z.strictObject({ nhan: chuoi(40), phut: z.string().regex(/^\d{1,3}$/), moTa: chuoi(120) }).nullable().default(null),
  /** Khối CTA cuối trang theo khoá (null ⇒ khối «Cho con thử một buổi» mặc định của trang). */
  cuoiTrang: z
    .strictObject({ tieuDe: chuoi(80), moTa: chuoi(300), nen: z.enum(["toi", "gon"]), nutChinh: chuoi(40) })
    .nullable()
    .default(null),
  /** Khối riêng từng khoá: `truoc` vẽ trước «Con nhận được gì», `sau` vẽ sau khối kỹ năng (trước lộ trình). */
  rieng: z.strictObject({ truoc: z.array(khoiRiengDto).max(4), sau: z.array(khoiRiengDto).max(4) }).default({ truoc: [], sau: [] }),
  loTrinh: z.strictObject({ tieuDe: chuoi(80), moTa: chuoi(200), hocPhan: z.array(hocPhanDto).max(8) }).nullable(),
  hocPhi: z
    .strictObject({
      tenKhoa: chuoi(80),
      gia: giaDto.nullable(),
      nhanGia: chuoi(80),
      ghiChu: chuoi(300),
      diem: z.array(chuoi(200)).max(8),
    })
    .nullable(),
  /** Chỉ trang «Lập trình Robot»: bản đồ 5 cấp độ (mỗi cấp một khoá năm, giá đã qua cổng ẩn học phí). */
  banDo: z
    .strictObject({
      tieuDe: chuoi(80),
      moTa: chuoi(240),
      nam: z
        .array(
          z.strictObject({
            nam: chuoi(20),
            lop: chuoi(30),
            ma: chuoi(30),
            ten: chuoi(80),
            thietBi: chuoi(120),
            giaThang: chuoi(60),
            giaNam: chuoi(80),
            href: chuoi(120),
          }),
        )
        .max(6),
    })
    .nullable(),
  /** Quà tặng khai trương (cùng nguồn V2: `getGifts` + `TOTAL_GIFT_VALUE`); chỉ trang «Lập trình Robot» hiện. */
  qua: z
    .strictObject({ tieuDe: chuoi(80), muc: z.array(z.strictObject({ ten: chuoi(160), giaTri: chuoi(40) })).max(8), han: chuoi(80) })
    .nullable(),
  /** Chỉ trang «SataWorld»: các bảng đề (R1/R2) đọc từ dữ liệu bảng của repo. */
  bang: z
    .array(
      z.strictObject({
        ma: chuoi(10),
        nhan: chuoi(30),
        tieuDe: chuoi(40),
        doiTuong: chuoi(80),
        giaBan: chuoi(30),
        giaGoc: chuoi(30),
        giamGia: chuoi(30),
        loiIch: z.array(chuoi(160)).max(8),
        ghiChu: chuoi(200),
        nut: chuoi(60),
      }),
    )
    .max(4)
    .nullable(),
  hoiDap: z.array(z.strictObject({ hoi: chuoi(200), dap: chuoi(1200) })).max(12),
  khac: z.array(z.strictObject({ href: chuoi(120), nhan: chuoi(80), tieuDe: chuoi(160), moTa: chuoi(200), anh: anhRef.nullable() })).max(4),
});
export type TrangKhoaDto = z.infer<typeof trangKhoaDto>;
