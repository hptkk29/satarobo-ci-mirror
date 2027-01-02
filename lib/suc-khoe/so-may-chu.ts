/**
 * HỢP ĐỒNG «sổ sức khỏe lưu trong tài khoản» ở cổng phụ huynh (Owner 27/12/2026). THUẦN: client và máy chủ cùng import.
 * Ghi/đọc ở `lib/portal/so-suc-khoe.ts`; route `POST /api/portal/suc-khoe/so`; cờ `isSucKhoeLuuMayChuEnabled`.
 *
 * Trình duyệt chỉ gửi SỐ THÔ và CHỈ SỐ LỰA CHỌN; mọi schema là `strictObject` nên gửi kèm BMI / phân loại / kết quả / ghi chú / userId là bị từ chối.
 * KHÔNG lên máy chủ: ngày sinh đủ, vòng eo, mức vận động, thai kỳ, TÊN bệnh nền, thuốc, quan hệ trong nhà, thử thách đã tích (ở lại máy người dùng).
 * Báo cáo cá nhân (30/12/2026): chỉ mã lựa chọn, giới tính để so bảng chiều cao, và CÓ/KHÔNG việc cần hỏi bác sĩ. Không lưu kết quả; báo cáo dựng lại từ câu trả lời.
 */
import { z } from "zod";
import { laNgayHopLe } from "@/lib/format/thoi-gian-vn";
import { docTraLoiBaoCao, PHIEN_BAN_CAU_BAO_CAO, traLoiBaoCaoHopLe, type TraLoiBaoCao } from "./bao-cao/cau-hoi";
import { laTre, nhomTuoi } from "./dong-co-goc";
import { KHAO_SAT_CONG } from "./khao-sat-cong";
import { kiemBan, TOI_DA_BAN, TOI_DA_NGUOI_CONG } from "./so-cong";

/** Đổi MỘT chữ trong `VAN_BAN_DONG_Y` ⇒ phải đổi phiên bản (lưới `[SMC-04]` ghim). Phiên bản mới ⇒ máy chủ chặn ghi tới khi phụ huynh đồng ý lại. */
export const PHIEN_BAN_DONG_Y = "suc-khoe-tai-khoan/2026-12-30";
export const VAN_BAN_DONG_Y = {
  tieuDe: "Đồng ý lưu sổ sức khỏe gia đình trong tài khoản",
  doan: [
    "Sata Robo sẽ lưu trong tài khoản này: tên gọi ở nhà và tháng năm sinh của từng thành viên, chiều cao, cân nặng, câu trả lời khảo sát thói quen, câu trả lời để làm báo cáo cá nhân (giờ ngủ, vận động, màn hình, ăn uống, sở thích, đồ dùng có sẵn, lịch rảnh, điều cần tránh khi vận động, thực phẩm không ăn và dị ứng), giới tính dùng để so với bảng chiều cao, có hay không việc cần hỏi bác sĩ trước, và ngày của mỗi lần. Đây là dữ liệu sức khỏe, thuộc loại dữ liệu cá nhân nhạy cảm, có thể gồm dữ liệu của trẻ em.",
    "Mục đích duy nhất: để ba mẹ xem lại, so sánh các lần và dùng tiếp khi đổi máy. Sata Robo không dùng dữ liệu này để tư vấn tuyển sinh, quảng cáo, chấm điểm khách hàng, và không chuyển cho bên khác vì các mục đích đó.",
    "Trong hệ thống, chỉ tài khoản đang đăng nhập mở được sổ; nhân viên Sata Robo không có màn hình để xem. Dữ liệu nằm trên máy chủ của Sata Robo, nơi bộ phận kỹ thuật vận hành và sao lưu.",
    "Dữ liệu được giữ tới khi ba mẹ xoá, thôi lưu hoặc tài khoản bị xoá. Ba mẹ xoá được từng lần, từng thành viên hoặc tất cả, và tải bản sao bất cứ lúc nào. Khi thôi lưu, toàn bộ sổ trong tài khoản bị xoá ngay; chỉ giữ lại phiên bản văn bản này cùng thời điểm đồng ý và thời điểm rút. Bản sao lưu kỹ thuật có thể còn dữ liệu cũ thêm một thời gian, như nêu trong Chính sách bảo mật.",
    "Không đồng ý cũng không sao: sổ vẫn dùng được như cũ và chỉ nằm trên máy này.",
  ],
  xacNhan:
    "Tôi đồng ý cho Sata Robo lưu sổ sức khỏe gia đình trong tài khoản này theo nội dung trên. Tôi là cha, mẹ hoặc người giám hộ của các con có trong sổ và đã hỏi ý kiến con từ đủ 7 tuổi; người lớn khác có trong sổ đã đồng ý để tôi lưu.",
} as const;

/** Câu trả lời lưu theo VỊ TRÍ câu và lựa chọn ⇒ sửa `KHAO_SAT_CONG` là phải đổi phiên bản (lưới `[SMC-04]` ghim). */
export const PHIEN_BAN_CAU_HOI = "khao-sat-cong/2026-11-08";

export const DAI_TEN = 20;
/** Trần số lần mỗi thành viên. Đầy ⇒ từ chối và mời xoá bớt; không bao giờ tự xoá lịch sử. */
export const TRAN_DO = 60;
export const TRAN_KHAO_SAT = 24;
export const TRAN_BAO_CAO = 24;

export type BoCau = "tre" | "lon";
export type TraLoi = Record<string, number | number[]>;
export type LanDo = { id: string; ngay: string; cao: number; nang: number; /** Máy chủ tính lại từ số đã lưu, 1 chữ số thập phân. */ bmi: number };
/** `docDuoc` = false: trả lời theo ngân hàng câu hỏi phiên bản khác ⇒ không gắn được nhãn, không so sánh. */
export type LanKhaoSat = { id: string; ngay: string; bo: BoCau; docDuoc: boolean; tl: TraLoi };
/** Một lần làm báo cáo đã lưu. `doId` = lần đo đã dùng, null khi lúc đó không có hoặc lần đo đã bị xoá. `docDuoc` = câu hỏi còn đúng phiên bản. */
export type LanBaoCaoTk = { id: string; ngay: string; quyTac: string; docDuoc: boolean; tl: TraLoiBaoCao; gt: "nu" | "nam" | null; canHoiBacSi: boolean | null; doId: string | null };
/** `lanDo`, `khaoSat`, `baoCao`: mới nhất đứng đầu. `lanDo` luôn ≥ 1. */
export type ThanhVien = { id: string; khoa: string; ten: string; thangSinh: string; lanDo: LanDo[]; khaoSat: LanKhaoSat[]; baoCao: LanBaoCaoTk[] };
export type SoTaiKhoan = { dongY: { phienBan: string; luc: string } | null; nguoi: ThanhVien[] };

/**
 * `homNay`: bé sinh ngay trong tháng này ⇒ kẹp về hôm nay (ngày sinh ở tương lai làm động cơ mất nhóm tuổi).
 * Chỉ biết tháng sinh ⇒ coi như sinh ngày CUỐI tháng: tuổi tính ra không bao giờ già hơn thật, nên người chưa đủ 18 không bị phân loại BMI sớm.
 */
export function ngaySinhTuThang(thangSinh: string, homNay: string): string {
  const [nam, thang] = thangSinh.split("-").map(Number) as [number, number];
  const cuoi = `${thangSinh}-${String(new Date(Date.UTC(nam, thang, 0)).getUTCDate()).padStart(2, "0")}`;
  return cuoi > homNay && homNay.startsWith(thangSinh) ? homNay : cuoi;
}

/** Nhóm tuổi tại một ngày. Động cơ gốc nhận tham số thứ hai này nhưng kiểu suy ra là `undefined`; giữ nguyên tệp công thức, khai kiểu ở đây. */
export const nhomTuoiTai = nhomTuoi as unknown as (ngaySinh: string, ngay: string) => string | null;

/** Bộ câu theo tuổi tại NGÀY làm. Trong đúng tháng tròn 18 tuổi thì cả hai bộ đều có thể đúng (không biết ngày sinh). */
export function boCauHopLe(thangSinh: string, ngay: string): BoCau[] {
  const bo = [ngaySinhTuThang(thangSinh, ngay), `${thangSinh}-01`].map((ns): BoCau => (laTre(nhomTuoiTai(ns, ngay)) ? "tre" : "lon"));
  return [...new Set(bo)];
}

/** Trả lời đúng khuôn của bộ câu thật: câu có thật, kiểu 1 là một lựa chọn, kiểu 2 là danh sách không trùng, không rỗng. */
export function traLoiHopLe(bo: BoCau, tl: TraLoi): boolean {
  const cau = KHAO_SAT_CONG[bo];
  const muc = Object.entries(tl);
  return (
    muc.length > 0 &&
    muc.every(([k, v]) => {
      const c = /^(0|[1-9]\d?)$/.test(k) ? cau[Number(k)] : undefined;
      if (!c) return false;
      const trong = (i: number) => Number.isInteger(i) && i >= 0 && i < c[4].length;
      if (c[3] === 1) return typeof v === "number" && trong(v);
      return Array.isArray(v) && v.length > 0 && new Set(v).size === v.length && v.every(trong);
    })
  );
}

const khoa = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const id = z.string().min(1).max(40);
const ngay = z.string().refine(laNgayHopLe);
/** Tên gọi ở nhà: chữ, dấu cách, dấu chấm/gạch, tối đa 2 chữ số («Bé 2») — không đủ chỗ cho số điện thoại, email hay ghi chú. */
const ten = z
  .string()
  .trim()
  .min(1)
  .max(DAI_TEN)
  .regex(/^[\p{L}\p{M}\d .'-]+$/u)
  .refine((s) => (s.match(/\d/g) ?? []).length <= 2);
const thangSinh = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/);
const so = z.number().finite();
const doMoi = z.strictObject({ khoa, ngay, cao: so, nang: so });
const khaoSatMoi = z.strictObject({
  khoa,
  ngay,
  bo: z.enum(["tre", "lon"]),
  phienBan: z.literal(PHIEN_BAN_CAU_HOI),
  tl: z.record(z.string().max(2), z.union([z.number(), z.array(z.number()).max(12)])),
});
const baoCaoMoi = z.strictObject({
  khoa,
  ngay,
  quyTac: z.string().regex(/^bao-cao\/[\d.-]{1,24}$/),
  phienBanCau: z.literal(PHIEN_BAN_CAU_BAO_CAO),
  tl: z.record(z.string().max(12), z.array(z.string().max(20)).max(60)),
  gt: z.enum(["nu", "nam"]).nullable(),
  canHoiBacSi: z.boolean().nullable(),
  doId: id.nullable(),
});
export type BaoCaoMoi = z.infer<typeof baoCaoMoi>;
export const nguoiNhapSchema = z.strictObject({ khoa, ten, thangSinh, lanDo: z.array(doMoi).min(1).max(TOI_DA_BAN), khaoSat: khaoSatMoi.nullable() });
export type NguoiNhap = z.infer<typeof nguoiNhapSchema>;
const nhap = z.array(nguoiNhapSchema).min(1).max(TOI_DA_NGUOI_CONG);

export const yeuCauSoSchema = z.discriminatedUnion("viec", [
  z.strictObject({ viec: z.literal("doc") }),
  z.strictObject({ viec: z.literal("bat"), dongY: z.literal(true), phienBan: z.literal(PHIEN_BAN_DONG_Y), nhap: nhap.nullable() }),
  /** Rút đồng ý: xoá hết dữ liệu sức khỏe của tài khoản. */
  z.strictObject({ viec: z.literal("rut") }),
  z.strictObject({ viec: z.literal("nhap"), nhap }),
  z.strictObject({ viec: z.literal("them-nguoi"), khoa, ten, thangSinh, lanDo: doMoi }),
  /** Đổi tên gọi / tháng sinh, giữ lịch sử. */
  z.strictObject({ viec: z.literal("sua-nguoi"), id, ten, thangSinh }),
  z.strictObject({ viec: z.literal("them-do"), nguoiId: id, lanDo: doMoi }),
  z.strictObject({ viec: z.literal("them-khao-sat"), nguoiId: id, khaoSat: khaoSatMoi }),
  z.strictObject({ viec: z.literal("them-bao-cao"), nguoiId: id, baoCao: baoCaoMoi }),
  z.strictObject({ viec: z.literal("xoa-do"), id }),
  z.strictObject({ viec: z.literal("xoa-bao-cao"), id }),
  z.strictObject({ viec: z.literal("xoa-khao-sat"), id }),
  z.strictObject({ viec: z.literal("xoa-nguoi"), id }),
  z.strictObject({ viec: z.literal("xoa-het") }),
]);
export type YeuCauSo = z.infer<typeof yeuCauSoSchema>;

/** Việc vẫn chạy khi cờ lưu TẮT mà phụ huynh đã từng lưu: xem, tải bản sao, xoá, rút. Việc không có ở đây (mọi việc ghi thêm) ⇒ 404. */
export const VIEC_KHI_TAM_DUNG: readonly YeuCauSo["viec"][] = ["doc", "rut", "xoa-do", "xoa-khao-sat", "xoa-bao-cao", "xoa-nguoi", "xoa-het"];

type NguoiCanKiem = { thangSinh: string; lanDo: readonly z.infer<typeof doMoi>[]; khaoSat: z.infer<typeof khaoSatMoi> | null };
/** Phép kiểm cần biết hôm nay (giờ VN) và tháng sinh: `kiemBan` của sổ, không trước tháng sinh, đúng bộ câu theo tuổi. */
export function duLieuNguoiHopLe(n: NguoiCanKiem, homNay: string): boolean {
  const ngayDung = (d: string) => d <= homNay && d.slice(0, 7) >= n.thangSinh;
  return (
    n.thangSinh <= homNay.slice(0, 7) &&
    n.lanDo.every((d) => kiemBan({ ...d, eo: null }, homNay) === null && ngayDung(d.ngay)) &&
    (n.khaoSat === null || (ngayDung(n.khaoSat.ngay) && boCauHopLe(n.thangSinh, n.khaoSat.ngay).includes(n.khaoSat.bo) && traLoiHopLe(n.khaoSat.bo, n.khaoSat.tl)))
  );
}

/** Ngày không ở tương lai, không trước tháng sinh, và mọi lựa chọn có thật trong bộ câu của nhóm tuổi tại ngày làm. */
export function baoCaoHopLe(thangSinh: string, b: Pick<BaoCaoMoi, "ngay" | "tl">, homNay: string): boolean {
  return b.ngay <= homNay && b.ngay.slice(0, 7) >= thangSinh && boCauHopLe(thangSinh, b.ngay).some((bo) => traLoiBaoCaoHopLe(b.tl, bo === "tre"));
}

/** Đọc câu trả lời đã lưu: bỏ mã không còn trong bộ câu hiện hành, không bao giờ ném. */
export const docTraLoiDaLuu = (x: unknown): TraLoiBaoCao => docTraLoiBaoCao(x);

/** Lịch sử đã lưu có còn hợp lý với tháng sinh MỚI không. Khảo sát của ngân hàng câu cũ: không đọc được câu trả lời nên chỉ kiểm ngày và nhóm tuổi. */
export function lichSuHopLe(thangSinh: string, lanDo: NguoiCanKiem["lanDo"], khaoSat: readonly (NonNullable<NguoiCanKiem["khaoSat"]> & { docDuoc: boolean })[], homNay: string): boolean {
  return (
    duLieuNguoiHopLe({ thangSinh, lanDo, khaoSat: null }, homNay) &&
    khaoSat.every(({ docDuoc, ...k }) => (docDuoc ? duLieuNguoiHopLe({ thangSinh, lanDo: [], khaoSat: k }, homNay) : k.ngay.slice(0, 7) >= thangSinh && boCauHopLe(thangSinh, k.ngay).includes(k.bo)))
  );
}

export type MaLoiSo = "THANG_SINH_SAI" | "CHUA_DANG_NHAP" | "DU_LIEU_SAI" | "QUA_NHIEU_LAN" | "CHUA_DONG_Y" | "KHONG_THAY" | "DAY_NGUOI" | "DAY_LAN" | "CON_MOT_LAN" | "CHUA_LUU_DUOC";
export type PhanHoiSo = { ok: true; so: SoTaiKhoan } | { ok: false; loi: MaLoiSo };

export const tenHopLe = (s: string): boolean => ten.safeParse(s).success;

/** Bỏ câu nhiều lựa chọn đã bấm rồi bỏ hết (mảng rỗng). */
export const gonTraLoi = (tl: TraLoi): TraLoi => Object.fromEntries(Object.entries(tl).filter(([, v]) => !Array.isArray(v) || v.length > 0));

/** Câu dùng để theo dõi qua các lần. Lựa chọn của ba câu này xếp tăng dần theo LƯỢNG (không phải tốt/xấu). */
export const CAU_THEO_DOI = [
  { ten: "Giấc ngủ", so: 3 },
  { ten: "Vận động", so: 2 },
  { ten: "Màn hình", so: 4 },
] as const;

export type CauDaTraLoi = { so: number; cau: string; traLoi: string };
/** Gắn nhãn thật của ngân hàng câu hỏi cho một lần khảo sát. */
export function docTraLoi(bo: BoCau, tl: TraLoi, ten: string): CauDaTraLoi[] {
  return KHAO_SAT_CONG[bo].flatMap((c, so) => {
    const v = tl[String(so)];
    const chon = (v === undefined ? [] : Array.isArray(v) ? v : [v]).flatMap((i) => c[4][i] ?? []);
    return chon.length > 0 ? [{ so, cau: c[2].replaceAll("{ten}", ten), traLoi: chon.join(", ") }] : [];
  });
}
