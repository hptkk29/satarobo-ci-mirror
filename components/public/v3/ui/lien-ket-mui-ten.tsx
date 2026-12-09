/** Figma «SR/Text Link»: chữ `body-sb` + mũi tên 16. Rê chuột: đổi tím và gạch chân. */
import { ArrowRight } from "lucide-react";
import { DuongDan } from "./duong-dan";

export function LienKetMuiTen({ href, nhan }: { href: string; nhan: string }) {
  return (
    <DuongDan href={href} className="pub-lien-ket pub-t-body-sb">
      <span className="pub-lien-ket-chu">{nhan}</span>
      <ArrowRight size={16} aria-hidden="true" />
    </DuongDan>
  );
}
