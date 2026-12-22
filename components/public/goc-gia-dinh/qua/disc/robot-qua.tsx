/** Vỏ máy chủ: tên Robot đọc từ cấu hình engine rồi đưa xuống component trình duyệt. */
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { HinhNenView } from "./hinh-nen";
import { TheSuuTamView } from "./the-suu-tam";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";
import "@/app/(public)/pub-design/disc-qua.css";

const ten = () => hoSoRobotChung().map((r) => ({ ma: r.ma, nhanVat: r.nhanVat }));

export function TheSuuTam() {
  return <TheSuuTamView robot={ten()} />;
}
export function HinhNen() {
  return <HinhNenView robot={ten()} />;
}
