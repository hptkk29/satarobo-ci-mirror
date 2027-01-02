import "@/components/public/nap-token-v3";
import type { ChuyenMucTinTucDto } from "@/lib/public-site/bindings/tin-tuc-chuyen-muc";
import { DungTrang } from "../dung-trang";
import { trangTinTucChuyenMuc, trangTinTucThe } from "./tin-tuc-chuyen-muc";

/**
 * Thân V3 của `/tin-tuc/category/[slug]` và `/tin-tuc/tag/[slug]` — `page.tsx` gọi khi `daChuyenV3("tin-tuc.category" | "tin-tuc.tag", danhSachRouteV3())`.
 * Bài, tổng trang, `?page=` và 404 đã do `page.tsx` V2 xử lý (không truy vấn lại ở đây); JSON-LD breadcrumb vẫn do `page.tsx` phát chung cho V2 và V3.
 * `dto` đã qua `dtoChuyenMucTinTuc` (zod).
 */
export async function TinTucChuyenMucV3({ loai, dto }: { loai: "chuyen-muc" | "the"; dto: ChuyenMucTinTucDto }) {
  return <DungTrang trang={loai === "the" ? trangTinTucThe : trangTinTucChuyenMuc} nap={{ "tin-tuc.chuyen-muc": async () => dto }} />;
}
