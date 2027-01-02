/**
 * NGUYÊN LIỆU của món trong báo cáo (Owner 29/12/2026, FIX-04 §5.3). Món chỉ được dựng từ nguyên liệu có ở đây ⇒ thành phần dị ứng và nhóm chất được SUY ra,
 * không gõ tay từng món. Gia vị cũng là nguyên liệu: nước mắm làm từ cá, nước tương làm từ đậu nành và lúa mì.
 * ⚠️ CHỜ NGƯỜI CÓ CHUYÊN MÔN DUYỆT trước khi lên PROD (`docs/goc-gia-dinh/duyet-noi-dung-suc-khoe.md`).
 */
/** Nhóm thực phẩm, để ghép bữa cân bằng. Không phải số lượng, không phải khẩu phần. */
export type NhomChat = "bot" | "dam" | "rau" | "qua" | "sua";

export type NguyenLieu = {
  ten: string;
  nhom?: NhomChat;
  /** Mã dị ứng / không ăn (khớp lựa chọn của câu `diUng`, `khongAn`) mà nguyên liệu này mang; `nuoc-mam` = cá với người dị ứng cá. */
  co: readonly string[];
  /** Đồ làm sẵn, mỗi nơi một công thức ⇒ không biết chắc có gì: nhà có BẤT KỲ dị ứng nào thì không đề xuất. */
  khongRo?: boolean;
};

export const NGUYEN_LIEU = {
  gao: { ten: "gạo", nhom: "bot", co: [] },
  "gao-nep": { ten: "gạo nếp", nhom: "bot", co: ["gao"] },
  bun: { ten: "bún gạo", nhom: "bot", co: ["gao"] },
  "banh-pho": { ten: "bánh phở", nhom: "bot", co: ["gao"] },
  mien: { ten: "miến dong", nhom: "bot", co: [] },
  "banh-mi": { ten: "bánh mì", nhom: "bot", co: ["lua-mi", "sua", "trung", "dau-nanh"], khongRo: true },
  "khoai-lang": { ten: "khoai lang", nhom: "bot", co: [] },
  bap: { ten: "bắp", nhom: "bot", co: [] },

  trung: { ten: "trứng", nhom: "dam", co: ["trung"] },
  bo: { ten: "thịt bò", nhom: "dam", co: ["bo"] },
  ga: { ten: "thịt gà", nhom: "dam", co: ["ga"] },
  heo: { ten: "thịt heo", nhom: "dam", co: ["heo"] },
  ca: { ten: "cá", nhom: "dam", co: ["ca"] },
  tom: { ten: "tôm", nhom: "dam", co: ["tom-cua"] },
  "dau-phu": { ten: "đậu phụ", nhom: "dam", co: ["dau-phu", "dau-nanh"] },
  "dau-xanh": { ten: "đậu xanh", nhom: "dam", co: [] },
  "dau-do": { ten: "đậu đỏ", nhom: "dam", co: [] },

  "dua-leo": { ten: "dưa leo", nhom: "rau", co: [] },
  "ca-chua": { ten: "cà chua", nhom: "rau", co: [] },
  "ca-rot": { ten: "cà rốt", nhom: "rau", co: [] },
  "bi-do": { ten: "bí đỏ", nhom: "rau", co: [] },
  "bi-xanh": { ten: "bí xanh", nhom: "rau", co: [] },
  "su-su": { ten: "su su", nhom: "rau", co: [] },
  "dau-que": { ten: "đậu que", nhom: "rau", co: [] },
  "bong-cai": { ten: "bông cải", nhom: "rau", co: [] },
  "gia-do": { ten: "giá đỗ", nhom: "rau", co: [] },
  "hanh-tay": { ten: "hành tây", nhom: "rau", co: [] },
  nam: { ten: "nấm", nhom: "rau", co: [] },
  cai: { ten: "rau cải", nhom: "rau", co: ["rau-la"] },
  "rau-muong": { ten: "rau muống", nhom: "rau", co: ["rau-la"] },
  "mong-toi": { ten: "mồng tơi", nhom: "rau", co: ["rau-la"] },
  "rau-thom": { ten: "rau thơm", nhom: "rau", co: ["rau-la"] },

  chuoi: { ten: "chuối", nhom: "qua", co: [] },
  "du-du": { ten: "đu đủ", nhom: "qua", co: [] },
  "qua-mua": { ten: "trái cây đang vào mùa", nhom: "qua", co: [] },

  "sua-chua": { ten: "sữa chua", nhom: "sua", co: ["sua"] },

  "nuoc-mam": { ten: "nước mắm", co: ["nuoc-mam"] },
  "nuoc-tuong": { ten: "nước tương", co: ["dau-nanh", "lua-mi"] },
  // Dầu ăn trộn ở Việt Nam hay có dầu đậu nành, có loại dùng dầu đậu phộng: bếp nào cũng khác ⇒ coi như có cả hai với người dị ứng.
  "dau-an": { ten: "dầu ăn", co: ["dau-nanh", "dau-phong"] },
  muoi: { ten: "muối", co: [] },
  "dau-phong": { ten: "đậu phộng", co: ["dau-phong"] },
  "gia-vi-tuoi": { ten: "gừng, tỏi, hành", co: ["gung", "toi", "hanh"] },
} as const satisfies Record<string, NguyenLieu>;
export type MaNguyenLieu = keyof typeof NGUYEN_LIEU;

const CHI_TIET: Readonly<Record<MaNguyenLieu, NguyenLieu>> = NGUYEN_LIEU;
export const nguyenLieu = (ma: MaNguyenLieu): NguyenLieu => CHI_TIET[ma];

/** Mọi mã dị ứng / không ăn của một món: mã của CHÍNH nguyên liệu (để loại được từng thứ) và những gì nó mang. */
export const thanhPhanCua = (nl: readonly MaNguyenLieu[]): string[] => [...new Set(nl.flatMap((m) => [m, ...CHI_TIET[m].co]))];
export const nhomCua = (nl: readonly MaNguyenLieu[]): NhomChat[] => [...new Set(nl.flatMap((m) => CHI_TIET[m].nhom ?? []))];
export const coKhongRo = (nl: readonly MaNguyenLieu[]): boolean => nl.some((m) => CHI_TIET[m].khongRo === true);
export const chuNguyenLieu = (nl: readonly MaNguyenLieu[]): string => nl.map((m) => CHI_TIET[m].ten).join(", ");
