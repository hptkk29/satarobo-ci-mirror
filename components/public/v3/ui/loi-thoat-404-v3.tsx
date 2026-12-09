"use client";

import { ArrowRight, BookOpen, FileText, Phone, Users } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useLaHostCongKhai } from "@/components/not-found/host-cong-khai";
import { chonDichDen404, DICH_DEN_MAC_DINH } from "@/lib/routing/dich-den-404";
import { DuongDan } from "./duong-dan";
import { Nut } from "./nut";

const khongDangKy = () => () => {};
const docHostTrinhDuyet = () => window.location.host;
const docHostServer = () => "";

export type LoiDiTiep = { href: string; tieuDe: string; moTa: string; icon: "sach" | "dien-thoai" | "nguoi" | "tep" };

const ICON = { sach: BookOpen, "dien-thoai": Phone, nguoi: Users, tep: FileText } as const;

/**
 * Lối thoát V3 của trang 404 (Figma 225:289475 / 225:292604): ba nút + danh sách «Lối đi tiếp».
 * Đích nút đầu theo HOST như bản V2 (`chonDichDen404`: admin → Dashboard, giáo viên → /teacher, cổng PH → /portal);
 * host không công khai thì ẩn liên kết tiếp thị (chúng trỏ vào site public).
 */
export function LoiThoat404V3({ loi }: { loi: readonly LoiDiTiep[] }) {
  const host = useSyncExternalStore(khongDangKy, docHostTrinhDuyet, docHostServer);
  const dest = chonDichDen404(host);
  const laCongKhai = useLaHostCongKhai();

  if (!laCongKhai) {
    return (
      <div className="pub-404-nut">
        <Nut href={dest.href} kieu="toi">
          {dest.label}
        </Nut>
        <Nut href={DICH_DEN_MAC_DINH.href} kieu="phu">
          {DICH_DEN_MAC_DINH.label}
        </Nut>
      </div>
    );
  }
  return (
    <>
      <div className="pub-404-nut">
        <Nut href={dest.href} kieu="toi">
          {dest.label}
        </Nut>
        <Nut href="/khoa-hoc" kieu="phu">
          Xem khoá học
        </Nut>
        <Nut href="/lien-he?free-trial=true" kieu="chinh">
          Đặt học thử
        </Nut>
      </div>
      <ul className="pub-404-loi">
        {loi.map((l) => {
          const Icon = ICON[l.icon];
          return (
            <li key={l.href}>
              <DuongDan href={l.href} className="pub-404-loi-muc">
                <Icon size={22} aria-hidden="true" className="pub-404-loi-icon" />
                <span className="pub-404-loi-chu">
                  <span className="pub-t-title">{l.tieuDe}</span>
                  <span className="pub-t-small pub-404-loi-mo-ta">{l.moTa}</span>
                </span>
                <ArrowRight size={20} aria-hidden="true" />
              </DuongDan>
            </li>
          );
        })}
      </ul>
    </>
  );
}
