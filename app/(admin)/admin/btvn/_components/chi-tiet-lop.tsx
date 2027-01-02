import Link from "next/link";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { CLASS_STATUS_LABEL } from "@/lib/classes/list-filter";
import { formatDateOrDash } from "@/lib/format/date";
import { buoiDaQua } from "@/lib/lms/btvn-theo-doi";
import type { BaiCuaBuoi, DongBangDiem, DongBuoi, TheoDoiLop } from "../_data";
import { DaySo, phanTram, TH, TiLe } from "./o-so";

const NHAN = "whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold";

function NhanGiao({ b, now }: { b: DongBuoi; now: Date }) {
  if (b.giao === "da-giao")
    return <span className={`${NHAN} bg-state-success-soft text-state-success-ink`}>Đã giao</span>;
  if (b.giao === "dang-soan")
    return <span className={`${NHAN} bg-state-warning-soft text-state-warning-ink`}>Đang soạn (HV chưa thấy)</span>;
  if (b.status === "CANCELLED") return <span className="text-xs text-muted-foreground">Buổi huỷ</span>;
  if (!buoiDaQua(b, now)) return <span className="text-xs text-muted-foreground">Chưa tới buổi</span>;
  return <span className={`${NHAN} bg-state-warning-soft text-state-warning-ink`}>Chưa giao</span>;
}

function OBai({ bai, loc }: { bai: BaiCuaBuoi | null; loc: string }) {
  if (!bai || bai.status === "DRAFT") {
    return (
      <>
        <td className="px-3 py-3 text-sm text-muted-foreground">{bai?.title ?? "—"}</td>
        <td colSpan={5} />
      </>
    );
  }
  const t = bai.tongHop;
  return (
    <>
      <td className="px-3 py-3 text-sm text-foreground">{bai.title}</td>
      <td className="whitespace-nowrap px-3 py-3 text-sm tabular-nums text-muted-foreground">
        {formatDateOrDash(bai.dueAt)}
      </td>
      <td className="px-3 py-3">
        <TiLe tu={t.daNop} mau={t.tong} />
      </td>
      <td
        className={`px-3 py-3 text-right text-sm tabular-nums ${t.choCham > 0 ? "font-semibold text-state-warning-ink" : "text-muted-foreground"}`}
      >
        {t.choCham}
      </td>
      <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums text-foreground">
        {t.diemTB != null ? `${t.diemTB}/${bai.totalPoints}` : "—"}
      </td>
      <td className="px-3 py-3 text-right">
        <Link
          href={`/btvn/${bai.id}${loc ? `?${loc}` : ""}`}
          className="whitespace-nowrap text-sm font-semibold text-primary hover:underline"
        >
          Bài nộp & nhận xét
        </Link>
      </td>
    </>
  );
}

function ODiem({ o, thang }: { o: DongBangDiem["o"][number]; thang: number }) {
  if (o.status === "GRADED" && o.score != null)
    return (
      <span className="font-semibold text-foreground">
        {o.score}
        {thang !== 10 && <span className="font-normal text-muted-foreground">/{thang}</span>}
      </span>
    );
  if (o.status === "NOT_SUBMITTED") return <span className="text-xs text-muted-foreground">Chưa nộp</span>;
  return (
    <span className="text-xs font-semibold text-state-warning-ink">
      {o.status === "LATE" ? "Nộp muộn, chờ chấm" : "Chờ chấm"}
    </span>
  );
}

export function ChiTietLop({ data, loc, now }: { data: TheoDoiLop; loc: string; now: Date }) {
  const { lop, thongKeBuoi: tb, thongKeBai: t, cotBai, bangDiem } = data;
  // Buổi chưa tới mà chưa có bài thì chưa có gì để xem — gộp thành một câu cho bảng gọn.
  const hien = data.buoi.filter((b) => b.bai.length > 0 || b.status === "CANCELLED" || buoiDaQua(b, now));
  const chuaToi = data.buoi.length - hien.length;

  return (
    <>
      <h1 className="text-2xl font-bold text-foreground">{lop.name}</h1>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        {[
          lop.classCode,
          lop.courseName,
          lop.teacherName ? `GV ${lop.teacherName}` : "Chưa có giáo viên",
          `${lop.soHv} học viên`,
          CLASS_STATUS_LABEL[lop.status],
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <DaySo
        so={[
          { nhan: "Buổi đã qua có giao BTVN", gia: `${tb.daGiao}/${tb.daQua}`, phu: phanTram(tb.daGiao, tb.daQua) },
          { nhan: "Buổi chưa giao", gia: String(tb.chuaGiao), canhBao: tb.chuaGiao > 0 },
          {
            nhan: "Lượt nộp bài",
            gia: `${t.daNop}/${t.luot}`,
            phu: t.nopTre > 0 ? `${t.nopTre} lượt nộp muộn` : phanTram(t.daNop, t.luot),
          },
          { nhan: "Bài chờ chấm", gia: String(t.choCham), canhBao: t.choCham > 0 },
          { nhan: "Điểm trung bình", gia: t.diemTB10 != null ? `${t.diemTB10}/10` : "—" },
        ]}
      />

      <h2 className="mb-2 text-base font-semibold text-foreground">Điểm từng học viên</h2>
      {cotBai.length === 0 ? (
        <p className="mb-6 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Lớp chưa được giao BTVN nào nên chưa có điểm.
        </p>
      ) : (
        <div className="mb-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <PhanTrangBang cuonNgang tenDonVi="học viên">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-muted">
                <tr>
                  <th className={TH}>Học viên</th>
                  <th className={TH}>Đã nộp</th>
                  <th className={`${TH} text-right`}>Điểm TB</th>
                  {cotBai.map((c) => (
                    <th key={c.id} className="px-3 py-3 text-left align-top text-xs font-semibold text-muted-foreground">
                      <Link
                        href={`/btvn/${c.id}${loc ? `?${loc}` : ""}`}
                        title={c.title}
                        className="block w-32 hover:underline"
                      >
                        <span className="block truncate text-foreground">{c.nhan ?? "Không gắn buổi"}</span>
                        <span className="block truncate font-normal">{c.title}</span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bangDiem.length === 0 && (
                  <tr>
                    <td colSpan={3 + cotBai.length} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      Lớp chưa có học viên.
                    </td>
                  </tr>
                )}
                {bangDiem.map((d) => (
                  <tr key={d.studentId} className="hover:bg-muted/60">
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="text-sm font-medium text-foreground">{d.name}</div>
                      {d.studentCode && <div className="text-xs tabular-nums text-muted-foreground">{d.studentCode}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <TiLe tu={d.tong.daNop} mau={d.tong.luot} />
                    </td>
                    <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums text-foreground">
                      {d.tong.diemTB10 != null ? `${d.tong.diemTB10}/10` : "—"}
                    </td>
                    {d.o.map((o, i) => (
                      <td key={cotBai[i]!.id} className="whitespace-nowrap px-3 py-3 text-sm tabular-nums">
                        <ODiem o={o} thang={cotBai[i]!.totalPoints} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </PhanTrangBang>
        </div>
      )}

      <h2 className="mb-2 text-base font-semibold text-foreground">Theo từng buổi</h2>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <PhanTrangBang cuonNgang tenDonVi="dòng">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className={TH}>Buổi</th>
                <th className={TH}>Ngày</th>
                <th className={TH}>Giao BTVN?</th>
                <th className={TH}>Bài tập</th>
                <th className={TH}>Hạn nộp</th>
                <th className={TH}>Đã nộp</th>
                <th className={`${TH} text-right`}>Chờ chấm</th>
                <th className={`${TH} text-right`}>Điểm TB</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {hien.length === 0 && data.baiKhongGanBuoi.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Lớp chưa học buổi nào.
                  </td>
                </tr>
              )}
              {hien.flatMap((b) =>
                (b.bai.length > 0 ? b.bai : [null]).map((bai) => (
                  <tr key={`${b.sessionId}:${bai?.id ?? "none"}`} className="hover:bg-muted/60">
                    <td className="px-3 py-3 text-sm font-medium text-foreground">{b.nhan}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm tabular-nums text-muted-foreground">
                      {formatDateOrDash(b.date)}
                    </td>
                    <td className="px-3 py-3">
                      <NhanGiao b={b} now={now} />
                    </td>
                    <OBai bai={bai} loc={loc} />
                  </tr>
                )),
              )}
              {data.baiKhongGanBuoi.map((bai) => (
                <tr key={bai.id} className="hover:bg-muted/60">
                  <td className="px-3 py-3 text-sm text-muted-foreground">Không gắn buổi</td>
                  <td className="px-3 py-3 text-sm text-muted-foreground">—</td>
                  <td className="px-3 py-3">
                    <span className="text-xs text-muted-foreground">{bai.status === "DRAFT" ? "Đang soạn" : "Giao cho cả lớp"}</span>
                  </td>
                  <OBai bai={bai} loc={loc} />
                </tr>
              ))}
            </tbody>
          </table>
        </PhanTrangBang>
      </div>
      {chuaToi > 0 && <p className="mt-3 text-xs text-muted-foreground">Còn {chuaToi} buổi chưa tới, chưa giao bài.</p>}
    </>
  );
}
