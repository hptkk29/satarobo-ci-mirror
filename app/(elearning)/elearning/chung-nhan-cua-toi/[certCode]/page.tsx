import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import QRCode from "qrcode";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { elearningHomeUrl } from "@/lib/auth/hosts";
import { scopedDb } from "@/lib/db-scope";
import {
  moHinhChungNhan,
  napChungNhanXem,
} from "@/lib/elearning/certificate-view";
import { gocXacThuc } from "@/lib/elearning/verify-origin";
import { EmptyState } from "@/components/admin/ui/states";
import { NUT_CHINH } from "../../_components/ui/nut";
import { SaoChepLienKet } from "../../_components/sao-chep-lien-ket";
import { TrangThaiBadge } from "../../_components/ui/trang-thai-badge";
import { ngayDayDu } from "@/lib/elearning/dashboard-pure";
import { NGAY_SAP_HET_HAN } from "@/lib/elearning/certificate-view";

/**
 * XEM CHỨNG NHẬN của chính tôi theo số hiệu (Figma 283:108256 · NV · Xem chứng nhận): xem trước phôi + thẻ thông tin (cấp ngày · hết hạn · mã · kiểm tra ·
 * Tải PDF · Sao chép đường dẫn xác minh). Cùng `moHinhChungNhan` với bản PDF ⇒ trang xem và tờ in không thể lệch.
 *
 * SAI KHÁC CÓ CHỦ ĐÍCH so với Figma: (1) KHÔNG vẽ dòng «Hoàn thành — n buổi · điểm kiểm tra» vì chứng nhận không lưu kết quả học ở bản ghi cấp
 * (không bịa số); (2) GIỮ mã QR tra cứu (Figma không vẽ, nhưng là đường xác minh trên giấy) — đặt ở góc phôi xem trước và trong thẻ.
 *
 * Người khác gõ số hiệu của bạn nhận đúng một câu "Không mở được chứng nhận này", giống số hiệu không tồn tại — không tiết lộ
 * số hiệu có thật (`napChungNhanXem` đặt `userId` trong `where`).
 */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Xem chứng nhận | Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

const SAC = {
  VALID: "success",
  EXPIRED: "warning",
  REVOKED: "danger",
} as const;
const NHAN = {
  VALID: "Còn hiệu lực",
  EXPIRED: "Hết hiệu lực",
  REVOKED: "Đã thu hồi",
} as const;

export default async function XemChungNhanPage({
  params,
}: {
  params: Promise<{ certCode: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">
        Đăng nhập rồi mở lại trang này.
      </main>
    );
  }
  const { certCode } = await params;
  const actor = await resolveActor(session.user.id);
  const kq = await napChungNhanXem(scopedDb(actor), {
    certCode: decodeURIComponent(certCode),
    userId: session.user.id,
  });

  if (!kq) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <EmptyState
          title="Không mở được chứng nhận này"
          description="Số hiệu không đúng, hoặc chứng nhận không phải của bạn."
          action={
            <Link
              href="/elearning/chung-nhan-cua-toi"
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Về chứng nhận của tôi
            </Link>
          }
        />
      </div>
    );
  }

  const mh = moHinhChungNhan(kq.cn, kq.tenKhoa, new Date());
  // Cùng cách dựng địa chỉ tra cứu và QR với bản PDF (route sinh QR tại chỗ từ `verifyToken`, không lưu ảnh).
  const verifyUrl = `${gocXacThuc(elearningHomeUrl())}/xac-thuc/${kq.cn.verifyToken}`;
  const qr = await QRCode.toDataURL(verifyUrl, {
    margin: 0,
    width: 288,
    errorCorrectionLevel: "M",
  });
  // Dòng «Kiểm tra» chỉ để ĐỌC: bỏ giao thức và rút mã (đường dẫn đầy đủ vẫn là href và là thứ nút «Sao chép» chép).
  const verifyHienThi = `${verifyUrl.replace(/^https?:\/\//, "").replace(/\/xac-thuc\/.*$/, "")}/xac-thuc/${kq.cn.verifyToken.slice(0, 4)}…`;
  const conHieuLuc = mh.trangThai === "VALID";
  const hetHan = kq.cn.validUntil
    ? `${ngayDayDu(kq.cn.validUntil)}${conHieuLuc ? ` · nhắc học lại trước ${NGAY_SAP_HET_HAN} ngày` : ""}`
    : "Không hết hạn";

  return (
    <main className="mx-auto w-full max-w-[1100px] space-y-5 px-4 py-5 sm:px-6 sm:py-8">
      <nav aria-label="Vị trí" className="text-[13px]">
        <Link
          href="/elearning/chung-nhan-cua-toi"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Chứng nhận của tôi
        </Link>
      </nav>

      <div className="grid items-start gap-6 min-[961px]:grid-cols-[minmax(0,1fr)_380px] min-[961px]:gap-8">
        {/* Xem trước phôi: tỉ lệ 1491×1055 của phôi mặc định; cỡ chữ theo bề rộng khung (cqw) nên co giãn đúng ở 390 lẫn 1440. */}
        <div className="@container min-w-0">
          <div
            aria-hidden
            className="relative mx-auto aspect-[1491/1055] w-full max-w-[760px] overflow-hidden rounded border border-[color:var(--el-line-strong,#dbd8d3)] bg-white"
          >
            <div className="absolute inset-[2.8%] border-2 border-primary" />
            <div className="absolute inset-x-0 top-[9%] flex flex-col items-center">
              <Image
                src="/brand/logo-satarobo-tron.png"
                alt=""
                width={64}
                height={64}
                className="size-[8%] min-w-6 rounded-full"
              />
            </div>
            <div className="absolute inset-x-[8%] top-[27%] flex flex-col items-center gap-[2.2cqw] text-center">
              <p className="text-[3.4cqw] font-semibold leading-none tracking-wide text-primary-ink">
                CHỨNG NHẬN
              </p>
              <p className="text-[4.5cqw] font-semibold leading-tight text-foreground">
                {mh.studentName}
              </p>
              <p className="text-[3.3cqw] leading-tight text-[color:var(--el-text2)]">
                {mh.courseName}
              </p>
              <p className="mt-[1cqw] font-mono text-[2.5cqw] leading-none text-muted-foreground">
                {mh.certificateCode}
              </p>
            </div>
            <Image
              src={qr}
              alt=""
              width={96}
              height={96}
              unoptimized
              className="absolute bottom-[7%] right-[6%] size-[11%] min-w-8"
            />
          </div>
        </div>

        <article
          aria-label="Chứng nhận"
          className="flex min-w-0 flex-col gap-3.5 rounded-xl border border-border bg-card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="min-w-0 flex-1 text-base font-semibold leading-6 text-foreground">
              {mh.courseName}
            </h1>
            <TrangThaiBadge sac={SAC[mh.trangThai]}>
              {NHAN[mh.trangThai]}
            </TrangThaiBadge>
          </div>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Chứng nhận cấp cho{" "}
            <span className="font-medium text-foreground">
              {mh.studentName}
            </span>
            {mh.studentCode ? ` · ${mh.studentCode}` : ""}
          </p>
          <dl className="flex flex-col gap-3.5">
            <Dong nhan="Cấp ngày" gt={ngayDayDu(kq.cn.issuedAt)} />
            {conHieuLuc || !kq.cn.validUntil ? (
              <Dong nhan="Hết hạn" gt={hetHan} />
            ) : (
              <Dong nhan="Hiệu lực" gt={mh.validityLine} />
            )}
            <Dong nhan="Mã chứng nhận" gt={mh.certificateCode} mono />
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs leading-[18px] text-muted-foreground">
                Kiểm tra
              </dt>
              <dd className="m-0 font-mono text-xs font-medium leading-[18px]">
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noopener"
                  className="rounded text-primary-ink underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {verifyHienThi}
                </a>
              </dd>
            </div>
          </dl>
          <div className="flex items-center gap-3 border-t border-border pt-3.5">
            {/* QR là data URL sinh tại server từ verifyToken — không phải ảnh từ nguồn ngoài nên dùng thẻ img thường là đủ. */}
            <Image
              src={qr}
              alt="Mã QR tra cứu chứng nhận"
              width={96}
              height={96}
              unoptimized
              className="size-16 shrink-0"
            />
            <p className="text-xs leading-[18px] text-muted-foreground">
              Quét mã để mở trang xác minh công khai. Người xem chỉ thấy tên,
              khoá học, số hiệu và tình trạng hiệu lực.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {mh.trangThai === "REVOKED" ? null : (
              <a
                href={`/api/elearning/chung-nhan?id=${kq.cn.id}`}
                target="_blank"
                rel="noopener"
                className={`${NUT_CHINH} h-12 w-full min-[961px]:h-10`}
              >
                <Download className="size-[18px]" aria-hidden />
                Tải PDF
              </a>
            )}
            <SaoChepLienKet url={verifyUrl} />
          </div>
        </article>
      </div>
    </main>
  );
}

function Dong({
  nhan,
  gt,
  mono = false,
}: {
  nhan: string;
  gt: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs leading-[18px] text-muted-foreground">{nhan}</dt>
      <dd
        className={`m-0 ${mono ? "font-mono text-xs font-medium leading-[18px]" : "text-sm font-semibold leading-[22px]"} text-foreground`}
      >
        {gt}
      </dd>
    </div>
  );
}
