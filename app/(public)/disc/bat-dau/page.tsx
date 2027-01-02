import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isDiscEnabled, isDiscGiaDinhV3Enabled, isDiscMoiEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { boDeChoKhach, layEngine, type DiscEngine } from "@/lib/disc/engine";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { TUOI_NGUOI_LON_GIA_DINH } from "@/lib/disc/ket-qua-cong-khai/cham";
import { boCauHoiTheoDoTuoi } from "@/components/public/disc/bo-cau-hoi";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { anhNhoCuaMon, monBatDau } from "@/components/public/goc-gia-dinh/mon-bat-dau";
import type { BoKhac } from "@/components/public/goc-gia-dinh/niem-vui-tiep-theo";
import { HanhTrinhNha } from "@/components/public/disc/nha/hanh-trinh-nha";
import { HanhTrinhDiscV2 } from "@/components/public/disc/v2/hanh-trinh-v2";
import "@/app/(public)/pub-design/disc-v2.css";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { HanhTrinhDisc } from "@/components/disc/hanh-trinh";
import { ManDangHoanThien } from "@/components/disc/man-dang-hoan-thien";
import { Ic } from "@/components/public/disc/bieu-tuong";
import "@/app/(public)/pub-design/disc.css";

// Cờ đọc từ env lúc CHẠY: trang phải động. Đây là màn làm bài (chứa dữ liệu trẻ) nên không cho lập chỉ mục.
export const dynamic = "force-dynamic";

// F-15: tiêu đề tab TRUNG TÍNH và cố định (không bao giờ chứa tên/SĐT/mã), không lập chỉ mục, không rò referrer.
// URL của màn này cũng không mang định danh nào (không query, không mã) — GA4/Meta Pixel gắn ở layout gốc có
// thể ghi nhận lượt xem trang, nên điều duy nhất ở đây được phép lọt ra là đường dẫn tĩnh `/disc/bat-dau`.
// Ngoại lệ duy nhất (V3): neo `#con` / `#ba-me` cho biết bấm nút nào ở trang giới thiệu, giống nhau với mọi khách; màn làm bài xoá ngay khi mở.
// `same-origin`, KHÔNG `no-referrer`: bên thứ ba vẫn không nhận referrer, còn nút «Tiếp tục với Google» ở màn kết quả là biểu mẫu POST.
// Với `no-referrer` trình duyệt gửi `Origin: null` và `kiemTraNguonGoc` từ chối đăng nhập (đo trên TEST 28/12/2026).
export const metadata: Metadata = {
  title: "Làm bài khám phá DISC",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

export default function DiscBatDauPage() {
  if (!isDiscEnabled()) notFound();
  ensureDiscEngine();

  // DISC «Hiểu nhau trong nhà» theo cờ riêng, đứng trước; tắt ⇒ đúng luồng đang chạy trên PROD ở dưới.
  if (isDiscGiaDinhV3Enabled()) return layEngine() ? <TrangNha /> : <ManDangHoanThien />;

  // W15: luồng DISC MỚI theo cờ riêng `DISC_MOI_ENABLED` (không theo cờ V2). Tắt ⇒ hành trình V1 như `origin/main`.
  if (isDiscMoiEnabled()) {
    const engine = layEngine();
    return engine ? <TrangV2 engine={engine} /> : <ManDangHoanThien />;
  }

  // Động cơ chạy ở SERVER: chính SERVER này quyết định hiển thị "đang hoàn thiện" (không dựng bài giả).
  // Máy khách không có động cơ; nếu động cơ biến mất giữa chừng, POST /api/disc/bo-de trả 503
  // ENGINE_CHUA_SAN_SANG và `HanhTrinhDisc` cũng rơi về cùng màn này.
  // Giao diện CHÉP từ artifact "Disc-LamBai": đầu trang (đường dẫn + tiêu đề + 3 chip) rồi khung làm bài hai cột.
  return (
    <>
      <header className="subhero gridbg">
        <div className="glow" aria-hidden="true" style={{ width: "560px", height: "560px", right: "-140px", top: "-260px" }}></div>
        <div className="wrap dj-top" style={{ position: "relative", zIndex: "2" }}>
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link href="/disc">Khám phá DISC</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Làm bài</span>
          </nav>
          <h1>
            Làm bài <span className="grad">khám phá DISC</span>
          </h1>
          <div className="chips" style={{ marginTop: "14px" }}>
            <span className="chip">
              <Ic ten="dongHo" size={15} /> Khoảng <b>15–20 phút</b>
            </span>
            <span className="chip">
              <Ic ten="nguoi" size={15} /> Ba/mẹ làm trước, <b>con</b> làm sau
            </span>
            <span className="chip">
              <Ic ten="khoa" size={15} /> Không cần đăng nhập
            </span>
          </div>
        </div>
      </header>
      <section className="sec" style={{ paddingTop: "clamp(28px,3.6vw,48px)" }}>
        <div className="wrap">{layEngine() === null ? <ManDangHoanThien /> : <HanhTrinhDisc />}</div>
      </section>
    </>
  );
}

async function TrangNha() {
  return <HanhTrinhNha coQua={(await boQuaDeMoiVaCapMoi("disc")) !== null} />;
}

// Đặt SAU trang chính: lưới [DISC-QA-GATE-02] đòi không có việc nào đứng trước cổng cờ trong tệp.
/** V2: bộ đề của ba/mẹ không phụ thuộc dữ liệu nào của gia đình ⇒ dựng sẵn ở máy chủ, khỏi hỏi năm sinh phụ huynh trước câu 1. */
/** Quà (lời mời nhận quà, «Khám phá bộ quà tặng», bộ quà khác) là nghiệp vụ Góc gia đình V2 ⇒ V2 tắt thì không nạp, không vẽ (W15). */
async function TrangV2({ engine, now = new Date() }: { engine: DiscEngine; now?: Date }) {
  const coQua = isGocGiaDinhV2Enabled();
  const namNay = namHienTaiVN(now);
  const boDePH = boDeChoKhach(engine, { vai: "PH", namSinh: namNay - TUOI_NGUOI_LON_GIA_DINH, namNay });
  if (!boDePH) return <ManDangHoanThien />;
  // Dòng cuối là bộ của ba/mẹ; các dòng trước là bộ của con theo lớp.
  const soCauCon = boCauHoiTheoDoTuoi(engine, namNay).slice(0, -1).map((d) => d.soCau);
  const khoangCon = soCauCon.length === 0 ? null : Math.min(...soCauCon) === Math.max(...soCauCon) ? String(soCauCon[0]) : `${Math.min(...soCauCon)}–${Math.max(...soCauCon)}`;
  return (
    <>
      {/* Hotfix P0 02/12 (Owner): gỡ banner «đã nhận quà ở trang này / Mở quà đã nhận» (quyền đã cấp giữ nguyên, mở ở /goc-gia-dinh). */}
      <HanhTrinhDiscV2 boDePH={boDePH} namNay={namNay} soCauCon={khoangCon} coQua={coQua} boQua={coQua ? await boQuaDeMoiVaCapMoi("disc") : null} dsKhac={coQua ? await boKhacDangBat() : []} />
    </>
  );
}

/** Khu «Niềm vui chưa dừng lại ở đây!»: chỉ bộ quà THẬT của tính năng KHÁC đang bật và còn mời được (cấu hình quản trị đã áp). Không hứa quà chưa có. */
async function boKhacDangBat(): Promise<BoKhac[]> {
  const kq: BoKhac[] = [];
  const bat = { "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled } as const;
  for (const n of ["suc-khoe", "tu-sach"] as const) {
    if (!bat[n]()) continue;
    const b = await boQuaDeMoiVaCapMoi(n);
    const dau = b ? monBatDau(b) : undefined;
    if (!b || !dau) continue;
    kq.push({ nguon: n, ten: b.ten, soMon: b.mon.length, anh: anhNhoCuaMon(n, dau.id) });
  }
  return kq;
}
