/**
 * Figma «SR/Button»: cao 48, bo tròn, chữ `btn`. `chinh` (Primary, cam) chỉ cho hành động chính của màn; `phu` (Secondary) viền mực.
 * Bốn kiểu: `chinh` (Primary, cam), `phu` (Secondary, viền mực), `toi` (Dark: nền mực), `anh` (On photo: viền + chữ trắng, chỉ đặt trên ảnh có scrim).
 * Màu «Dark»/«On photo» đọc từ Figma ngày 01/12 (variant Default/Hover/Pressed/Disabled); chỗ Figma dùng trắng hay tím KHÔNG gắn biến thì ghép
 * với token gần nhất (trắng ⇒ `--pub-on-footer`, nền nhấn của On photo ⇒ `--pub-action-soft`): ghi ở thân PR.
 * `lon` = «Button L» (cao 56, chữ `btn-l`) dùng ở hero.
 */
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { DuongDan } from "./duong-dan";

export type KieuNut = "chinh" | "phu" | "toi" | "anh";

type Chung = { kieu?: KieuNut; muiTen?: boolean; lon?: boolean; children: ReactNode };
type Props = Chung & ({ href: string } | { href?: undefined; type?: "button" | "submit"; disabled?: boolean });

export function Nut(props: Props) {
  const { kieu = "chinh", muiTen = false, children } = props;
  const lop = `pub-nut pub-nut--${kieu}${props.lon ? " pub-nut--lon" : ""}`;
  const ruot = (
    <>
      <span>{children}</span>
      {muiTen ? <ArrowRight className="pub-nut-icon" size={18} aria-hidden="true" /> : null}
    </>
  );
  if (props.href !== undefined) {
    return (
      <DuongDan href={props.href} className={lop}>
        {ruot}
      </DuongDan>
    );
  }
  return (
    <button type={props.type ?? "button"} disabled={props.disabled} className={lop}>
      {ruot}
    </button>
  );
}
