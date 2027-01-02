/**
 * NỘI DUNG «Hồ sơ Robot» dưới dạng DỮ LIỆU — THUẦN. Trang A4 trên web (in / lưu PDF) và tệp ảnh PNG tải về cùng dựng từ ĐÚNG danh sách này
 * ⇒ tệp tải về không thể thiếu thứ màn hình có. Mọi câu nói về con người là chữ engine máy chủ trả về (cùng chữ màn kết quả đã hiện);
 * ở đây chỉ có tiêu đề mục và lời dẫn giao diện. Không đọc kho nào, không gửi gì đi.
 */
import type { KetQuaCongKhai, KetQuaMotNguoi, MaNhom, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { HoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { doanCuaXuHuong, docTheoDiem, ghepDoiTheoDiem, theCoNhanDinh } from "@/lib/disc/chu-theo-diem";


type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;
export type CotDanhSach = { tieuDe: string; muc: readonly string[] };

export type Khoi =
  | { k: "bia"; ma: readonly MaNhom[]; tieuDe: string; phu: string }
  | { k: "h2"; chu: string }
  | { k: "h3"; chu: string }
  | { k: "doan"; chu: string; dam?: string }
  | { k: "nho"; chu: string }
  | { k: "rao"; dam?: string; chu: string }
  | { k: "bieu"; hang: readonly { ma: MaNhom; ten: string; diem: number }[]; chuThich: string }
  | { k: "cot"; trai: CotDanhSach; phai: CotDanhSach }
  | { k: "nhom"; ma: MaNhom; tieuDe: string; doan: readonly string[] }
  | { k: "noiBat"; tieuDe: string; chu: string }
  | { k: "viet"; nhan: string; so: number }
  | { k: "oViet"; chu: string };

export type TrangHoSo = { khoi: readonly Khoi[]; /** trang nhiều chữ ⇒ cỡ chữ in gọn hơn */ gon?: boolean; dau?: "trang" | "dong-hanh" | "ghi-chep" | "chung" };

/**
 * Một câu «chép cụm» khi từ ngưỡng này trở lên số chữ của nó nằm trong cụm BA chữ liền nhau đã in ở phần 1.
 * Đo thật mọi dạng × ba lứa: hai câu chép của «Tình huống gần gũi» đạt 0,50 và 0,53; câu cao kế tiếp 0,24.
 * Thước này chỉ thấy chữ CHÉP LẠI, không thấy cùng một ý nói bằng chữ khác — vì thế thẻ xu hướng đứng đầu bị bỏ theo CẤU TRÚC, không theo điểm đo.
 */
export const NGUONG_CHEP_CUM = 0.4;

export const tachCau = (doan: string): string[] => doan.split(/(?<=[.!?…])\s+/).filter((c) => c.trim());

/** Tỉ lệ chữ của `cau` nằm trong một cụm `n` chữ liền nhau cũng có trong một đoạn của `nguon`. */
export function phuCum(cau: string, nguon: readonly string[], n: number): number {
  const chu = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const cum = (ds: string[], i: number) => ds.slice(i, i + n).join(" ");
  const kho = new Set(nguon.flatMap((doan) => { const ds = chu(doan); return ds.slice(n - 1).map((_, i) => cum(ds, i)); }));
  const a = chu(cau);
  const trung = a.map(() => false);
  for (let i = 0; i + n <= a.length; i++) if (kho.has(cum(a, i))) trung.fill(true, i, i + n);
  return trung.filter(Boolean).length / (a.length || 1);
}

/** Mọi đoạn diễn giải đã in ở phần 1 của hồ sơ. */
export const doanPhan1 = (k: Duoc): string[] => [k.trongNhuTheNao, k.diemManh, k.choCanDeY, ...(k.pha ? [k.pha.than] : [])];

export const CHI_GHI_DIEM =
  "Thẻ chỉ ghi điểm là xu hướng có điểm dưới giữa thang, hoặc bằng điểm thấp nhất của lượt làm này: hồ sơ không viết thế mạnh hay chỗ cần để ý cho xu hướng đó.";

export const CHU_THICH_BIEU = "Thang 0–100 cho từng xu hướng. Bốn số này so với nhau trong chính hồ sơ này, không phải phần trăm và không so với ai khác.";

export function trangHoSoCuaCon(kq: KetQuaCongKhai, k: Duoc, ten: string, cauKhongChanDoan: string): TrangHoSo[] {
  const cd = docTheoDiem(k, kq.nhom);
  const lk = cd.loiKhuyen;
  const deu = k.loai === "deu";
  const nhom = (ma: MaNhom): NhomHienThi => kq.nhom.find((n) => n.ma === ma)!;
  const robot = cd.neuTen.length ? `${cd.neuTen.map((n) => n.nhanVat).join(" + ")} · ${cd.neuTen.map((n) => n.ten).join(" và ")}` : cd.tieuDe;
  const noi = k.bonNhom.filter((l) => k.noiBat.some((n) => n.ma === l.ma));
  // Engine trả bốn xu hướng theo thứ tự cố định D-I-S-C; hồ sơ xếp lại theo điểm của lượt này (bằng điểm giữ thứ tự cũ).
  const theoDiem = [...k.bonNhom].sort((a, b) => k.diem[b.ma] - k.diem[a.ma]);
  // Phần 1 là bản engine viết cho xu hướng nổi bật của lượt này. Ở phần 2 chỉ BỚT chữ engine, không viết thêm nhận định nào về trẻ:
  //  1. KHÔNG in thẻ của xu hướng đứng đầu (một nhóm trội và pha): thẻ đó là bản thứ hai, chữ khác, của cùng «thế mạnh» và «chỗ cần để ý».
  //     Phổ đều, đồng đỉnh (thứ tự chỉ do xếp hàng khi bằng điểm) và khi phần 1 không được viết (không có gì để lặp) ⇒ giữ đủ bốn thẻ.
  //  2. «Tình huống gần gũi»: bỏ từng câu chép cụm chữ của phần 1.
  //  3. câu khẳng định đi theo ĐIỂM, không chỉ theo thứ hạng (`theCoNhanDinh`).
  const dau = deu || cd.dongDinh || !cd.vietPhanMot ? undefined : k.noiBat[0];
  const the = theoDiem.filter((l) => l.ma !== dau?.ma);
  const coTheChiGhiDiem = the.some((l) => !theCoNhanDinh(k.diem, l.ma));
  const tinhHuong = (cd.vietPhanMot ? noi : []).map((l) => tachCau(l.bieuHien).filter((c) => phuCum(c, doanPhan1(k), 3) < NGUONG_CHEP_CUM).join(" ")).filter(Boolean);
  const loiDan = !dau
    ? "Mỗi người là pha trộn của cả bốn. Xếp theo điểm của lượt này, từ cao xuống thấp."
    : k.loai === "pha"
      ? `Mỗi người là pha trộn của cả bốn. Phần 1 đã mở bằng cặp ${k.noiBat.map((n) => n.ten).join(" và ")}. Dưới đây là ba xu hướng ngoài ${dau.ten} (xu hướng đứng đầu), xếp theo điểm của lượt này, từ cao xuống thấp.`
      : `Mỗi người là pha trộn của cả bốn. Phần 1 đã viết về ${dau.ten}, xu hướng đứng đầu. Dưới đây là ba xu hướng còn lại, xếp theo điểm của lượt này, từ cao xuống thấp.`;

  const trang1: Khoi[] = [
    { k: "bia", ma: (cd.neuTen.length ? cd.neuTen : kq.nhom).map((n) => n.ma), tieuDe: ten ? `Hồ sơ Robot của ${ten}` : "Hồ sơ Robot của con", phu: robot },
    ...(cd.pha ? [{ k: "doan", dam: `${cd.pha.tieuDe}.`, chu: cd.pha.than } as const] : []),
    ...(cd.dongDinh ? [{ k: "doan", chu: `${cd.tieuDe}.` } as const] : []),
    { k: "rao", dam: k.cauRao, chu: cauKhongChanDoan },
    ...(k.canhBao.length ? [{ k: "nho", chu: `Lưu ý về lượt làm bài: ${k.canhBao.join(" ")}` } as const] : []),
    { k: "bieu", hang: kq.nhom.map((n) => ({ ma: n.ma, ten: n.ten, diem: k.diem[n.ma] })), chuThich: CHU_THICH_BIEU },
    ...(cd.vietPhanMot
      ? ([
          { k: "h3", chu: "Thường trông như thế nào" },
          { k: "doan", chu: k.trongNhuTheNao },
          { k: "h3", chu: "Thế mạnh khi ở đúng chỗ" },
          { k: "doan", chu: k.diemManh },
          { k: "h3", chu: "Chỗ cần để ý" },
          { k: "doan", chu: k.choCanDeY },
        ] satisfies Khoi[])
      : ([{ k: "doan", chu: cd.cauThay! }] satisfies Khoi[])),
    { k: "oViet", chu: "Ba mẹ thấy đúng ở điểm nào, chưa đúng ở điểm nào?" },
  ];

  const trang2: Khoi[] = [
    { k: "h2", chu: dau ? "Ba xu hướng còn lại ở con trong lượt làm này" : "Bốn xu hướng ở con trong lượt làm này" },
    { k: "nho", chu: loiDan },
    ...(coTheChiGhiDiem ? [{ k: "nho", chu: CHI_GHI_DIEM } as const] : []),
    ...the.map((l): Khoi => ({ k: "nhom", ma: l.ma, tieuDe: `${nhom(l.ma).nhanVat} · ${nhom(l.ma).ten} (${k.diem[l.ma]}/100)`, doan: doanCuaXuHuong(k.diem, l) })),
    ...(tinhHuong.length ? [{ k: "h3", chu: "Tình huống gần gũi" } as const, ...tinhHuong.map((chu): Khoi => ({ k: "doan", chu }))] : []),
  ];

  // Lời khuyên của engine bám theo xu hướng ĐỨNG ĐẦU của lượt này — kể cả khi kết quả là pha hai xu hướng. Phải nói ra.
  const cho = cd.vietCho;
  const dongHanh: Khoi[] | null =
    lk && cho
      ? [
          { k: "h2", chu: "Ba mẹ nói chuyện và đồng hành" },
          {
            k: "rao",
            chu: cd.dongDinh
              ? `Trang này là gợi ý viết cho xu hướng ${cho.ten} (${cho.nhanVat}), một trong các xu hướng cùng điểm cao nhất của lượt làm này.`
              : `Trang này là gợi ý theo xu hướng đứng đầu bảng của lượt làm này: ${cho.ten} (${cho.nhanVat}).${cd.pha ? " Kết quả của con là pha hai xu hướng, nên hãy đọc cùng phần 1 và phần 2." : ""}`,
          },
          { k: "h3", chu: "Cách nói để lời tới được con" },
          { k: "doan", chu: lk.noiTheNao },
          { k: "cot", trai: { tieuDe: "Câu nên nói", muc: lk.cauNenNoi }, phai: { tieuDe: "Câu nên tránh", muc: lk.cauNenTranh } },
          { k: "h3", chu: "Khi con quá tải" },
          { k: "doan", chu: lk.khiCangThang },
          { k: "h3", chu: "Điều ba mẹ có thể chỉnh" },
          { k: "doan", chu: lk.boMeChinh },
          { k: "h3", chu: "Một kỹ năng con có thể tập thêm" },
          { k: "doan", chu: lk.kyNangThem },
          { k: "h3", chu: "Cùng học" },
          { k: "doan", chu: lk.cungHocTheNao },
          { k: "noiBat", tieuDe: "Một việc làm được tối nay", chu: lk.motViecToiNay },
          { k: "oViet", chu: "Nhà mình đã thử gì, con phản ứng ra sao?" },
        ]
      : null;

  const g = ghepDoiTheoDiem(kq);
  const ghiChep: Khoi[] = [
    { k: "h2", chu: "Trò chuyện và ghi lại" },
    ...(g
      ? [
          { k: "h3", chu: "Ba mẹ và con: chỗ khác nhịp" } as const,
          { k: "nho", chu: g.moTa } as const,
          ...(g.ratGiongNhau ? [{ k: "doan", chu: g.ratGiongNhau } as const] : []),
          ...g.choVenh.map((v): Khoi => ({ k: "doan", dam: `Ở xu hướng ${v.ten}:`, chu: `${v.choBoMe} ${v.thoaThuan}` })),
        ]
      : []),
    ...(cd.cauHoi.length ? [{ k: "h3", chu: "Ba câu để hỏi con, ghi lại câu con trả lời" } as const] : []),
    ...cd.cauHoi.map((c): Khoi => ({ k: "viet", nhan: c, so: 2 })),
    { k: "oViet", chu: "Vài tuần tới ba mẹ muốn để ý thêm điều gì ở con?" },
  ];

  return [
    { khoi: trang1, dau: "trang" },
    { khoi: trang2, gon: true },
    ...(dongHanh ? [{ khoi: dongHanh, gon: true, dau: "dong-hanh" as const }] : []),
    { khoi: ghiChep, dau: "ghi-chep" },
  ];
}

export function trangGioiThieuChung(r: HoSoRobotChung): TrangHoSo[] {
  const lk = r.loiKhuyen;
  return [
    {
      gon: true,
      dau: "chung",
      khoi: [
        { k: "bia", ma: [r.ma], tieuDe: r.nhanVat, phu: `Xu hướng ${r.ten}: ${r.motDong}` },
        { k: "rao", dam: "Đây là bản giới thiệu chung về một Robot, KHÔNG phải kết quả của con.", chu: "" },
        { k: "h3", chu: "Biểu hiện thường được mô tả ở lứa tiểu học" },
        { k: "doan", chu: r.bieuHien },
        { k: "h3", chu: "Thế mạnh khi ở đúng chỗ" },
        { k: "doan", chu: r.diemManh },
        { k: "h3", chu: "Chỗ cần để ý" },
        { k: "doan", chu: r.choCanDeY },
        { k: "h3", chu: "Cách nói để lời tới được" },
        { k: "doan", chu: lk.noiTheNao },
        { k: "cot", trai: { tieuDe: "Câu nên nói", muc: lk.cauNenNoi }, phai: { tieuDe: "Câu nên tránh", muc: lk.cauNenTranh } },
        { k: "h3", chu: "Cùng học" },
        { k: "doan", chu: lk.cungHocTheNao },
        { k: "noiBat", tieuDe: "Một việc thử tối nay", chu: lk.motViecToiNay },
        { k: "oViet", chu: "Điều nào giống con nhà mình, điều nào không?" },
      ],
    },
  ];
}

/** Mọi câu chữ có trong một khối — test dùng để chứng minh tệp ảnh vẽ đủ. */
export function chuCuaKhoi(x: Khoi): string[] {
  switch (x.k) {
    case "bia":
      return [x.tieuDe, x.phu];
    case "h2":
    case "h3":
    case "nho":
    case "oViet":
      return [x.chu];
    case "doan":
    case "rao":
      return [x.dam ?? "", x.chu].filter(Boolean);
    case "bieu":
      return [...x.hang.flatMap((h) => [`${h.ma} · ${h.ten}`, String(h.diem)]), x.chuThich];
    case "cot":
      return [x.trai.tieuDe, ...x.trai.muc, x.phai.tieuDe, ...x.phai.muc];
    case "nhom":
      return [x.tieuDe, ...x.doan];
    case "noiBat":
      return [x.tieuDe, x.chu];
    case "viet":
      return [x.nhan];
  }
}
