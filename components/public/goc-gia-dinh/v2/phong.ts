/**
 * Phông + token của Góc gia đình V2. MỘT chỗ nạp «Be Vietnam Pro» và «Barlow Condensed»; chỉ module V2 import tệp này, nên phông KHÔNG
 * đi vào `PubRoot` / header / phần còn lại của site (`pub-fonts.ts` giữ nguyên).
 *
 * `preload: false` là chủ đích: vài `page.tsx` import cả bản cũ lẫn bản V2, preload sẽ khiến trang cờ TẮT tải thêm phông.
 *
 * Cách dùng ở gốc mỗi khối V2:  `<section className={`${LOP_GGD2} …`}>` rồi dùng lớp `g2-*` (`pub-design/ggd2-token.css`).
 */
import { Barlow_Condensed, Be_Vietnam_Pro } from "next/font/google";
import "@/app/(public)/pub-design/ggd2-token.css";

const barlow = Barlow_Condensed({
  variable: "--font-g2-barlow",
  subsets: ["vietnamese", "latin"],
  weight: ["700", "800"],
  display: "swap",
  preload: false,
});

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-g2-bevietnam",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

/** Chuỗi lớp gắn lên gốc khối V2: bật token `--g2-*`, hai biến phông và các lớp `g2-*`. Chỉ có tác dụng bên trong `.page`. */
export const LOP_GGD2 = `ggd2 ${barlow.variable} ${beVietnam.variable}`;
