"use client";
/**
 * Menu «Góc gia đình» bản V2: bảng lớn trên thanh trên (Figma 227:245255) và nhóm trong menu điện thoại (227:254741).
 * Chỉ được NẠP LƯỜI khi trang đang đứng phát tín hiệu V2 (`tin-hieu-v2`): thanh trên và menu điện thoại KHÔNG đọc cờ, và trang không phát
 * tín hiệu thì không tải một byte nào của tệp này (kể cả phông, CSS). Mục nào hiện vẫn do `mucGocGiaDinh` quyết.
 */
import Link from "next/link";
import { ArrowRight, ChevronRight, Heart } from "lucide-react";
import type { MaMucGoc, MucGoc } from "@/lib/public/goc-gia-dinh";
import { LoiVaoQuaTrongMenu } from "../loi-vao-qua-trong-menu";
import { LOP_GGD2 } from "./phong";
import { BonRobot, KeSach } from "./hinh-loi-vao";
import "@/app/(public)/pub-design/ggd2-loi-vao.css";
import "@/app/(public)/pub-design/ggd2-menu.css";

const MO_TA: Record<MaMucGoc, { dai: string; ngan: string }> = {
  disc: { dai: "Con sẽ là Robot tính cách nào? Bài cho ba mẹ và con, kết quả xem ngay.", ngan: "Con sẽ là Robot tính cách nào?" },
  "tu-sach": { dai: "Mở sách, mở cả một thế giới khám phá.", ngan: "Sách và trò chơi khám phá" },
  "suc-khoe": { dai: "Cùng con lớn lên khỏe mạnh. Khảo sát nhanh từng thành viên.", ngan: "Cùng con lớn lên khỏe mạnh" },
};

function Hinh({ ma, to = false }: { ma: MaMucGoc; to?: boolean }) {
  if (ma === "disc" && to) return <BonRobot className="g2-menu-bon" />;
  return (
    <span className={`g2-menu-hinh g2-menu-hinh--${ma}`} aria-hidden="true">
      {ma === "tu-sach" ? <KeSach /> : <img src={`/portal/sticker/${ma === "disc" ? "chao" : "tim"}.webp`} alt="" />}
    </span>
  );
}

type Props = { nhom: readonly MucGoc[]; dangO: (href: string) => boolean };

export function MegaGocV2({ nhom, dangO }: Props) {
  return (
    <div className={`g2-mega-trong ${LOP_GGD2}`} data-testid="goc-mega-v2">
      <ul className="g2-mega-cot">
        {nhom.map((m) => (
          <li key={m.ma} data-muc={m.ma}>
            <Hinh ma={m.ma} to />
            <div>
              <Link href={m.href} className="g2-h3 g2-mega-ten" aria-current={dangO(m.href) ? "page" : undefined} data-testid={`goc-header-${m.ma}`}>
                {m.label} <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
              <p className="g2-small">{MO_TA[m.ma].dai}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="g2-mega-chan">
        <p className="g2-caption">Miễn phí · Không cần đăng nhập · Mỗi công cụ dùng riêng</p>
        <span className="g2-mega-qua">
          <LoiVaoQuaTrongMenu />
        </span>
        <Link href="/goc-gia-dinh" className="g2-mega-het g2-body-sb">
          Tất cả trong Góc gia đình <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function NhomMobileV2({ nhom, dangO }: Props) {
  return (
    <div className={`g2-mnav ${LOP_GGD2}`} data-testid="goc-mnav-v2">
      {nhom.map((m) => (
        <Link key={m.ma} href={m.href} className="g2-mnav-muc" aria-current={dangO(m.href) ? "page" : undefined} data-testid={`goc-menu-${m.ma}`}>
          <Hinh ma={m.ma} />
          <span className="g2-mnav-chu">
            <span className="g2-body-sb">{m.label}</span>
            <span className="g2-caption">{MO_TA[m.ma].ngan}</span>
          </span>
          <ChevronRight size={18} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      ))}
      <span className="g2-mnav-qua">
        <Heart size={16} strokeWidth={1.8} aria-hidden="true" />
        <LoiVaoQuaTrongMenu />
      </span>
      <Link href="/goc-gia-dinh" className="g2-mnav-het">
        Tất cả trong Góc gia đình
      </Link>
    </div>
  );
}
