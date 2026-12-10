import "server-only";
/**
 * HF6 W1 — đọc BYTE của đích tải DISC (đã giải qua `phanGiaiMucTai`, tức nằm trong danh sách đóng).
 * Đường dẫn dựng từ giá trị TRA NGƯỢC trong danh sách (mã nhóm → `ANH_ROBOT`, tên tệp → `STICKER`), không bao giờ từ chuỗi người dùng gửi.
 * Cả hai là tệp công khai của thương hiệu trong `public/` (xem trước ở Public Site vẫn dùng chúng) ⇒ route chỉ cổng HÀNH ĐỘNG tải, không giấu byte.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import type { MucTaiDisc } from "./disc-tai";

const GOC_PUBLIC = join(process.cwd(), "public");

export async function docTepTaiDisc(m: MucTaiDisc): Promise<{ byte: Buffer; kieu: "image/webp" } | null> {
  const tuongDoi = m.loai === "robot" ? DUONG_DAN_ROBOT(m.ma) : `/portal/sticker/${m.tep}`;
  try {
    return { byte: await readFile(join(GOC_PUBLIC, tuongDoi)), kieu: "image/webp" };
  } catch {
    return null;
  }
}
