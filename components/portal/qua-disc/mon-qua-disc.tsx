/**
 * HF6 W1 — dựng 5 món quà DISC bên trong kho quà Cổng PH. Máy chủ (RSC); thuần props, KHÔNG đọc cookie, KHÔNG đọc quyền.
 *
 * QUYỀN: trang chi tiết của W5 đã kiểm quyền XEM trước khi dựng; quyền TẢI đến qua `duongTaiGoc` (`quyen.duongTaiGoc` của hợp đồng, `null` ⇒ chỉ xem).
 * Cắm vào kho qua `components/portal/kho-qua/bo/disc.tsx`. Món chưa biết / không thuộc DISC ⇒ `null`.
 *   ho-so-robot   bản giới thiệu CHUNG từng Robot + lối vào hồ sơ riêng trong «Khám phá DISC» của Cổng (đã có auth + sở hữu). KHÔNG bày điểm/tên của con ở kho quà.
 *   cam-nang · 14-thu-thach   nội dung tĩnh, dùng lại nguyên renderer của Public Site (không thiết kế lại) + nút «In hoặc lưu thành PDF» (CSS in chỉ ở Cổng:
 *                             `in-qua-disc.css`; Public Site không có nút In và không nạp CSS in).
 *   the-suu-tam · hinh-nen    xem + TẢI (route chung của W5 `/api/portal/qua-tang/tai/disc/<mon>/<tep>`).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { CamNang } from "@/components/public/goc-gia-dinh/qua/disc/cam-nang";
import { HoSoRobotView } from "@/components/public/goc-gia-dinh/qua/disc/ho-so-robot-view";
import { ThuThach14 } from "@/components/public/goc-gia-dinh/qua/disc/thu-thach";
import { KhungQuaDiscCong } from "./khung-qua-disc";
import { NutInQuaDisc } from "./nut-in-qua-disc";
import { HinhNenTaiDuoc, TheSuuTamTaiDuoc } from "./tai-disc";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";
import "@/app/(public)/pub-design/disc-qua.css";

export const MON_DISC_TRONG_CONG: readonly string[] = ["ho-so-robot", "cam-nang", "the-suu-tam", "hinh-nen", "14-thu-thach"];

/** Lối vào hồ sơ RIÊNG của gia đình: trang «Khám phá DISC» của Cổng (kết quả, báo cáo in được) — chỉ chủ tài khoản mở được. */
export const DUONG_DAN_HO_SO_TRONG_CONG = "/portal/disc";

function LoiNhanHoSoTrongCong() {
  return (
    <>
      <p>
        <strong>Hồ sơ Robot đầy đủ xem trong «Khám phá DISC» của tài khoản này.</strong> Ba mẹ làm bài ngay ở đó, hoặc nhận vào tài khoản kết quả đã làm ở trang
        DISC công khai; có kết quả rồi thì mở lại được báo cáo in. Phần dưới đây chỉ là bản giới thiệu chung về từng Robot, không phải hồ sơ riêng của con.
      </p>
      <p>
        <Link href={DUONG_DAN_HO_SO_TRONG_CONG} data-testid="disc-ho-so-cong-lk">
          Mở Khám phá DISC
        </Link>
      </p>
    </>
  );
}

export function MonQuaDiscCong({ monId, duongTaiGoc = null }: { monId: string; duongTaiGoc?: string | null }): ReactNode {
  const robot = hoSoRobotChung().map((r) => ({ ma: r.ma, nhanVat: r.nhanVat }));
  let noiDung: ReactNode;
  switch (monId) {
    case "ho-so-robot":
      noiDung = <HoSoRobotView chung={hoSoRobotChung()} loiNhan={<LoiNhanHoSoTrongCong />} />;
      break;
    case "cam-nang":
      noiDung = (
        <>
          <NutInQuaDisc monQua="cam-nang" />
          <CamNang />
        </>
      );
      break;
    case "14-thu-thach":
      noiDung = (
        <>
          <NutInQuaDisc monQua="14-thu-thach" />
          <ThuThach14 />
        </>
      );
      break;
    case "the-suu-tam":
      noiDung = <TheSuuTamTaiDuoc robot={robot} duongTaiGoc={duongTaiGoc} />;
      break;
    case "hinh-nen":
      noiDung = <HinhNenTaiDuoc robot={robot} duongTaiGoc={duongTaiGoc} />;
      break;
    default:
      return null;
  }
  return <KhungQuaDiscCong>{noiDung}</KhungQuaDiscCong>;
}
