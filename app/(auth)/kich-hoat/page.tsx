import type { Metadata } from "next";
import { KichHoatV3, NhanDiscV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { KhoiGoogle } from "@/components/public/v3/ui/khoi-google";
import { dichSauDangNhap } from "@/lib/auth/dich-sau-dang-nhap";
import { layNutGoogle } from "@/lib/auth/khoi-google-trang";
import { danhSachRouteV3, isDiscEnabled, isPhTuDangKyEnabled } from "@/lib/flags";
import { sanitizeCallbackUrl } from "@/lib/auth/route-policy";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { KhungXacThuc } from "@/components/public/xac-thuc/khung-xac-thuc";
import { TranhKichHoat } from "@/components/public/xac-thuc/tranh-kichhoat";
import { TranhNhanKetQua } from "@/components/public/xac-thuc/tranh-nhanketqua";
import { BuocProvider, ThanhBuoc } from "@/components/public/xac-thuc/buoc-xac-thuc";
// Artifact "Disc-NhanKetQua" nạp `xac-thuc.css` + `disc.css` (ô `.dchip`/`.dbar`/`.dtag` gốc) rồi `disc-ket-qua.css` (chồng lên) — đúng thứ tự này.
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-ket-qua.css";
import { ActivateForm } from "./activate-form";
import { NhanDiscForm } from "./nhan-disc-form";

export const metadata: Metadata = {
  title: "Kích hoạt tài khoản",
  description: "Kích hoạt tài khoản phụ huynh Sata Robo bằng mã xác minh gửi qua Zalo hoặc email.",
  alternates: { canonical: "https://satarobo.vn/kich-hoat" },
  robots: { index: false, follow: true },
};

// Giao diện CHÉP từ artifact "Activate" (nhánh ?disc=1 từ "Disc-NhanKetQua"); khung hai cột + thẻ do `KhungXacThuc`, nền/sáng-tối do
// (auth)/layout.tsx. CSS: pub-design/xac-thuc.css (+ disc-ket-qua.css cho nhánh DISC, nạp SAU xac-thuc theo NEN-PUBLIC-V2).
export default async function ActivatePage({
  searchParams,
}: {
  searchParams: Promise<{ disc?: string; "dang-ky"?: string; callbackUrl?: string | string[] }>;
}) {
  // Nhánh "nhận bài DISC" (?disc=1): chỉ khi cờ DISC bật; mặc định giữ nguyên luồng kích hoạt cũ.
  // ⚠️ ĐỌC `searchParams` TRƯỚC, vô điều kiện: bản cũ viết `isDiscEnabled() && (await searchParams)…` nên khi cờ TẮT lúc BUILD, Next không thấy
  // trang dùng API động ⇒ dựng nó thành TĨNH; lúc chạy cờ BẬT ⇒ `await searchParams` ném DYNAMIC_SERVER_USAGE ⇒ /kich-hoat trả 500 trên PROD.
  const sp = await searchParams;
  const disc = sp.disc;
  const nhanDisc = isDiscEnabled() && disc === "1";
  // HF6 W4 — §1 nhánh «PH tự đăng ký» (?dang-ky=1, cờ isPhTuDangKyEnabled) dùng CÙNG biểu mẫu, action riêng (./dang-ky-actions.ts).
  // §3 đích sau khi xong (vd hộp quà) qua sanitizeCallbackUrl; "/" (vắng/không an toàn) ⇒ không truyền ⇒ biểu mẫu y như cũ.
  const choDangKy = isPhTuDangKyEnabled();
  const dangKy = choDangKy && sp["dang-ky"] === "1";
  const dichTho = typeof sp.callbackUrl === "string" ? sanitizeCallbackUrl(sp.callbackUrl) : "/";
  const dich = choDangKy && dichTho !== "/" ? dichTho : undefined; // THAP-5: cờ TẮT ⇒ bỏ qua callbackUrl, y hệt cũ
  const formProps = { callbackUrl: dich, ...(choDangKy ? { cheDo: dangKy ? ("dang-ky" as const) : ("kich-hoat" as const) } : {}) };
  const tenBuoc = dangKy ? "Các bước tạo tài khoản" : "Các bước kích hoạt tài khoản";
  const nhanBuoc = ["Thông tin", dangKy ? "Xác minh" : "Kích hoạt", "Hoàn tất"] as const; // ThanhBuoc nhận tuple 3 phần tử
  // PS-v3 (ADR-PS-03 ngoại lệ «trang đã động từ V2»): trang này ĐÃ động vì `await searchParams` ở trên, nên đọc cờ ở đây không đổi chế độ dựng.
  // Đúng MỘT lời gọi, dùng cho cả hai nhánh (DISC và kích hoạt thường); thứ tự đọc `searchParams` ở trên KHÔNG đổi.
  const v3 = daChuyenV3("kich-hoat", danhSachRouteV3());
  if (nhanDisc && v3) {
    return (
      <NhanDiscV3>
        <BuocProvider>
          <ThanhBuoc bienThe="v3" ten="Các bước nhận kết quả" nhan={["Nhập mã", "Xác minh", "Nhận bài"]} />
          <NhanDiscForm bienThe="v3" />
        </BuocProvider>
      </NhanDiscV3>
    );
  }
  if (nhanDisc) {
    return (
      <KhungXacThuc tranh={<TranhNhanKetQua />}>
        <BuocProvider>
          <ThanhBuoc ten="Các bước nhận kết quả" nhan={["Nhập mã", "Xác minh", "Nhận bài"]} />
          <NhanDiscForm />
        </BuocProvider>
      </KhungXacThuc>
    );
  }
  if (v3) {
    const google = dangKy ? await layNutGoogle() : null; // cờ TẮT ⇒ null
    return (
      <KichHoatV3 dangKy={dangKy}>
        <BuocProvider>
          <ThanhBuoc bienThe="v3" ten={tenBuoc} nhan={nhanBuoc} />
          <ActivateForm bienThe="v3" {...formProps} khoiGoogle={google && <KhoiGoogle nut={google} nhan="Đăng ký bằng Google" ngan="hoặc điền thông tin" dich={dichSauDangNhap(dich)} />} />
        </BuocProvider>
      </KichHoatV3>
    );
  }
  return (
    <KhungXacThuc tranh={<TranhKichHoat />}>
      <BuocProvider>
        <ThanhBuoc ten={tenBuoc} nhan={nhanBuoc} />
        <ActivateForm {...formProps} />
      </BuocProvider>
    </KhungXacThuc>
  );
}
