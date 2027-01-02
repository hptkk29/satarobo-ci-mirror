import "@/components/public/nap-token-v3";
import { docNhaDauTu } from "@/lib/public-site/bindings/hop-tac";
import { DungTrang } from "../dung-trang";
import { trangNhaDauTu } from "./nha-dau-tu";

/** Thân V3 của `/nha-dau-tu` — `page.tsx` gọi SAU kiểm cờ (`daChuyenV3("nha-dau-tu", …)`; cờ tắt ⇒ 404). Không JSON-LD (noindex). Lỗi DB ⇒ ném (ISR giữ trang cũ). */
export async function NhaDauTuV3() {
  return <DungTrang trang={trangNhaDauTu} nap={{ "nha-dau-tu": () => docNhaDauTu() }} />;
}
