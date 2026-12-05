"use client";
/** Thanh phụ của Tủ sách (Figma «Thanh phụ Tủ sách» 229:112865): đường dẫn + hai khu. */
import { Fragment } from "react";
import { ChevronRight } from "lucide-react";
import { SGK } from "@/lib/tu-sach/sgk";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { tenSgk } from "./bia-sach";
import { thuocKhamPha, type Man } from "./khu";
import { LienMan } from "./lien-man";

type Moc = { ten: string; man?: Man; href?: string };

function duongDan(m: Man): Moc[] {
  const goc: Moc = { ten: "Trang chủ", href: "/" };
  if (m.khu === "trang-chu") return [goc, { ten: "Góc gia đình" }, { ten: "Tủ sách" }];
  const tuSach: Moc = { ten: "Tủ sách", man: { khu: "trang-chu" } };
  if (m.khu === "thu-vien") return [goc, tuSach, { ten: "Thư viện sách" }];
  if (m.khu === "kham-pha") return [goc, tuSach, { ten: "Kho khám phá" }];
  if (thuocKhamPha(m)) {
    const kho: Moc = { ten: "Kho khám phá", man: { khu: "kham-pha" } };
    if (m.khu === "cau-do") return [tuSach, kho, { ten: "Câu đố" }];
    if (m.khu === "tro-choi") return [tuSach, kho, { ten: "Đưa Robot về trạm" }];
    const tro: Moc = { ten: "Đưa Robot về trạm", man: { khu: "tro-choi" } };
    return [kho, tro, { ten: m.khu === "cach-choi" ? "Cách chơi" : m.khu === "chon-man" ? "Chọn màn" : m.khu === "hoan-thanh" ? "Hoàn thành" : "Chơi" }];
  }
  const thuVien: Moc = { ten: "Thư viện sách", man: { khu: "thu-vien" } };
  if (m.khu === "sgk") {
    const b = SGK.find((x) => x.id === m.id);
    return [tuSach, thuVien, { ten: b ? tenSgk(b) : "Sách giáo khoa" }];
  }
  const so = m.khu === "ebook" ? m.so : 0;
  return [tuSach, thuVien, { ten: EBOOKS.find((x) => x.so === so)?.tieuDe ?? "Ebook" }];
}

export function ThanhPhu({ man }: { man: Man }) {
  const moc = duongDan(man);
  const thuVien = man.khu === "thu-vien" || man.khu === "sgk" || man.khu === "ebook";
  return (
    <div className="tsv-phu">
      <div className="tsv-hop">
        <nav className="tsv-crumb" aria-label="Breadcrumb">
          {moc.map((x, i) => (
            <Fragment key={x.ten}>
              {i > 0 ? <ChevronRight size={14} aria-hidden="true" /> : null}
              {x.man ? (
                <LienMan man={x.man}>{x.ten}</LienMan>
              ) : x.href ? (
                <a href={x.href}>{x.ten}</a>
              ) : (
                <span aria-current={i === moc.length - 1 ? "page" : undefined}>{x.ten}</span>
              )}
            </Fragment>
          ))}
        </nav>
        <nav className="tsv-khu" aria-label="Khu trong Tủ sách">
          <LienMan man={{ khu: "thu-vien" }} aria-current={thuVien ? "true" : undefined}>
            Thư viện sách
          </LienMan>
          <LienMan man={{ khu: "kham-pha" }} aria-current={thuocKhamPha(man) ? "true" : undefined}>
            Kho khám phá
          </LienMan>
        </nav>
      </div>
    </div>
  );
}
