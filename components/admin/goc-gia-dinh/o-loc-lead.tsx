// Hai ô lọc «Góc gia đình» trong thanh lọc (form GET) của danh sách lead. Cùng hình dạng với các ô lọc cạnh nó.
import { GIAI_DOAN_LEAD, NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { NHAN_GIAI_DOAN, NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";

export function OLocGocGiaDinh({ dongY, boQua }: { dongY?: string; boQua?: string }) {
  return (
    <>
      <div>
        <label htmlFor="loc-dong-y" className="mb-1 block text-xs text-muted-foreground">
          Mức đồng ý (nhận quà)
        </label>
        <select id="loc-dong-y" name="dongY" defaultValue={dongY ?? ""} className="rounded border px-2 py-1.5 text-sm">
          <option value="">Tất cả lead</option>
          {GIAI_DOAN_LEAD.map((g) => (
            <option key={g} value={g}>
              {NHAN_GIAI_DOAN[g]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="loc-bo-qua" className="mb-1 block text-xs text-muted-foreground">
          Bộ quà đã cấp
        </label>
        <select id="loc-bo-qua" name="boQua" defaultValue={boQua ?? ""} className="rounded border px-2 py-1.5 text-sm">
          <option value="">Tất cả lead</option>
          {NGUON_QUA.map((n) => (
            <option key={n} value={n}>
              {NHAN_NGUON_QUA[n]}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
