/**
 * PS-v3 — gốc `.pub3`: MỘT chỗ nạp phông tiêu đề và CSS viết tay của khối V3. Gắn `LOP_PUB3` lên phần tử gốc, bên trong `.page`.
 *
 * KHÔNG import `pub3-token.css` ở đây: trang nào dùng V3 thì tự gắn token (giai đoạn này chỉ trang kiểm `/test-ui/pub3`).
 * Chữ thân dùng Be Vietnam Pro đã nạp ở `app/layout.tsx` (`--font-sans`) — không nạp lần hai. `preload: false` như tiền lệ Góc gia đình V2.
 */
import { Barlow_Condensed } from "next/font/google";
import "./pub3-nen.css";
import "../ui/pub3-ui.css";
import "../sections/chung/pub3-khoi.css";

const barlow = Barlow_Condensed({
  variable: "--font-pub3-barlow",
  subsets: ["vietnamese", "latin"],
  weight: ["700", "800"],
  display: "swap",
  preload: false,
});

export const LOP_PUB3 = `pub3 ${barlow.variable}`;
