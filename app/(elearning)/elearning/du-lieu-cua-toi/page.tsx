import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { getPolicyAcceptance } from "@/lib/elearning/policy-acceptance";
import Link from "next/link";
import { Info, ShieldCheck } from "lucide-react";
import { dongTongThoiGian, moTaDaDocXem } from "@/lib/elearning/du-lieu-pure";
import { AppealFlag } from "./_components/appeal-flag";
import { TieuDeTrang as PageHeader } from "@/app/(elearning)/elearning/_components/ui/tieu-de-trang";
import { EmptyState } from "@/components/admin/ui/states";
import { Khoi, TrangQuanTri } from "../_components/ui/trang";
import { DanhSachDuLieu, type CotDuLieu } from "../_components/ui/danh-sach-du-lieu";

/**
 * EL-04 — "DỮ LIỆU CỦA TÔI".
 *
 * Chiều ĐỐI TRỌNG của chiều thu thập: hệ thống đo nhịp học thì người học phải xem
 * được nó giữ gì về mình. Bật cơ chế thu mà chưa có chỗ này là bật đúng NỬA nghĩa
 * vụ — và nửa còn lại mới là phần ba văn bản pháp lý yêu cầu.
 *
 * ⚠️ Trang này CHỈ đọc dữ liệu của CHÍNH CHỦ THỂ. Không có tham số nào nhận id
 * người khác; thêm `?userId=` cũng không đổi kết quả, vì mọi truy vấn khoá theo
 * `session.user.id`. Đây cũng là ngoại lệ CÓ TÊN của ngưỡng ẩn danh `n < 5`:
 * người ta luôn được xem đủ chi tiết về mình, kể cả khi phòng ban họ có 1 người.
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dữ liệu của tôi | Sata Robo",
  robots: { index: false, follow: false },
};

function Muc({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Khoi tieuDe={title}>
      <div className="text-sm text-muted-foreground">{children}</div>
    </Khoi>
  );
}

const ngayNgan = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(d).replace(/-/g, "/") : "";

const gio = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(d)
    : "—";

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) {
    return (
      <TrangQuanTri rong="hep">
        <EmptyState title="Chưa đăng nhập" description="Đăng nhập rồi mở lại trang này." />
      </TrangQuanTri>
    );
  }
  const userId = session.user.id;
  const actor = await resolveActor(userId);
  const db = scopedDb(actor);

  const policy = await getPolicyAcceptance(userId);

  // Mọi truy vấn dưới đây khoá theo `userId` của phiên. Không nhận tham số nào.
  const [soLuot, tienDo, soPhien, cacCo] = await Promise.all([
    db.trnEnrollment.count({ where: { userId } }),
    // KHÔNG cắt `take`: trang này hứa "toàn bộ những gì hệ thống ghi nhận", nên âm
    // thầm chỉ hiện 50 dòng gần nhất là nói sai — và nói sai ở đúng trang thực thi quyền
    // của chủ thể dữ liệu. Phân trang ở client thay vì cắt ở server.
    db.trnLessonProgress.findMany({
      where: { userId },
      orderBy: { lastActivityAt: "desc" },
      select: {
        id: true,
        readSeconds: true,
        scrollMaxPct: true,
        status: true,
        verifiedAt: true,
        lastActivityAt: true,
        coveredSec: true,
        lesson: { select: { title: true, kind: true, durationSec: true, module: { select: { course: { select: { title: true } } } } } },
      },
    }),
    db.trnVideoSession.count({ where: { userId } }),
    // EL-13 — cờ nghi ngờ CỦA CHÍNH NGƯỜI NÀY. Đặt ở đây chứ không ở một trang
    // quản trị riêng: người bị gắn cờ phải thấy nó ở chỗ họ đã được chỉ tới để
    // xem "hệ thống ghi nhận gì về tôi". Giấu trong một màn khác là để họ phát
    // hiện khi cửa sổ khiếu nại đã đóng.
    db.trnWatchFlag.findMany({
      where: { userId },
      orderBy: { openedAt: "desc" },
      select: {
        id: true,
        ruleCode: true,
        status: true,
        openedAt: true,
        appealDeadline: true,
        evidenceJson: true,
        appealNote: true,
        decisionNote: true,
      },
    }),
  ]);

  const tong = dongTongThoiGian(tienDo.map((p) => ({ kind: p.lesson.kind, readSeconds: p.readSeconds, coveredSec: p.coveredSec })));
  type DongTienDo = (typeof tienDo)[number];
  const cotTienDo: CotDuLieu<DongTienDo>[] = [
    {
      id: "bai",
      nhan: "Bài",
      dienThoai: "tieu-de",
      hien: (p) => (
        <span className="block min-w-0">
          <span className="block font-semibold text-foreground">{p.lesson.title}</span>
          {p.verifiedAt ? <span className="block text-xs text-muted-foreground">Hoàn thành {gio(p.verifiedAt)}</span> : null}
        </span>
      ),
    },
    { id: "khoa", nhan: "Khoá", dienThoai: "thong-tin", hien: (p) => p.lesson.module.course.title },
    {
      id: "da-doc-xem",
      nhan: "Đã đọc / xem",
      dienThoai: "thong-tin",
      hien: (p) => (
        <span className="tabular-nums">
          {moTaDaDocXem({
            kind: p.lesson.kind,
            durationSec: p.lesson.durationSec,
            coveredSec: p.coveredSec,
            readSeconds: p.readSeconds,
            scrollMaxPct: p.scrollMaxPct,
          })}
        </span>
      ),
    },
    { id: "gan-nhat", nhan: "Gần nhất", dienThoai: "thong-tin", hien: (p) => gio(p.lastActivityAt) },
  ];

  return (
    <TrangQuanTri rong="hep">
      <p className="text-xs text-muted-foreground">Dữ liệu của tôi</p>
      <PageHeader
        title="Dữ liệu của tôi"
        subtitle="Toàn bộ những gì khu đào tạo nội bộ ghi nhận về việc học của bạn."
      />

      <section aria-label="Chính sách theo dõi học tập" className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-ink">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Chính sách theo dõi học tập</p>
          <p className="text-xs text-muted-foreground">
            Bản đang hiệu lực: <strong className="text-foreground">{policy.currentVersion}</strong>
            {" · "}
            <Link
              href="/elearning/du-lieu-cua-toi/chinh-sach"
              className="rounded font-medium text-primary-ink underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {policy.accepted ? "Xem chính sách" : "Xem và xác nhận"}
            </Link>
          </p>
          {policy.acceptedVersion && !policy.accepted ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Bạn đã xác nhận bản <strong>{policy.acceptedVersion}</strong> lúc {gio(policy.acceptedAt)}, nhưng bản đó không còn hiệu lực. Cần xác nhận lại bản mới trước khi học tiếp.
            </p>
          ) : null}
        </div>
        {policy.accepted ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-state-success-soft px-2.5 py-1 text-xs font-medium text-state-success-ink">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-state-success-ink" />
            Đã xác nhận {ngayNgan(policy.acceptedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-state-warning-soft px-2.5 py-1 text-xs font-medium text-state-warning-ink">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-state-warning-ink" />
            Cần xác nhận
          </span>
        )}
      </section>

      <Muc title="Hệ thống ghi nhận những gì">
        <ul className="list-inside list-disc space-y-1.5 text-foreground">
          <li>Số giây bạn ở lại trang bài học, và phần trăm bài đã cuộn qua.</li>
          <li>Thời điểm hoạt động gần nhất trên mỗi bài.</li>
          <li>Với bài video: các đoạn đã xem, số lần tua, và câu hỏi chèn giữa bài.</li>
          <li>
            Dấu vân kỹ thuật của phiên xem — <strong>không</strong> lưu địa chỉ IP đầy đủ, chỉ lưu bản băm và tiền tố mạng.
          </li>
        </ul>
        <p className="mt-3 flex gap-2 rounded-lg bg-state-info-soft px-3 py-2.5 text-[13px] text-state-info-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Dữ liệu đo hành vi (đoạn xem, đếm tua) bị <strong>xoá sau 90 ngày</strong>. Chứng từ hoàn thành thì giữ dài để làm bằng chứng đào tạo.
          </span>
        </p>
      </Muc>

      {cacCo.length > 0 ? (
        <Muc title="Ghi nhận bất thường và đường khiếu nại">
          <p className="mb-3">
            Hệ thống ghi nhận {cacCo.length} lần số liệu học của bạn nằm ngoài
            khoảng bình thường. Đây là <strong>ghi nhận máy</strong>, chưa phải kết
            luận — bạn có quyền nói lại, và số liệu làm căn cứ hiện ngay bên dưới.
          </p>
          <div className="space-y-3">
            {cacCo.map((c) => (
              <AppealFlag
                key={c.id}
                flagId={c.id}
                ruleCode={c.ruleCode}
                status={c.status}
                openedAt={gio(c.openedAt)}
                appealDeadline={gio(c.appealDeadline)}
                conNgay={Math.max(
                  0,
                  Math.ceil(
                    (c.appealDeadline.getTime() - Date.now()) / 86_400_000,
                  ),
                )}
                evidence={(c.evidenceJson ?? {}) as Record<string, number>}
                appealNote={c.appealNote}
                decisionNote={c.decisionNote}
              />
            ))}
          </div>
        </Muc>
      ) : null}

      <Muc title="Tiến độ từng bài">
        {tienDo.length === 0 ? (
          <p>Chưa có bài nào được ghi nhận.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-muted-foreground">
              {soLuot} lượt ghi danh · {tienDo.length} bài có ghi nhận tiến độ · {soPhien} phiên xem video còn lưu.
            </p>
            {tong ? <p className="mb-3 text-foreground">{tong}</p> : null}
            <div className="-mx-4 -mb-4">
              <DanhSachDuLieu
                hang={tienDo}
                khoa={(p) => p.id}
                cot={cotTienDo}
                nhomMau={(p) => (p.status === "DONE" ? "da-duyet" : p.status === "IN_PROGRESS" ? "on" : "chua-bat-dau")}
                nhanTrangThai={(p) => (p.status === "DONE" ? "Đã xong" : p.status === "IN_PROGRESS" ? "Đang học" : "Chưa học")}
                tenDonVi="bài"
                nhanDanhSach="Tiến độ từng bài"
              />
            </div>
          </>
        )}
      </Muc>

      <Muc title="Yêu cầu về dữ liệu của bạn">
        <p>
          Muốn xin bản sao, đính chính một bản ghi, hoặc rút lại đồng ý theo dõi:
          liên hệ phòng Đào tạo. Rút đồng ý thì hệ thống <strong>ngừng thu nhịp
          học ngay</strong>, và nghĩa vụ học chuyển sang hình thức khác (điểm danh
          trực tiếp / xác nhận của quản lý trực tiếp) chứ <strong>không tự huỷ</strong>.
        </p>
      </Muc>
    </TrangQuanTri>
  );
}
