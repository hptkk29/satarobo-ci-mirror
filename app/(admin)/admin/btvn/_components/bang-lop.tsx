import Link from "next/link";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { CLASS_STATUS_LABEL } from "@/lib/classes/list-filter";
import type { DongLop } from "../_data";
import { DaySo, phanTram, TH, TiLe } from "./o-so";

/** Kết quả lọc: tổng cả nhóm lớp + mỗi lớp một dòng thống kê, bấm dòng nào mở chi tiết lớp đó. */
export function BangLop({ lops, loc }: { lops: DongLop[]; loc: string }) {
  if (lops.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        Không có lớp nào khớp bộ lọc.
      </p>
    );
  }
  const cong = (f: (l: DongLop) => number) => lops.reduce((t, l) => t + f(l), 0);
  const daQua = cong((l) => l.buoi.daQua);
  const daGiao = cong((l) => l.buoi.daGiao);
  const luot = cong((l) => l.bai.luot);
  const daNop = cong((l) => l.bai.daNop);
  const choCham = cong((l) => l.bai.choCham);
  const chuaGiaoBuoiNao = lops.filter((l) => l.buoi.daQua > 0 && l.bai.soBai === 0).length;

  return (
    <>
      <DaySo
        so={[
          { nhan: "Lớp", gia: String(lops.length), phu: `${cong((l) => l.soHv)} học viên` },
          { nhan: "Buổi đã qua có giao BTVN", gia: `${daGiao}/${daQua}`, phu: phanTram(daGiao, daQua) },
          { nhan: "Lớp chưa giao bài nào", gia: String(chuaGiaoBuoiNao), canhBao: chuaGiaoBuoiNao > 0 },
          { nhan: "Lượt nộp bài", gia: `${daNop}/${luot}`, phu: phanTram(daNop, luot) },
          { nhan: "Bài chờ chấm", gia: String(choCham), canhBao: choCham > 0 },
        ]}
      />
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <PhanTrangBang cuonNgang tenDonVi="lớp" khoaTrang={`satarobo:btvn:trang:${loc}`}>
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className={TH}>Lớp</th>
                <th className={TH}>Giáo viên</th>
                <th className={`${TH} text-right`}>Sĩ số</th>
                <th className={TH}>Buổi có giao</th>
                <th className={`${TH} text-right`}>Chưa giao</th>
                <th className={TH}>Đã nộp</th>
                <th className={`${TH} text-right`}>Chờ chấm</th>
                <th className={`${TH} text-right`}>Điểm TB</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lops.map((l) => (
                <tr key={l.id} className="relative cursor-pointer hover:bg-muted/60">
                  <td className="px-3 py-3">
                    <div className="text-sm font-semibold text-foreground">{l.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {[l.classCode, l.courseName, CLASS_STATUS_LABEL[l.status]].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-sm text-foreground">{l.teacherName ?? "—"}</td>
                  <td className="px-3 py-3 text-right text-sm tabular-nums text-foreground">{l.soHv}</td>
                  <td className="px-3 py-3">
                    <TiLe tu={l.buoi.daGiao} mau={l.buoi.daQua} />
                  </td>
                  <td
                    className={`px-3 py-3 text-right text-sm tabular-nums ${l.buoi.chuaGiao > 0 ? "font-semibold text-state-warning-ink" : "text-muted-foreground"}`}
                  >
                    {l.buoi.daQua === 0 ? "—" : `${l.buoi.chuaGiao} buổi`}
                  </td>
                  <td className="px-3 py-3">
                    <TiLe tu={l.bai.daNop} mau={l.bai.luot} />
                  </td>
                  <td
                    className={`px-3 py-3 text-right text-sm tabular-nums ${l.bai.choCham > 0 ? "font-semibold text-state-warning-ink" : "text-muted-foreground"}`}
                  >
                    {l.bai.soBai === 0 ? "—" : l.bai.choCham}
                  </td>
                  <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums text-foreground">
                    {l.bai.diemTB10 != null ? `${l.bai.diemTB10}/10` : "—"}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Link
                      href={`/btvn?classId=${l.id}${loc ? `&${loc}` : ""}`}
                      aria-label={`Xem chi tiết lớp ${l.name}`}
                      className="whitespace-nowrap text-sm font-semibold text-primary after:absolute after:inset-0 hover:underline"
                    >
                      Xem chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </PhanTrangBang>
      </div>
    </>
  );
}
