import "server-only";

/**
 * PS-v3 — MỘT nguồn token của site public V3 (ADR-PS-02 D-05).
 *
 * Trích từ Figma, collection «Public · Design System» (mode «Sáng» + «Tối») và text style «Public DS v2/…».
 * Đo ngày 30/11/2026: 58 biến, 28 text style. Sửa giá trị = sửa theo Figma, rồi sửa
 * `app/(public)/pub-design/pub3-token.css` cho khớp (lưới `tokens.test.ts` đỏ nếu lệch).
 *
 * Chỉ là DỮ LIỆU + phép đặt tên. Không sinh CSS lúc chạy (ADR §3.3). Chưa trang nào dùng.
 */

/** [tên biến Figma, giá trị Sáng, giá trị Tối] — hex chữ thường, 8 chữ số khi có độ trong suốt. */
export const PUB_BIEN_MAU = [
  ["color/surface", "#ffffff", "#1c0b2c"],
  ["color/canvas", "#ffffff", "#140820"],
  ["color/surface-2", "#fff6ee", "#22103a"],
  ["color/ink", "#1f1530", "#ffffff"],
  ["color/ink-2", "#3f3352", "#e6daf2"],
  ["color/muted", "#6b5d7b", "#d2c1e3"],
  ["color/line", "#e5e2e6", "#2c2136"],
  ["color/line-strong", "#d1cbd6", "#3d2f4c"],
  ["color/line-control", "#8c7f99", "#8a7a9c"],
  ["color/action", "#4e237d", "#d6b0f5"],
  ["color/action-strong", "#2a1145", "#e6cdf9"],
  ["color/action-soft", "#f3e8ff", "#33194f"],
  ["color/action-ink", "#4e237d", "#d6b0f5"],
  ["color/on-action", "#ffffff", "#1c0b2c"],
  ["color/cta", "#f97316", "#fe8f2d"],
  ["color/cta-strong", "#ea580c", "#ffa24d"],
  ["color/cta-soft", "#fff6ee", "#3a2312"],
  ["color/cta-ink", "#b34f0a", "#ffa24d"],
  ["color/on-cta", "#241133", "#241133"],
  ["color/success-ink", "#047857", "#6ee7b7"],
  ["color/success-soft", "#e2f7f0", "#14332a"],
  ["color/warning-ink", "#92400e", "#fcd34d"],
  ["color/warning-soft", "#fef3e2", "#3a2e12"],
  ["color/danger-ink", "#b91c1c", "#fca5a5"],
  ["color/danger-soft", "#fde9e9", "#3d1c1c"],
  ["color/info-ink", "#1d4ed8", "#93c5fd"],
  ["color/info-soft", "#e8f0fe", "#1b2a47"],
  ["color/focus", "#7c3aed", "#d6b0f5"],
  ["color/footer", "#1c0b2c", "#0e0517"],
  ["color/on-footer", "#ffffff", "#ffffff"],
  ["color/on-footer-2", "#d2c1e3", "#d2c1e3"],
  ["color/image-bg", "#f3f1ef", "#2a2233"],
  ["color/scrim", "#1c0b2c99", "#00000099"],
  ["color/selected", "#1f1530", "#ffffff"],
  ["color/price-old", "#8c7f99", "#9d90ab"],
] as const satisfies readonly (readonly [`color/${string}`, string, string])[];

/** [tên biến Figma, giá trị Sáng, giá trị Tối] — đơn vị px. `size/sidebar-w = 0` là đúng như Figma. */
export const PUB_BIEN_SO = [
  ["spacing/space-1", 4, 4],
  ["spacing/space-2", 8, 8],
  ["spacing/space-3", 12, 12],
  ["spacing/space-4", 16, 16],
  ["spacing/space-5", 20, 20],
  ["spacing/space-6", 24, 24],
  ["spacing/space-8", 32, 32],
  ["spacing/space-12", 48, 48],
  ["radius/radius-sm", 8, 8],
  ["radius/radius-md", 10, 10],
  ["radius/radius-lg", 16, 16],
  ["radius/radius-xl", 20, 20],
  ["radius/radius-2xl", 28, 28],
  ["radius/btn-radius", 999, 999],
  ["radius/card-radius", 16, 16],
  ["size/control-h", 44, 44],
  ["size/control-h-sm", 36, 36],
  ["size/control-h-lg", 52, 52],
  ["size/touch-min", 44, 44],
  ["size/table-row-h", 48, 48],
  ["size/sidebar-w", 0, 0],
  ["size/tabbar-h", 64, 64],
  ["size/text-base", 15, 15],
] as const satisfies readonly (readonly [`${"spacing" | "radius" | "size"}/${string}`, number, number])[];

export type KieuChuFigma = {
  /** Phần sau «Public DS v2/». */
  readonly ten: string;
  /** Chỉ GHI NHẬN họ phông theo Figma — chưa nạp, chưa gắn phông nào. */
  readonly phong: "Barlow Condensed" | "Be Vietnam Pro";
  readonly kieu: "Regular" | "Medium" | "SemiBold" | "Bold" | "ExtraBold";
  readonly doDam: 400 | 500 | 600 | 700 | 800;
  readonly coChu: number;
  readonly caoDong: number;
  /** Figma «letterSpacing» đơn vị PERCENT. */
  readonly giaChuPhanTram: number;
  /** Mô tả trong Figma, nguyên văn. `textCase` của cả 28 style là ORIGINAL: câu «Viết hoa» là lời dặn, không phải thuộc tính. */
  readonly moTa?: string;
};

const B = "Barlow Condensed";
const V = "Be Vietnam Pro";

export const PUB_KIEU_CHU: readonly KieuChuFigma[] = [
  { ten: "hero", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 96, caoDong: 104, giaChuPhanTram: -1, moTa: "Tiêu đề hero desktop. Viết hoa. ≤ 3 dòng." },
  { ten: "d1", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 72, caoDong: 78, giaChuPhanTram: -1, moTa: "Tiêu đề trang / section lớn desktop." },
  { ten: "d2", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 56, caoDong: 61, giaChuPhanTram: -0.5 },
  { ten: "h1", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 40, caoDong: 44, giaChuPhanTram: -0.5 },
  { ten: "h2", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 30, caoDong: 33, giaChuPhanTram: 0 },
  { ten: "h3", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 23, caoDong: 26, giaChuPhanTram: 0 },
  { ten: "h4", phong: B, kieu: "Bold", doDam: 700, coChu: 18, caoDong: 21, giaChuPhanTram: 1 },
  { ten: "num", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 44, caoDong: 48, giaChuPhanTram: -0.5, moTa: "Con số / giá nổi bật." },
  { ten: "price", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 28, caoDong: 31, giaChuPhanTram: 0 },
  { ten: "hero-m", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 50, caoDong: 54, giaChuPhanTram: -0.5, moTa: "Tiêu đề hero mobile." },
  { ten: "d1-m", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 42, caoDong: 46, giaChuPhanTram: -0.5 },
  { ten: "d2-m", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 34, caoDong: 37, giaChuPhanTram: 0 },
  { ten: "h1-m", phong: B, kieu: "ExtraBold", doDam: 800, coChu: 29, caoDong: 32, giaChuPhanTram: 0 },
  { ten: "lead", phong: V, kieu: "Regular", doDam: 400, coChu: 19, caoDong: 30, giaChuPhanTram: 0, moTa: "Đoạn mở đầu." },
  { ten: "body-l", phong: V, kieu: "Regular", doDam: 400, coChu: 17, caoDong: 27, giaChuPhanTram: 0 },
  { ten: "body", phong: V, kieu: "Regular", doDam: 400, coChu: 15, caoDong: 24, giaChuPhanTram: 0 },
  { ten: "body-sb", phong: V, kieu: "SemiBold", doDam: 600, coChu: 15, caoDong: 24, giaChuPhanTram: 0 },
  { ten: "small", phong: V, kieu: "Regular", doDam: 400, coChu: 14, caoDong: 22, giaChuPhanTram: 0 },
  { ten: "small-sb", phong: V, kieu: "SemiBold", doDam: 600, coChu: 14, caoDong: 22, giaChuPhanTram: 0 },
  { ten: "label", phong: V, kieu: "SemiBold", doDam: 600, coChu: 13, caoDong: 18, giaChuPhanTram: 0 },
  { ten: "caption", phong: V, kieu: "Regular", doDam: 400, coChu: 12, caoDong: 18, giaChuPhanTram: 0 },
  { ten: "eyebrow", phong: V, kieu: "SemiBold", doDam: 600, coChu: 12, caoDong: 16, giaChuPhanTram: 8, moTa: "Nhãn nhỏ viết hoa. Dùng tiết chế." },
  { ten: "nav", phong: V, kieu: "SemiBold", doDam: 600, coChu: 15, caoDong: 20, giaChuPhanTram: 0 },
  { ten: "btn", phong: V, kieu: "SemiBold", doDam: 600, coChu: 15, caoDong: 20, giaChuPhanTram: 0 },
  { ten: "btn-l", phong: V, kieu: "SemiBold", doDam: 600, coChu: 16, caoDong: 20, giaChuPhanTram: 0 },
  { ten: "title", phong: V, kieu: "SemiBold", doDam: 600, coChu: 17, caoDong: 24, giaChuPhanTram: 0, moTa: "Tên sản phẩm / khoá trên thẻ." },
  { ten: "title-l", phong: V, kieu: "SemiBold", doDam: 600, coChu: 20, caoDong: 28, giaChuPhanTram: 0 },
  { ten: "mono", phong: V, kieu: "Medium", doDam: 500, coChu: 13, caoDong: 18, giaChuPhanTram: 2 },
];

/** `color/ink` → `--pub-ink` · `spacing/space-4` → `--pub-space-4` · `radius/btn-radius` → `--pub-btn-radius` · `size/control-h` → `--pub-control-h`. */
export function tenBienCss(tenFigma: string): `--pub-${string}` {
  return `--pub-${tenFigma.slice(tenFigma.indexOf("/") + 1)}`;
}

/** Bốn biến của một text style: `--pub-type-<tên>-{size,line,weight,tracking}`. Không có biến họ phông (chưa gắn phông). */
export function tenBienKieuChu(ten: string) {
  return {
    size: `--pub-type-${ten}-size`,
    line: `--pub-type-${ten}-line`,
    weight: `--pub-type-${ten}-weight`,
    tracking: `--pub-type-${ten}-tracking`,
  } as const;
}

/**
 * Khối `pub` trong `@theme inline` của `app/globals.css` (N-4, kết luận S-2): MỘT dòng Tailwind cho mỗi biến `--pub-*`, giá trị `var(--pub-*)`.
 * Biến `--pub-*` chỉ được định nghĩa dưới `.page` ⇒ tiện ích tên «<nhóm>-pub-<tên>» (màu, đệm, bo góc, cỡ chữ) vô hiệu ngoài `.page`.
 * `size/text-base` KHÔNG vào khối (tiện ích cỡ chữ đi qua 28 text style, không qua biến lẻ) — đó là lời khai có chủ ý, lưới `PUB3-TW-01` canh.
 *
 * Quy tắc tên: `color/X` → `--color-pub-X` · `spacing/space-N` → `--spacing-pub-N` · `size/{control-h…tabbar-h}` → `--spacing-pub-<tên>` ·
 * `radius/radius-X` → `--radius-pub-X` · `radius/btn-radius` → `--radius-pub-btn` · `radius/card-radius` → `--radius-pub-card`.
 */
export const BIEN_SO_KHONG_VAO_THEME: readonly string[] = ["size/text-base"];

/** Tên biến `@theme` của Tailwind cho một biến Figma (màu / số). `null` = cố ý không đưa vào khối. */
export function tenThemeTailwind(tenFigma: string): `--${"color" | "spacing" | "radius"}-pub-${string}` | null {
  if (BIEN_SO_KHONG_VAO_THEME.includes(tenFigma)) return null;
  const [nhom, ten] = tenFigma.split("/") as [string, string];
  switch (nhom) {
    case "color":
      return `--color-pub-${ten}`;
    case "spacing":
      return `--spacing-pub-${ten.replace(/^space-/, "")}`;
    case "size":
      return `--spacing-pub-${ten}`;
    case "radius":
      return `--radius-pub-${ten.replace(/^radius-/, "").replace(/-radius$/, "")}`;
    default:
      throw new Error(`nhóm biến Figma lạ: ${tenFigma}`);
  }
}

/** Bốn dòng `@theme` của một text style: cỡ chữ + ba thuộc tính phụ mà Tailwind v4 đọc theo hậu tố `--line-height` / `--letter-spacing` / `--font-weight`. */
export function dongThemeKieuChu(ten: string) {
  const g = tenBienKieuChu(ten);
  const goc = `--text-pub-${ten}` as const;
  return [
    [goc, `var(${g.size})`],
    [`${goc}--line-height`, `var(${g.line})`],
    [`${goc}--letter-spacing`, `var(${g.tracking})`],
    [`${goc}--font-weight`, `var(${g.weight})`],
  ] as const;
}

/** Toàn bộ dòng của khối `pub`, đúng thứ tự khai: màu → khoảng cách → kích thước → bo góc → text style. */
export function dongKhoiTheme(): (readonly [string, string])[] {
  const dong: (readonly [string, string])[] = [];
  for (const [ten] of PUB_BIEN_MAU) dong.push([tenThemeTailwind(ten)!, `var(${tenBienCss(ten)})`]);
  for (const nhom of ["spacing", "size", "radius"]) {
    for (const [ten] of PUB_BIEN_SO) {
      const t = tenThemeTailwind(ten);
      if (t && ten.startsWith(`${nhom}/`)) dong.push([t, `var(${tenBienCss(ten)})`]);
    }
  }
  for (const k of PUB_KIEU_CHU) dong.push(...dongThemeKieuChu(k.ten));
  return dong;
}
