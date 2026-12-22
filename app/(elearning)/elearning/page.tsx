import Link from "next/link";
import {
  ArrowRight,
  Award,
  ChevronRight,
  Download,
  FileText,
  Play,
  TriangleAlert,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import {
  napTongQuanHocTap,
  type TongQuanHocTap,
} from "@/lib/elearning/dashboard-view";
import type { ChungNhanCuaToi } from "@/lib/elearning/certificate-mine";
import {
  chuDongHo,
  daXong,
  dongHanCuaBan,
  ngayDayDu,
  ngayNgan,
  tenGoi,
  thuNgayTongQuan,
  type KhoaRut,
} from "@/lib/elearning/dashboard-pure";
import { TrangThaiDacBiet } from "./_components/ui/trang-thai-dac-biet";
import { NUT_CAM, NUT_PHU, NUT_PHU_NHO } from "./_components/ui/nut";
import { TienDo, TienDoDam } from "./_components/ui/tien-do";
import { TrangThaiBadge } from "./_components/ui/trang-thai-badge";

/**
 * TỔNG QUAN HỌC TẬP — dựng theo Figma `fChBmnjM8vZX5eDOdBDg8T` · NV · Tổng quan (283:103058): lời chào + hai nhãn cần chú ý, thẻ "Tiếp tục học"
 * (nút cam), thẻ "Việc cần làm" sắp theo hạn, cột phải "Chứng nhận gần đây".
 *
 * Mọi con số đến từ `napTongQuanHocTap` (số truy vấn cố định, không theo số khoá). KHÔNG KPI giả, KHÔNG ảnh bìa giả.
 *
 * SAI KHÁC CÓ CHỦ ĐÍCH so với Figma (DECISIONS.md D-20):
 *  · Khối "Lộ trình Giáo viên mới" KHÔNG vẽ — chính Figma gắn nhãn "Lộ trình đề xuất — chờ dữ liệu lộ trình chính thức": lượt học từ luật
 *    tự động hoá không truy ngược được lộ trình (SCREEN-STATUS `Main`). Chưa có dữ liệu thì không vẽ khối giả.
 *  · Ảnh khoá (300×220 / 48×48): khoá nội bộ chưa có ảnh bìa trong dữ liệu ⇒ thẻ "Tiếp tục học" dùng ô PHÁT mô tả bằng dữ liệu thật (độ dài, nguồn)
 *    khi là video, còn lại không có cột ảnh; dòng việc dùng ô biểu tượng (cảnh báo khi quá hạn, tài liệu còn lại), không dùng ảnh mẫu.
 *  · Dòng phụ của khoá chỉ nói "n bài" (thiết kế còn "có bài kiểm tra · bắt buộc toàn công ty": dữ liệu đó chưa có ở danh sách khoá).
 *  · "Chương 1 ·" trước "bài 3 trên 8" bỏ đi: khoá không chia chương trong dữ liệu người học.
 *  · Giữ lối vào `Dữ liệu của tôi` ở cuối trang: đó cũng là màn khiếu nại cờ nghi ngờ xem video
 *    (cửa sổ 14 ngày chạy im lặng — xem `tests/elearning/loi-vao-ui.test.ts`).
 */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tổng quan | Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

const SO_DONG_VIEC = 5;

const THE = "rounded-2xl border border-border bg-card";

export default async function ElearningHomePage() {
  const session = await auth();
  if (!session?.user?.id) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">
        Đăng nhập rồi mở lại trang này.
      </main>
    );
  }
  const actor = await resolveActor(session.user.id);
  const now = new Date();
  const tq = await napTongQuanHocTap(scopedDb(actor), session.user.id, now);
  const { kpi } = tq;
  const ten = tenGoi(session.user.name);

  const viecCanLam = tq.khoa
    .filter((k) => !daXong(k.status))
    .sort(
      (a, b) =>
        (a.dueAt?.getTime() ?? Number.POSITIVE_INFINITY) -
        (b.dueAt?.getTime() ?? Number.POSITIVE_INFINITY),
    )
    .slice(0, SO_DONG_VIEC);

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-[clamp(16px,4vw,40px)] pb-16 pt-8 max-[720px]:gap-6 max-[720px]:pb-6 max-[720px]:pt-6">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm leading-5 text-muted-foreground">
          {thuNgayTongQuan(now)}
        </p>
        <h1 className="text-[32px] font-medium leading-10 tracking-[-0.01em] text-foreground max-[720px]:text-[25px] max-[720px]:leading-8">
          {ten ? `Chào ${ten}` : "Chào bạn"}
        </h1>
        {kpi.tong === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có khoá nào được giao cho bạn.
          </p>
        ) : kpi.quaHan > 0 || kpi.sapHan > 0 ? (
          <ul
            className="m-0 flex list-none flex-wrap gap-2 p-0"
            aria-label="Cần chú ý"
          >
            {kpi.quaHan > 0 ? (
              <li>
                <TrangThaiBadge sac="danger">
                  {kpi.quaHan} khoá quá hạn
                </TrangThaiBadge>
              </li>
            ) : null}
            {kpi.sapHan > 0 ? (
              <li>
                <TrangThaiBadge sac="warning">
                  {kpi.sapHan} khoá đến hạn tuần này
                </TrangThaiBadge>
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Không có khoá nào quá hạn hay sắp đến hạn.
          </p>
        )}
      </header>

      {kpi.tong === 0 ? (
        // Rỗng ≠ lỗi tải. Nói rõ vì sao rỗng và hỏi ai (phòng Đào tạo là nơi giao khoá).
        <TrangThaiDacBiet
          kieu="chua-duoc-giao"
          moTa="Phòng Đào tạo là nơi giao khoá học. Khi có khoá được giao, nó sẽ hiện ở đây cùng hạn hoàn thành. Liên hệ phòng Đào tạo nếu bạn nghĩ đây là nhầm lẫn."
          hanhDong={
            <Link href="/elearning/de-nghi" className={NUT_PHU}>
              Gửi đề nghị đào tạo
            </Link>
          }
        />
      ) : (
        <div className="grid items-start gap-8 min-[1081px]:grid-cols-[minmax(0,1fr)_minmax(0,400px)] min-[1081px]:gap-10">
          <div className="flex min-w-0 flex-col gap-6">
            {tq.tiepTuc ? (
              <TiepTucHoc
                tt={tq.tiepTuc}
                tienDo={tq.tienDoBai[tq.tiepTuc.khoa.enrollmentId]}
                now={now}
              />
            ) : null}
            <ViecCanLam ds={viecCanLam} now={now} tienDoBai={tq.tienDoBai} />
          </div>
          <ChungNhanGanDay ds={tq.chungNhanGanDay} />
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Muốn xem hệ thống lưu gì về việc học của bạn?{" "}
        <Link href="/elearning/du-lieu-cua-toi" className="underline">
          Dữ liệu của tôi
        </Link>
      </p>
    </main>
  );
}

function TiepTucHoc({
  tt,
  tienDo,
  now,
}: {
  tt: NonNullable<TongQuanHocTap["tiepTuc"]>;
  tienDo: TongQuanHocTap["tienDoBai"][string] | undefined;
  now: Date;
}) {
  const { khoa, bai, href, conLai } = tt;
  const xong = tienDo?.xong ?? 0;
  const tong = tienDo?.tong ?? 0;
  const batDau = xong === 0 && khoa.progressPercent === 0;
  const nhanNut = bai?.viTri
    ? `${batDau ? "Bắt đầu" : "Học tiếp"} bài ${bai.viTri}`
    : batDau
      ? "Bắt đầu học"
      : "Học tiếp";
  const mota = [
    khoa.tenKhoa,
    bai?.moTaThoiLuong ? bai.moTaThoiLuong.toLowerCase() : null,
    conLai,
  ]
    .filter(Boolean)
    .join(" · ");
  const coKhungVideo = bai?.kind === "VIDEO" && bai.moDuoc;
  const han = dongHanCuaBan(khoa, now, tienDo);
  const hanChu = khoa.dueAt
    ? `Hạn ${ngayNgan(khoa.dueAt)} · ${han.nhan.toLowerCase()}`
    : null;

  return (
    <section
      aria-labelledby="tiep-tuc-hoc"
      className={`${THE} grid items-center gap-7 p-[21px] ${coKhungVideo ? "min-[961px]:grid-cols-[300px_minmax(0,1fr)]" : ""}`}
    >
      {coKhungVideo && bai ? (
        <Link
          href={href}
          aria-label={`Mở video ${bai.viTri ? `bài ${bai.viTri}` : bai.title}`}
          className="block min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0f0f10] min-[961px]:aspect-auto min-[961px]:h-[220px]">
            <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90">
              <Play
                className="size-7 fill-[#1f1b16] text-[#1f1b16]"
                aria-hidden
              />
            </span>
            <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/60 px-2 py-0.5 text-xs leading-4 text-white">
              {[
                bai.nguonYoutube ? "YouTube · không công khai" : "Video",
                bai.thoiLuongGiay ? chuDongHo(bai.thoiLuongGiay) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </Link>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <TrangThaiBadge sac={batDau ? "muted" : "info"}>
            {batDau ? "Chưa bắt đầu" : "Đang học"}
          </TrangThaiBadge>
          {bai?.viTri && tong > 0 ? (
            <span className="text-[13px] leading-5 text-muted-foreground">
              Bài {bai.viTri} trên {tong}
            </span>
          ) : null}
        </div>
        <h2
          id="tiep-tuc-hoc"
          className="text-xl font-medium leading-[26px] text-foreground"
        >
          {bai ? bai.title : khoa.tenKhoa}
        </h2>
        <p className="text-sm leading-5 text-[color:var(--el-text2)]">
          {bai ? mota : "Khoá này chưa có bài học nào cho bạn."}
        </p>
        {tong > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs leading-4">
              <span className="text-muted-foreground">
                {xong} trên {tong} bài
              </span>
              {hanChu ? (
                <span className="font-medium text-state-warning-ink">
                  {hanChu}
                </span>
              ) : null}
            </div>
            <TienDoDam
              tong={tong}
              xong={xong}
              dangHoc={bai?.viTri ? xong : undefined}
              nhan={khoa.tenKhoa}
            />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          <Link href={href} className={`${NUT_CAM} max-[720px]:w-full`}>
            {nhanNut}
            <ArrowRight className="size-[18px]" aria-hidden />
          </Link>
          <Link
            href={`/elearning/hoc/${khoa.enrollmentId}`}
            className="rounded text-sm font-medium text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Xem đề cương
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Nhãn nút theo tình trạng: quá hạn ⇒ "Xem đề cương" (không hứa học tiếp), đang học ⇒ "Tiếp tục", chưa bắt đầu ⇒ "Bắt đầu". */
function nhanNutViec(
  sac: ReturnType<typeof dongHanCuaBan>["sac"],
  nhan: string,
): string {
  // Quá hạn: KHÔNG hứa «Học ngay» — Q6/B-02 (cho học tiếp khi quá hạn) chưa chốt và `due-lock.ts` khoá ghi tiến độ; đích là Đề cương nói rõ vì sao.
  if (sac === "danger") return "Xem đề cương";
  return nhan === "Chưa bắt đầu" ? "Bắt đầu" : "Tiếp tục";
}

function ViecCanLam({
  ds,
  now,
  tienDoBai,
}: {
  ds: readonly KhoaRut[];
  now: Date;
  tienDoBai: TongQuanHocTap["tienDoBai"];
}) {
  return (
    <section
      aria-labelledby="viec-can-lam"
      className={`${THE} flex min-w-0 flex-col`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3 p-5 pb-3">
        <div className="min-w-0">
          <h2
            id="viec-can-lam"
            className="text-[17px] font-medium leading-6 text-foreground"
          >
            Việc cần làm
          </h2>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Sắp theo hạn gần nhất
          </p>
        </div>
        <Link
          href="/elearning/khoa-cua-toi"
          className="rounded text-[13px] font-medium leading-5 text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Khoá của tôi
        </Link>
      </div>
      {ds.length === 0 ? (
        <p className="border-t border-border px-5 py-4 text-sm text-muted-foreground">
          Bạn không còn khoá nào cần hoàn thành.
        </p>
      ) : (
        <ul className="m-0 list-none border-t border-border p-0">
          {ds.map((k) => {
            const td = tienDoBai[k.enrollmentId];
            const d = dongHanCuaBan(k, now, td);
            const quaHan = d.sac === "danger";
            return (
              <li
                key={k.enrollmentId}
                className="border-b border-border last:border-b-0"
              >
                {/* Điện thoại (Figma 283:103450): cả dòng là MỘT liên kết — biểu tượng · tên · nhãn hạn + n/m bài · mũi tên. */}
                <Link
                  href={`/elearning/hoc/${k.enrollmentId}`}
                  className="flex min-w-0 items-center gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring min-[961px]:hidden"
                >
                  <span
                    aria-hidden
                    className={`flex size-14 flex-none items-center justify-center rounded-xl ${
                      quaHan
                        ? "bg-state-danger-soft text-state-danger-ink"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {quaHan ? (
                      <TriangleAlert className="size-5" />
                    ) : (
                      <FileText className="size-5" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="text-[15px] font-medium leading-[22px] text-foreground">
                      {k.tenKhoa}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <TrangThaiBadge sac={d.sac}>{d.nhan}</TrangThaiBadge>
                      {td ? (
                        <span className="text-xs leading-[18px] text-muted-foreground">
                          {td.xong}/{td.tong} bài
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-5 flex-none text-muted-foreground"
                    aria-hidden
                  />
                </Link>
                <div className="hidden min-w-0 items-center gap-x-5 px-5 py-4 min-[961px]:grid min-[961px]:grid-cols-[48px_minmax(0,1fr)_120px_150px_auto]">
                  <span
                    aria-hidden
                    className={`flex size-12 flex-none items-center justify-center rounded-xl ${
                      quaHan
                        ? "bg-state-danger-soft text-state-danger-ink"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {quaHan ? (
                      <TriangleAlert className="size-4" />
                    ) : (
                      <FileText className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-[1_1_180px]">
                    <Link
                      href={`/elearning/hoc/${k.enrollmentId}`}
                      className="block rounded text-[15px] font-medium leading-[22px] text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {k.tenKhoa}
                    </Link>
                    {td ? (
                      <span className="block text-[13px] leading-[18px] text-muted-foreground">
                        {td.tong} bài
                      </span>
                    ) : null}
                  </span>
                  {td ? (
                    <span className="flex w-[120px] flex-none flex-col gap-1.5">
                      <span className="text-xs leading-4 text-[color:var(--el-text2)]">
                        {td.xong}/{td.tong} bài
                      </span>
                      <TienDo
                        phanTram={td.tong > 0 ? (td.xong / td.tong) * 100 : 0}
                        nhan={k.tenKhoa}
                        className="h-1"
                      />
                    </span>
                  ) : (
                    <span aria-hidden className="hidden min-[961px]:block" />
                  )}
                  <span className="flex w-[150px] flex-none flex-col items-start gap-1">
                    <TrangThaiBadge sac={d.sac}>{d.nhan}</TrangThaiBadge>
                    <span className="text-xs leading-[18px] text-muted-foreground">
                      {k.dueAt ? `Hạn ${ngayNgan(k.dueAt)}` : "Chưa đặt hạn"}
                    </span>
                  </span>
                  <Link
                    href={`/elearning/hoc/${k.enrollmentId}`}
                    className={NUT_PHU_NHO}
                    aria-label={`${nhanNutViec(d.sac, d.nhan)}: ${k.tenKhoa}`}
                  >
                    {nhanNutViec(d.sac, d.nhan)}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Dòng phụ của chứng nhận: "Hiệu lực đến 02/11/2027" / "Không hết hạn" / "Đã thu hồi". */
function dongPhuChungNhan(c: ChungNhanCuaToi): string {
  if (c.trangThai === "REVOKED") return "Đã thu hồi";
  return c.validUntil
    ? `Hiệu lực đến ${ngayDayDu(c.validUntil)}`
    : "Không hết hạn";
}

function ChungNhanGanDay({ ds }: { ds: readonly ChungNhanCuaToi[] }) {
  return (
    <section
      aria-labelledby="chung-nhan-gan-day"
      className={`${THE} flex min-w-0 flex-col gap-4 p-5`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="chung-nhan-gan-day"
          className="text-[17px] font-medium leading-6 text-foreground"
        >
          Chứng nhận gần đây
        </h2>
        {ds.length > 0 ? (
          <Link
            href="/elearning/chung-nhan-cua-toi"
            className="rounded text-[13px] font-medium leading-5 text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Xem tất cả
          </Link>
        ) : null}
      </div>
      {ds.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Bạn chưa có chứng nhận nào.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {ds.map((c) => (
            <li key={c.id} className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden
                className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-state-success-soft text-state-success-ink"
              >
                <Award className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <Link
                  href={`/elearning/chung-nhan-cua-toi/${encodeURIComponent(c.certCode)}`}
                  aria-label={`Xem chứng nhận ${c.tenKhoa}`}
                  className="block truncate rounded text-sm font-medium leading-5 text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {c.tenKhoa}
                </Link>
                <span className="block text-xs leading-[18px] text-muted-foreground">
                  {dongPhuChungNhan(c)}
                </span>
              </span>
              {c.trangThai === "REVOKED" ? null : (
                <a
                  href={`/api/elearning/chung-nhan?id=${c.id}`}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Tải PDF chứng nhận ${c.tenKhoa}`}
                  className="inline-flex size-9 flex-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Download className="size-[18px]" aria-hidden />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
