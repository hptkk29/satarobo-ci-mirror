import "@/components/public/nap-token-v3";
import { JsonLdLienHe } from "@/components/public/json-ld-lien-he";
import { docCauHinhBanDo, docLienHe } from "@/lib/public-site/bindings/lien-he";
import { DungTrang } from "../dung-trang";
import { trangLienHe } from "./lien-he";

/** Thân V3 của `/lien-he` — `page.tsx` gọi khi `daChuyenV3("lien-he", danhSachRouteV3())`. JSON-LD giữ y như V2. Binding đọc `lib/locations`; cấu hình bản đồ admin đọc DB ở ĐÂY (chỉ trang này), lỗi ⇒ mặc định, không ném. */
export async function LienHeV3() {
  return (
    <>
      <JsonLdLienHe />
      <DungTrang trang={trangLienHe} nap={{ "lien-he": async () => docLienHe(await docCauHinhBanDo()) }} />
    </>
  );
}
