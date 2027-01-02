import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { napKhoaOnlineHocThu, trangKhoaOnlineHocThu } from "@/components/public/v3/trang/catalogue";
import { danhSachRouteV3 } from "@/lib/flags";
import { docChiTietKhoaOnline } from "@/lib/public-site/bindings/khoa-online";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Học thử bài 1 của khoá Online. Nguồn công khai chỉ trả bài ĐÁNH DẤU học thử (bài ĐỌC có thân bài; bài VIDEO phát qua route công khai khi cờ ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED bật, không thì «chưa phát được»). Không có bài học thử ⇒ 404.
export const revalidate = 300;

export const metadata: Metadata = { title: "Học thử | Khoá online Sata Robo", robots: { index: false, follow: true } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  if (!daChuyenV3("khoa-online", danhSachRouteV3())) notFound();
  const slug = (await params).slug.toLowerCase();
  const kq = await docChiTietKhoaOnline(slug);
  if (kq.trangThai === "loi") throw new Error("Không đọc được nguồn catalogue công khai");
  if (kq.trangThai === "khong-co" || (kq.trangThai === "ok" && !kq.du.baiHocThuDau)) notFound();
  return <DungTrang trang={trangKhoaOnlineHocThu(kq.trangThai === "ok" ? kq.du.ten : "Khoá online")} nap={napKhoaOnlineHocThu(slug)} />;
}
