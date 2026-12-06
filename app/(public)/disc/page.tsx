import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isDiscMoiEnabled, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { ketQuaMinhHoa, nhomHienThi, phutMotLuot, phutTheoPhan } from "@/lib/disc/ket-qua-cong-khai/cham";
import { LandingDiscV2 } from "@/components/public/disc/v2/landing";
import { KhoiQuaLandingDiscMayChu } from "@/components/public/disc/v2/landing-qua-may-chu";
import { DISC_ENGINE_READY } from "@/lib/disc/trang-thai";
import { layEngine } from "@/lib/disc/engine";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { boCauHoiTheoDoTuoi } from "@/components/public/disc/bo-cau-hoi";
import { GioiThieuDisc } from "@/components/public/disc/gioi-thieu";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

// Cờ đọc từ env lúc CHẠY, không bake vào bản dựng: trang phải động.
export const dynamic = "force-dynamic";

const BASE_URL = "https://satarobo.vn";

export const metadata: Metadata = {
  title: "Khám phá DISC — Hiểu xu hướng hành vi của cả gia đình | Sata Robo",
  description:
    "Bài khám phá DISC giúp ba mẹ và con hiểu cách mỗi người thường phản ứng, giao tiếp và học hỏi. Không phải chẩn đoán tâm lý hay đánh giá năng lực.",
  alternates: { canonical: `${BASE_URL}/disc` },
  openGraph: voiAnhChiaSe({
    title: "Khám phá DISC — Sata Robo",
    description: "Hiểu xu hướng hành vi của ba mẹ và con để đồng hành tốt hơn.",
    url: `${BASE_URL}/disc`,
    siteName: "Sata Robo",
    type: "website",
  }),
};

// Giao diện theo artifact "Disc" (components/public/disc/). Trang chỉ chọn dữ liệu: số câu / thang trả lời lấy từ ĐỘNG CƠ
// (không có động cơ ⇒ không vẽ bảng "Bộ câu hỏi" và ô "Thử một câu", không dựng số liệu giả).
// `now` tiêm được để test; mặc định giờ thật (luật [DISC-QA-CLOCK-02]: giờ thật chỉ là MẶC ĐỊNH của `now`).
function duLieuTrang(now: Date = new Date()) {
  const engine = layEngine();
  const namNay = namHienTaiVN(now);
  const boCauHoi = engine ? boCauHoiTheoDoTuoi(engine, namNay) : null;
  const boPh = engine?.chonBoDe({ vai: "PH", namSinh: namNay - 38, namNay }) ?? null;
  const thangThu = boPh?.thang && boPh.thang.length > 0 ? boPh.thang.map((m) => m.nhan) : null;
  return { boCauHoi, thangThu };
}

/** Số liệu của landing V2, ĐỌC TỪ ĐỘNG CƠ: tổng câu một lượt = bộ ba/mẹ + bộ của con (khác nhau theo lớp). */
function soLieuV2(now: Date = new Date()) {
  const engine = layEngine();
  const namNay = namHienTaiVN(now);
  const dong = engine ? boCauHoiTheoDoTuoi(engine, namNay) : [];
  const boPh = engine?.chonBoDe({ vai: "PH", namSinh: namNay - 38, namNay }) ?? null;
  const con = dong.slice(0, -1);
  if (!boPh || con.length === 0) return { soCau: null, phut: null, haiPhan: null };
  const khoang = (ds: number[]) => (Math.min(...ds) === Math.max(...ds) ? String(ds[0]) : `${Math.min(...ds)}–${Math.max(...ds)}`);
  const maBoCon = ["MN", "5", "7", "10"].map((bac) => engine!.chonBoDe({ vai: "HS", bacHoc: bac, namSinh: namNay - (bac === "MN" ? 5 : Number(bac) + 6), namNay })?.ma ?? "");
  const phan = phutTheoPhan(maBoCon);
  return {
    soCau: khoang(con.map((d) => d.soCau + boPh.cauHoi.length)),
    phut: phutMotLuot(maBoCon),
    haiPhan: {
      baMe: { soCau: String(boPh.cauHoi.length), phut: phan?.baMe ?? null },
      con: { soCau: khoang(con.map((d) => d.soCau)), phut: phan?.con ?? null },
    },
  };
}

export default function DiscLandingPage() {
  if (!isDiscEnabled()) notFound();
  ensureDiscEngine();

  const { boCauHoi, thangThu } = duLieuTrang();
  // W15: thân landing theo cờ DISC MỚI (không theo cờ V2). Khối bộ quà là nghiệp vụ Góc gia đình V2 ⇒ chỉ khi cả V2 bật.
  const moi = isDiscMoiEnabled();
  const coQua = moi && isGocGiaDinhV2Enabled();

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Trang chủ", url: BASE_URL }, { name: "Khám phá DISC", url: `${BASE_URL}/disc` }])) }} />
      {/* Hotfix P0 02/12 (Owner): gỡ banner «đã nhận quà ở trang này / Mở quà đã nhận». Quà đã nhận vẫn mở ở /goc-gia-dinh và tài khoản. */}
      {moi ? (
        <LandingDiscV2 moBai={DISC_ENGINE_READY} nhom={(["D", "I", "S", "C"] as const).map(nhomHienThi)} mau={DISC_ENGINE_READY ? ketQuaMinhHoa() : null} khoiQua={DISC_ENGINE_READY && coQua ? <KhoiQuaLandingDiscMayChu /> : null} {...soLieuV2()} />
      ) : (
        <GioiThieuDisc moBai={DISC_ENGINE_READY} boCauHoi={boCauHoi} thangThu={thangThu} />
      )}
    </>
  );
}
