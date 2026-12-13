import "@/components/public/nap-token-v3";
import { JsonLdTuyenDung } from "@/components/jobs/json-ld-tuyen-dung";
import { dtoChiTietViecLam, docDanhSachViecLam } from "@/lib/public-site/bindings/tuyen-dung";
import { DungTrang } from "../dung-trang";
import { trangChiTietTuyenDung, trangTuyenDung } from "./tuyen-dung";

/** Thân V3 của `/tuyen-dung` — `page.tsx` gọi khi `daChuyenV3("tuyen-dung", danhSachRouteV3())`. JSON-LD giữ y như V2. Binding tự bắt lỗi DB. */
export async function TuyenDungV3() {
  return (
    <>
      <JsonLdTuyenDung />
      <DungTrang trang={trangTuyenDung} nap={{ "tuyen-dung.danh-sach": () => docDanhSachViecLam() }} />
    </>
  );
}

type Job = Parameters<typeof dtoChiTietViecLam>[0];
type Khac = Parameters<typeof dtoChiTietViecLam>[1];

/** Thân V3 của `/tuyen-dung/[slug]`: tin đã được `page.tsx` lấy + kiểm OPEN (404 trước khi tới đây) ⇒ không truy vấn lại. */
export async function ChiTietTuyenDungV3({ slug, job, khac }: { slug: string; job: Job; khac: Khac }) {
  return (
    <>
      <JsonLdTuyenDung viTri={{ tieuDe: job.title, slug }} />
      <DungTrang trang={trangChiTietTuyenDung} nap={{ "tuyen-dung.chi-tiet": async () => dtoChiTietViecLam(job, khac) }} />
    </>
  );
}
