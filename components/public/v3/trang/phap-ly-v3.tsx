import "@/components/public/nap-token-v3";
import { JsonLdPhapLy } from "@/components/public/phap-ly/json-ld-phap-ly";
import { docMucLucPhapLy, docVanBanPhapLy } from "@/lib/public-site/bindings/phap-ly";
import { DungTrang } from "../dung-trang";
import { trangChinhSach, trangVanBanPhapLy } from "./phap-ly";

/**
 * Thân V3 của một văn bản pháp lý — `page.tsx` của route gọi khi `daChuyenV3(<slug>, danhSachRouteV3())`. JSON-LD giữ y như V2.
 * `moTa` = phụ đề V2 của route (đúng chữ, được lưới `[DSC-05]` canh). Binding tự bắt lỗi nguồn; ở đây không rẽ nhánh theo cờ (ADR-PS-03 §4.3).
 */
export async function PhapLyV3({ slug, tieuDe, moTa, tenTrang }: { slug: string; tieuDe: string; moTa: string; tenTrang: string }) {
  return (
    <>
      <JsonLdPhapLy slug={slug} tenTrang={tenTrang} />
      <DungTrang trang={trangVanBanPhapLy(slug, tieuDe)} nap={{ "phap-ly.van-ban": () => docVanBanPhapLy(slug, moTa) }} />
    </>
  );
}

/** Thân V3 của trang mục lục `/chinh-sach`. */
export async function ChinhSachV3({ moTa }: { moTa: string }) {
  return (
    <>
      <JsonLdPhapLy slug="chinh-sach" tenTrang="Chính sách của website" />
      <DungTrang trang={trangChinhSach} nap={{ "phap-ly.muc-luc": () => docMucLucPhapLy(moTa) }} />
    </>
  );
}
