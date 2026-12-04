import "@/components/public/nap-token-v3";
import { docNhuongQuyen } from "@/lib/public-site/bindings/hop-tac";
import { DungTrang } from "../dung-trang";
import { trangNhuongQuyen } from "./nhuong-quyen";

/** Thân V3 của `/nhuong-quyen` — `page.tsx` gọi SAU kiểm cờ (`daChuyenV3("nhuong-quyen", …)`; cờ tắt ⇒ 404). Không JSON-LD (trang noindex, chưa công khai). Lỗi DB ⇒ ném (ISR giữ trang cũ). */
export async function NhuongQuyenV3() {
  return <DungTrang trang={trangNhuongQuyen} nap={{ "nhuong-quyen": () => docNhuongQuyen() }} />;
}
