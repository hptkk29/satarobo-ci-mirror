import { chanKiem } from "./chan-kiem";
import { PubRoot } from "@/components/public/pub-root";
import { PubThemeToggle } from "@/components/public/pub-theme-toggle";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { LienKetMuiTen } from "@/components/public/v3/ui/lien-ket-mui-ten";
import { Chip, Nhan } from "@/components/public/v3/ui/nhan";
import { Nut } from "@/components/public/v3/ui/nut";
import { ONhap } from "@/components/public/v3/ui/o-nhap";
// Token `--pub-*` chỉ gắn Ở TRANG KIỂM này; chưa trang public nào dùng V3.
import "@/app/(public)/pub-design/pub3-token.css";
import { trangMau } from "./mau";

// /test-ui/pub3 — trang KIỂM nền PS-v3 (noindex, như /test-ui/pub-3d): mọi khối chung + primitive, Sáng và Tối.
// Gốc là `PubRoot` để V3 đứng trong đúng `.page` thật (CSS V2 và fx.js cùng chạy). Đổi chủ đề bằng nút ở đầu trang.
// Trang KIỂM không được lộ trên satarobo.vn (ADR §7.1): production ⇒ 404. `PUB3_KIEM=1` chỉ để chạy `next start` kiểm tay ở máy dev.
// Đọc env lúc yêu cầu (force-dynamic) để không bị chốt cứng lúc build.
export const dynamic = "force-dynamic";
export const metadata = { title: "Kiểm PS-v3 — Sata Robo", robots: { index: false, follow: false } };

export default async function Trang() {
  await chanKiem();
  return (
    <PubRoot>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: 8 }}>
        <PubThemeToggle />
      </div>
      <DungTrang trang={trangMau} />
      <div className={LOP_PUB3} data-pub3-khoi="primitive">
        <div className="pub-khoi pub-khoi--vien">
          <div className="pub-khoi-trong" style={{ display: "flex", flexDirection: "column", gap: 24, alignItems: "flex-start" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <Nut muiTen>Nút chính</Nut>
              <Nut kieu="phu" muiTen>
                Nút phụ
              </Nut>
              <Nut disabled>Nút chính tắt</Nut>
              <Nut kieu="phu" disabled>
                Nút phụ tắt
              </Nut>
              <LienKetMuiTen href="/test-ui/pub3" nhan="Liên kết mũi tên" />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <Chip href="/test-ui/pub3" chu="Chip đang chọn" dangChon />
              <Chip href="/test-ui/pub3" chu="Chip thường" />
              <Nhan chu="Nhãn mẫu" />
            </div>
            <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", width: "100%" }}>
              <ONhap id="pub3-o-trong" nhan="Ô trống" required placeholder="Chữ gợi nhập" goiY="Câu gợi ý dưới ô." />
              <ONhap id="pub3-o-da-nhap" nhan="Ô đã nhập" defaultValue="Giá trị mẫu" goiY="Câu gợi ý dưới ô." />
              <ONhap id="pub3-o-loi" nhan="Ô lỗi" required defaultValue="12" loi="Câu hướng dẫn sửa lỗi cụ thể." />
              <ONhap id="pub3-o-tat" nhan="Ô tắt" placeholder="Chữ gợi nhập" disabled />
            </div>
          </div>
        </div>
      </div>
    </PubRoot>
  );
}
