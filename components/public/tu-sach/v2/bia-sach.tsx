"use client";
/**
 * «SR/Library V2 Book» (Figma 207:190083): kệ → bìa → tên · thông tin. Cả thẻ là MỘT liên kết, không đặt nút phụ trên thẻ.
 * SGK không có ảnh bìa được quyền dùng ⇒ bìa chữ sinh từ DỮ LIỆU (lớp · tên · tập). Ebook dùng ẢNH BÌA THẬT trong repo.
 * Dữ liệu không có «bộ sách» ⇒ dải trên bìa ghi lớp, không ghi tên bộ như bìa mẫu trong Figma.
 */
import type { CSSProperties } from "react";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { SGK, type Sgk } from "@/lib/tu-sach/sgk";
import { LienMan } from "./lien-man";

/** Cố ý KHÔNG gửi tên sách / lớp lên đo lường. */
export const ghiMoNgoai = () => ghiSuKien("external_book_open", { tinhNang: "tu-sach" });

/** Sáu màu bìa của Figma, gán theo môn. */
export function mauBia(mon: string): string {
  if (mon === "Toán" || mon === "Tin học") return "#173a6b";
  if (mon === "Tiếng Việt" || mon === "Ngữ văn") return "#9d1f4f";
  if (/^(Khoa học|Tự nhiên và Xã hội|Sinh học|Công nghệ)/.test(mon)) return "#2f5d34";
  if (/^(Lịch sử|Địa lí|Vật lí|Hoá học)/.test(mon)) return "#8a3a2b";
  if (/^(Đạo đức|Giáo dục)/.test(mon)) return "#1f1530";
  return "#4e237d";
}

export const tenSgk = (b: Sgk) => [b.ten, b.tap, b.phu].filter(Boolean).join(" · ");

/** Môn hay được tìm trước, để kệ «theo lớp» không mở đầu bằng thứ tự bảng chữ cái. */
const MON_LEN_KE = ["Toán", "Tiếng Việt", "Ngữ văn", "Khoa học", "Khoa học tự nhiên", "Tự nhiên và Xã hội", "Lịch sử và Địa lí", "Lịch sử", "Tiếng Anh"] as const;

/** Mỗi môn một cuốn (tập đầu), đủ `so` cuốn thì dừng. Thuần. */
export function sachLenKe(lop: number, so: number, ds: readonly Sgk[] = SGK): Sgk[] {
  const cua = ds.filter((b) => b.lop === lop && !b.tuChon);
  const ra: Sgk[] = [];
  for (const mon of MON_LEN_KE) {
    const b = cua.find((x) => x.mon === mon);
    if (b) ra.push(b);
    if (ra.length === so) return ra;
  }
  for (const b of cua) {
    if (ra.length === so) break;
    if (!ra.some((x) => x.mon === b.mon)) ra.push(b);
  }
  return ra;
}

/** Hình bìa chữ — trang trí, tên sách luôn có ở chữ bên dưới. */
export function BiaChu({ sach }: { sach: Sgk }) {
  return (
    <span className="tsv-bc" style={{ "--c": mauBia(sach.mon) } as CSSProperties} aria-hidden="true">
      <span className="tsv-bc-dai">Lớp {sach.lop}</span>
      <span className="tsv-bc-ten">{sach.ten}</span>
      <span className="tsv-bc-chan">{sach.tap || sach.phu || "Sách giáo khoa"}</span>
    </span>
  );
}

/** Thẻ SGK: cả thẻ là liên kết sang «Chi tiết sách» (nút đọc nằm ở đó). */
export function TheSgk({ sach }: { sach: Sgk }) {
  return (
    <LienMan man={{ khu: "sgk", id: sach.id }} className="tsv-the">
      <span className="tsv-ke">
        <BiaChu sach={sach} />
      </span>
      <span className="tsv-the-ten">{tenSgk(sach)}</span>
      <span className="tsv-the-phu">Lớp {sach.lop} · Nguồn: NXBGD</span>
    </LienMan>
  );
}

/** Thẻ ebook Sata Robo: ảnh bìa thật; cả thẻ là liên kết sang «Chi tiết sách». */
export function TheEbook({ so, ten, cover, phu }: { so: number; ten: string; cover: string; phu: string }) {
  return (
    <LienMan man={{ khu: "ebook", so }} className="tsv-the">
      <span className="tsv-ke">
        <img className="tsv-bia-that" src={cover} alt="" loading="lazy" width={240} height={320} />
      </span>
      <span className="tsv-the-ten">{ten}</span>
      <span className="tsv-the-phu">{phu}</span>
    </LienMan>
  );
}
