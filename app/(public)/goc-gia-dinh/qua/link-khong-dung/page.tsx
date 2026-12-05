/** Link mở lại quà không dùng được: nói thật vì sao và chỉ lối đi tiếp. Không đọc token, không đọc dữ liệu cá nhân. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { HAN_LINK_MO_LAI_NGAY } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { TheTrangThai } from "@/components/public/goc-gia-dinh/v2/the-trang-thai";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Link mở lại quà | Sata Robo", robots: { index: false, follow: false }, referrer: "no-referrer" };

const CAU: Record<string, { tieuDe: string; than: string }> = {
  "het-han": { tieuDe: "Link này đã hết hạn", than: `Link mở lại quà dùng được trong ${HAN_LINK_MO_LAI_NGAY} ngày kể từ lúc được tạo.` },
  "thu-lai-sau": { tieuDe: "Anh chị thử lại sau ít phút", than: "Có quá nhiều lượt mở link từ cùng một mạng trong thời gian ngắn." },
  "tam-dong": { tieuDe: "Phần quà này đang tạm đóng", than: "Sata Robo đang tạm ngừng mục này. Link của anh chị chưa hết hạn." },
  "khong-dung": { tieuDe: "Link này không dùng được", than: "Có thể link bị cắt mất một phần khi sao chép, hoặc không phải link do Sata Robo tạo." },
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const lyDo = (await searchParams)["ly-do"];
  const c = CAU[typeof lyDo === "string" ? lyDo : ""] ?? CAU["khong-dung"]!;
  const loi = [
    { bat: isDiscEnabled(), href: "/disc", nhan: "Khám phá Robot tính cách" },
    { bat: isSucKhoeEnabled(), href: "/suc-khoe", nhan: "Sức khỏe cả nhà" },
    { bat: isTuSachEnabled(), href: "/tu-sach", nhan: "Tủ sách gia đình" },
  ].filter((x) => x.bat);
  return (
    <section className={`wrap ggd-qua ${LOP_GGD2}`}>
      <TheTrangThai
        kieu={lyDo === "het-han" ? "het-han" : lyDo === "thu-lai-sau" ? "loi-mang" : "tam-dong"}
        tieuDe={c.tieuDe}
        hanhDong={
          <>
            {loi.map((x) => (
              <Link key={x.href} className="g2-nut g2-nut--vien" href={x.href}>
                {x.nhan}
              </Link>
            ))}
            <Link className="g2-nut g2-nut--muc" href="/">
              Về trang chủ
            </Link>
          </>
        }
      >
        <p>{c.than}</p>
        <p>Nếu đang dùng chính máy đã nhận quà, anh chị mở lại từ mục bên dưới. Trên máy khác, anh chị nhận lại quà ở cuối mỗi mục (miễn phí).</p>
      </TheTrangThai>
    </section>
  );
}
