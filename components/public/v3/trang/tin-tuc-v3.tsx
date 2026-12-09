import "@/components/public/nap-token-v3";
import { JsonLdTinTucBai, JsonLdTinTucDanhSach } from "@/components/blog/json-ld-tin-tuc";
import { docLienHe } from "@/lib/public-site/bindings/lien-he";
import { docDanhSachTinTuc, dtoChiTietTinTuc } from "@/lib/public-site/bindings/tin-tuc";
import { DungTrang } from "../dung-trang";
import { trangChiTietTinTuc, trangTinTuc } from "./tin-tuc";

/** Thân V3 của `/tin-tuc` — `page.tsx` gọi khi `daChuyenV3("tin-tuc", danhSachRouteV3())`. JSON-LD giữ y như V2. Binding tự bắt lỗi DB. */
export async function TinTucV3() {
  return (
    <>
      <JsonLdTinTucDanhSach />
      <DungTrang trang={trangTinTuc} nap={{ "tin-tuc.danh-sach": () => docDanhSachTinTuc(), "lien-he": () => docLienHe() }} />
    </>
  );
}

type Bai = Parameters<typeof dtoChiTietTinTuc>[0] & { updatedAt: Date };
type Them = Parameters<typeof dtoChiTietTinTuc>[1];

/** Thân V3 của `/tin-tuc/[slug]`: bài đã được `page.tsx` lấy + kiểm đã đăng (404 trước khi tới đây) ⇒ không truy vấn lại. */
export async function ChiTietTinTucV3({ post, them }: { post: Bai; them: Them }) {
  return (
    <>
      <JsonLdTinTucBai post={post} />
      <DungTrang trang={trangChiTietTinTuc} nap={{ "tin-tuc.chi-tiet": async () => dtoChiTietTinTuc(post, them) }} />
    </>
  );
}
