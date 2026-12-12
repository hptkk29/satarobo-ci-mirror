import "server-only";

/**
 * PS-v3 — kiểu dùng chung và khuôn khai báo khối / trang (ADR-PS-02 D-01, D-02, D-03; §3.1–3.2).
 *
 * Khối = Server Component thuần nhận props JSON; trang = cấu hình TS ghép khối theo vùng. KHÔNG có bảng tra `key → Component`,
 * không lưu định nghĩa trang vào DB (§3.3). Vì không có bảng trung tâm, «`key` không dùng lại» chỉ được canh trong phạm vi MỘT trang.
 */
import type { ReactNode } from "react";
import { z } from "zod";
import { VT_RE, VT_TOI_DA } from "@/lib/pub-anh/vi-tri-thuan";

// ─── Ảnh ─────────────────────────────────────────────────────────────────────

/**
 * Tham chiếu ảnh — không bao giờ là URL (§3.2 dòng 1, 9).
 * `thiet-ke`: mã ảnh thiết kế, vẽ qua `PubAnh` (giữ ảnh admin thay). `noi-dung`: khoá ảnh bài viết (D-12).
 * Hai biểu thức không cho `:` và không cho `/` đứng đầu ⇒ loại `https:`, `data:`, `//host`, đường dẫn tuyệt đối.
 */
export const anhRef = z.discriminatedUnion("loai", [
  z.strictObject({
    loai: z.literal("thiet-ke"),
    id: z.string().max(100).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
    /** D2 (Owner 04/12): khoá VỊ TRÍ để admin thay ảnh riêng chỗ này (`lib/pub-anh/vi-tri-thuan.ts`). Không có ⇒ chỉ thay được theo mã. */
    vt: z.string().max(VT_TOI_DA).regex(VT_RE).optional(),
  }),
  z.strictObject({
    loai: z.literal("noi-dung"),
    khoa: z
      .string()
      .max(300)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
      .refine((s) => !s.includes("..") && !s.includes("//"), "Khoá ảnh không được chứa «..» hoặc «//»"),
  }),
]);
export type AnhRef = z.infer<typeof anhRef>;

// ─── Khối ────────────────────────────────────────────────────────────────────

/** ADR-PS-02 mới nêu một loại. Thêm loại khi có khối thật cần, không đặt trước. */
export type LoaiKhoi = "SECTION";

/** Dữ liệu binding mà renderer đưa cho khối, theo khoá binding. Khối không tự nạp. */
export type DuLieuKhoi = Readonly<Record<string, unknown>>;

export type DinhNghiaKhoi<S extends z.ZodType = z.ZodType> = {
  readonly key: string;
  /** Đổi vỡ props thì tăng. */
  readonly version: number;
  readonly kind: LoaiKhoi;
  readonly props: S;
  readonly bindings: readonly string[];
  /** `true` cho khối pháp lý / hệ thống. */
  readonly locked: boolean;
  /** Hàm cờ đang có (vd `isDiscEnabled`). Cờ không phải entitlement. */
  readonly yeuCau: (() => boolean) | null;
  // Cú pháp phương thức là CỐ Ý (so tham số hai chiều): khối có props riêng vẫn xếp chung được vào một vùng mà không cần `any`.
  Component(dauVao: { props: z.output<S>; data: DuLieuKhoi }): ReactNode;
};

/** Một khối đã đặt vào trang, kèm props đã kiểm. */
export type KhoiTrongVung = {
  readonly khoi: DinhNghiaKhoi;
  readonly props: unknown;
};

const KHOA_KHOI = /^pub(\.[a-z0-9]+(-[a-z0-9]+)*){2,}$/; // ≥ 2 đoạn sau «pub.»: nhóm + tên

// Dấu «đã qua cổng». `WeakSet` riêng của mô-đun, KHÔNG phải thuộc tính trên đối tượng: bản chép `{ ...x }` và đối tượng tự dựng
// đều không mang dấu. Không export ⇒ chỉ `dinhNghiaKhoi` và `dung` đóng được dấu.
const KHOI_DA_KIEM = new WeakSet<object>();
const ENTRY_DA_KIEM = new WeakSet<object>();
const KHOA_LA = "__khoaLaDeThuStrict";

/** Kiểm BẰNG HÀNH VI (không đọc ruột zod): schema phải TỪ CHỐI một khoá lạ ở gốc. `z.object` (lặng lẽ cắt) và loose đều trượt. */
function laStrictObject(schema: z.ZodType): boolean {
  const kq = schema.safeParse({ [KHOA_LA]: 1 });
  return !kq.success && kq.error.issues.some((i) => i.code === "unrecognized_keys" && i.path.length === 0 && i.keys.includes(KHOA_LA));
}

export function dinhNghiaKhoi<S extends z.ZodType>(khoi: DinhNghiaKhoi<S>): DinhNghiaKhoi<S> {
  if (!KHOA_KHOI.test(khoi.key)) throw new Error(`Khối «${khoi.key}»: key phải có dạng «pub.nhom.ten» (chữ thường, số, gạch nối)`);
  if (!Number.isInteger(khoi.version) || khoi.version < 1) throw new Error(`Khối «${khoi.key}»: version phải là số nguyên ≥ 1`);
  if (!laStrictObject(khoi.props)) throw new Error(`Khối «${khoi.key}»: props phải là z.strictObject`);
  if (new Set(khoi.bindings).size !== khoi.bindings.length) throw new Error(`Khối «${khoi.key}»: khoá binding bị lặp`);
  const daKiem = Object.freeze(khoi);
  KHOI_DA_KIEM.add(daKiem);
  return daKiem;
}

// ─── Lưới props JSON ─────────────────────────────────────────────────────────

const KHOA_CAM = new Set(["className", "style", "dangerouslySetInnerHTML"]);
// Thẻ HTML / chú thích HTML. `<https://…>` và `<a@b.vn>` (liên kết tự động của Markdown) không khớp vì sau tên không phải khoảng trắng, `/`, `>`.
const CHUOI_HTML = /<\/?[A-Za-z][A-Za-z0-9-]*(?=[\s/>])|<!--|<!doctype/i;

/**
 * Trả mô tả lỗi ĐẦU TIÊN khiến `giaTri` không phải props JSON thuần, hoặc `null`.
 * Chặn: thứ không sống sót qua `JSON.parse(JSON.stringify(x))` y nguyên (undefined, hàm, symbol — gồm React element —, bigint,
 * NaN/Infinity/-0, Date và mọi thể hiện của lớp, mảng thưa, vòng lặp), khoá `className`/`style`, chuỗi HTML.
 */
export function timLoiPropsJson(giaTri: unknown, duong = "props", dangDuyet: Set<object> = new Set()): string | null {
  if (giaTri === null || typeof giaTri === "boolean") return null;
  if (typeof giaTri === "string") return CHUOI_HTML.test(giaTri) ? `${duong}: chuỗi chứa HTML (chữ dài dùng Markdown)` : null;
  if (typeof giaTri === "number") {
    return Number.isFinite(giaTri) && !Object.is(giaTri, -0) ? null : `${duong}: số không giữ được qua JSON`;
  }
  if (typeof giaTri !== "object") return `${duong}: kiểu «${typeof giaTri}» không phải JSON`;

  const laMang = Array.isArray(giaTri);
  if (!laMang && Object.getPrototypeOf(giaTri) !== Object.prototype) return `${duong}: không phải đối tượng thuần`;
  if (laMang && Object.getPrototypeOf(giaTri) !== Array.prototype) return `${duong}: không phải mảng thuần (lớp con của Array)`;
  if (Object.getOwnPropertySymbols(giaTri).length > 0) return `${duong}: có khoá symbol (JSON bỏ khoá này)`;
  if (dangDuyet.has(giaTri)) return `${duong}: tham chiếu vòng`;
  dangDuyet.add(giaTri);

  let muc: [string, unknown][];
  if (laMang) {
    // Duyệt từng chỉ số: đếm `Object.keys` không đủ — một ô thủng cộng một thuộc tính thêm vẫn ra đúng bằng `length`.
    muc = [];
    for (let i = 0; i < giaTri.length; i++) {
      if (!(i in giaTri)) return `${duong}[${i}]: mảng thưa (ô thủng)`;
      muc.push([`[${i}]`, giaTri[i] as unknown]);
    }
    if (Object.keys(giaTri).length !== giaTri.length) return `${duong}: mảng có thuộc tính ngoài chỉ số`;
  } else {
    const cam = Object.keys(giaTri).find((k) => KHOA_CAM.has(k));
    if (cam) return `${duong}.${cam}: khoá bị cấm trong props`;
    muc = Object.entries(giaTri).map(([k, v]) => [`.${k}`, v]);
  }
  for (const [ten, v] of muc) {
    const loi = timLoiPropsJson(v, duong + ten, dangDuyet);
    if (loi) return loi;
  }
  dangDuyet.delete(giaTri);
  return null;
}

/** Đường dẫn của khoá có ở `vao` mà mất ở `ra` — bắt `z.object` LỒNG bên trong (lặng lẽ cắt khoá lạ). */
function timKhoaBiCat(vao: unknown, ra: unknown, duong = "props"): string | null {
  if (typeof vao !== "object" || vao === null || typeof ra !== "object" || ra === null) return null;
  for (const [k, v] of Object.entries(vao)) {
    if (!Object.hasOwn(ra, k)) return `${duong}.${k}`;
    const sau = timKhoaBiCat(v, (ra as Record<string, unknown>)[k], `${duong}.${k}`);
    if (sau) return sau;
  }
  return null;
}

/** Đặt một khối vào trang. Mọi cấu hình trang đi qua đây ⇒ lưới props JSON tự canh mọi làn; sai thì NÉM ngay khi nạp mô-đun. */
export function dung<S extends z.ZodType>(khoi: DinhNghiaKhoi<S>, props: z.input<S>): KhoiTrongVung {
  if (!KHOI_DA_KIEM.has(khoi)) throw new Error("dung: định nghĩa khối chưa qua dinhNghiaKhoi");
  const kq = khoi.props.safeParse(props);
  if (!kq.success) throw new Error(`Khối «${khoi.key}»: props không hợp lệ — ${z.prettifyError(kq.error)}`);
  // Thứ tự CỐ Ý: lưới JSON chạy trước để loại vòng lặp ⇒ phép so khoá bên dưới (đệ quy theo `kq.data`) luôn dừng.
  const loi = timLoiPropsJson(kq.data);
  if (loi) throw new Error(`Khối «${khoi.key}»: ${loi}`);
  const biCat = timKhoaBiCat(props, kq.data);
  if (biCat) throw new Error(`Khối «${khoi.key}»: ${biCat} bị schema cắt bỏ (object lồng cũng phải là strictObject)`);
  const entry = Object.freeze({ khoi, props: kq.data });
  ENTRY_DA_KIEM.add(entry);
  return entry;
}

// ─── Trang ───────────────────────────────────────────────────────────────────

/** Header, footer, thanh nổi là vùng hệ thống của layout — không nằm trong cấu hình trang. */
export type VungTrang = { readonly main: readonly KhoiTrongVung[] };

export type DinhNghiaTrang = {
  /** Cũng là khoá bật chuyển route (`daChuyenV3`). */
  readonly key: string;
  readonly route: `/${string}`;
  readonly zones: VungTrang;
};

/** Dạng khoá trang / khoá route: `trang-chu`, `tin-tuc.chi-tiet`. */
export const KHOA_TRANG = /^[a-z0-9]+([.-][a-z0-9]+)*$/;

export function dinhNghiaTrang(trang: DinhNghiaTrang): DinhNghiaTrang {
  if (!KHOA_TRANG.test(trang.key)) throw new Error(`Trang «${trang.key}»: key chỉ gồm chữ thường, số, «-», «.»`);
  if (!trang.route.startsWith("/")) throw new Error(`Trang «${trang.key}»: route phải bắt đầu bằng «/»`);
  const vung = Object.keys(trang.zones);
  if (vung.length !== 1 || vung[0] !== "main") throw new Error(`Trang «${trang.key}»: chỉ có vùng «main»`);
  const main = [...trang.zones.main]; // chụp MỘT lần: kiểm và trả về cùng một mảng
  const theoKhoa = new Map<string, DinhNghiaKhoi>();
  for (const [i, entry] of main.entries()) {
    if (!ENTRY_DA_KIEM.has(entry)) throw new Error(`Trang «${trang.key}»: mục main[${i}] không do dung() tạo`);
    const { khoi } = entry;
    const truoc = theoKhoa.get(khoi.key);
    if (truoc && truoc !== khoi) throw new Error(`Trang «${trang.key}»: hai khối khác nhau cùng key «${khoi.key}»`);
    theoKhoa.set(khoi.key, khoi);
  }
  return Object.freeze({ ...trang, zones: Object.freeze({ main: Object.freeze(main) }) });
}
