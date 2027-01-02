import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { HoiDap } from "../../chung/hoi-dap";

export function HoiDapNq({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "hoi-dap", data["nhuong-quyen"]);
  return d ? <HoiDap props={{ tieuDe: d.tieuDe, moTa: d.moTa, cauHoi: d.muc }} /> : null;
}
