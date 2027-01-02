// app/(elearning)/elearning/layout.tsx — EL-01 PR2: khung khu đào tạo nội bộ
// (e-learning.satarobo.vn). Route group thứ 6 trong cùng app Next.js (QĐ-CDA-01).
//
// GATE BỐN TẦNG, xếp theo thứ tự rẻ → đắt:
//   (1) chưa login                → /login
//   (2) cờ ELEARNING_ENABLED OFF  → về khu hiện tại (staff → admin, PARENT → portal)
//   (3) PARENT-thuần              → portal (đào tạo nội bộ không dành cho phụ huynh)
//   (4) KHÔNG có hồ sơ nhân sự    → trang từ chối có câu chữ rõ (QĐ-CDA-10)
//
// Tầng (1)–(3) trùng với `decideRoute()` ở tầng middleware — cố ý lặp lại
// (defense-in-depth như admin/teacher): middleware chỉ thấy JWT, còn tầng này chạy
// trong RSC nên là chỗ DUY NHẤT chạm được DB.
//
// UI: shadcn thuần — KHÔNG Magic UI / Framer Motion / Recharts (ESLint chặn theo
// khối glob `app/(elearning)/**` thêm ở EL-07).
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasStaffRole } from "@/lib/auth/permissions";
import { checkSessionLiveness } from "@/lib/auth/live-session";
import { isElearningEnabled, isElearningEvalLinkEnabled, isElearningOnlineEnabled } from "@/lib/flags";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { can } from "@/lib/auth/can";
import "./elearning.css";
import { TrangThaiDacBiet } from "./_components/ui/trang-thai-dac-biet";
import { NUT_PHU } from "./_components/ui/dieu-khien";
import { KhungTheoKhu } from "./_components/khung-theo-khu";
import { ElearningThemeRoot } from "./_components/elearning-theme";
import { menuElearning } from "./_components/menu";

export const dynamic = "force-dynamic";

export const metadata = {
  // Nhãn NGƯỜI DÙNG thấy là "Học tập nội bộ" (AC1) — trùng với mục menu họ vừa bấm.
  // "Đào tạo nội bộ" chỉ còn dùng trong tài liệu/tên job CI: nó trùng tên phòng Đào tạo
  // nên người dùng đọc thành "khu của phòng Đào tạo" thay vì "chỗ tôi học".
  title: "Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

export default async function ElearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // 2-phase: cờ OFF → khu chưa mở. Giữ nguyên hành vi hiện tại của mọi người.
  if (!isElearningEnabled()) {
    redirect(hasStaffRole(session.user) ? "/dashboard" : "/portal");
  }

  // QĐ-7: EMP = mọi vai staff. Chỉ PARENT-thuần bị đẩy về portal.
  if (!hasStaffRole(session.user)) redirect("/portal");

  // Phiên còn SỐNG so với DB (SEC-M11). JWT mặc định sống 30 ngày; tài khoản vừa bị khoá,
  // đổi mật khẩu hoặc thu quyền vẫn đi qua `auth()` cho tới khi JWT hết hạn tự nhiên. Admin,
  // teacher và portal đều chặn ở layout; thiếu ở đây là khu duy nhất cho người đã bị đuổi
  // khỏi hệ thống vẫn đọc được bài, báo cáo và tệp đào tạo nội bộ (kiểm toán 23/10/2026).
  const liveness = await checkSessionLiveness(session.user.id, session.user.tokenVersion);
  if (!liveness.live) redirect(`/dang-xuat?reason=${liveness.reason}`);

  // ── Gate hồ sơ nhân sự (QĐ-CDA-10) ────────────────────────────────────────
  // Cỗ máy giao bài nhắm vào `Employee`. Trên prod (đo 20/08/2026) có 24 tài khoản
  // staff nhưng chỉ 14 hồ sơ nhân sự — 9 tài khoản chênh ra sẽ KHÔNG BAO GIỜ được
  // giao bài nhưng vẫn vào được khu: một khu trống với người không có việc gì làm ở
  // đó, và một lỗ hổng đếm khi báo cáo tính mẫu số. QĐ-CDA-10 chốt đường (a): chặn
  // ở cổng, không dựng khái niệm "người học không thuộc tổ chức".
  //
  // ⚠️ `bypass: true` là CÓ CHỦ ĐÍCH và an toàn, không phải đường tắt:
  //   • Đây là tra CHÍNH MÌNH, khoá theo quan hệ 1-1 `userAccount.id` (unique) ⇒
  //     truy vấn này về bản chất chỉ trả về đúng dòng của người đang đăng nhập,
  //     không có đường nào lộ chéo cơ sở.
  //   • Nếu đi `scopedDb` thường thì DÍNH BẪY: `Employee` nằm trong `SCOPED_MODELS`
  //     nhưng KHÔNG nằm trong `NULL_IS_GLOBAL_MODELS`, mà trên prod có 10/14 người
  //     mang `centerId = null` (nhân sự Hội sở — thiết kế đúng, xem
  //     `app/(admin)/admin/nhan-su/actions.ts:220-222`). Người bị scope theo cơ sở
  //     tra hồ sơ của chính mình sẽ nhận `null` và **bị chặn khỏi khu học của mình**.
  const actor = await resolveActor(session.user.id);
  const sdb = scopedDb(actor, { bypass: true });
  const employee = await sdb.employee.findFirst({
    where: {
      userAccount: { id: session.user.id },
      isActive: true,
      status: "ACTIVE",
    },
    select: { id: true, employeeCode: true, jobTitle: true, center: { select: { code: true } } },
  });

  // KHÔNG redirect về /login — tài khoản hợp lệ, chỉ thiếu hồ sơ. Redirect sẽ tạo
  // vòng lặp câm: /login thấy đã đăng nhập nên đẩy ngược lại đây.
  if (!employee) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
        <TrangThaiDacBiet
          cap={1}
          kieu="chan-cua-vao"
          moTa="Tài khoản của bạn chưa được gắn với hồ sơ nhân sự, nên hệ thống chưa biết bạn thuộc phòng ban và cơ sở nào để giao bài học. Báo phòng Nhân sự để được thêm hồ sơ; có hồ sơ rồi, bạn đăng nhập lại là vào được."
          hanhDong={
            <Link href="/" className={NUT_PHU}>
              Về trang chính
            </Link>
          }
        />
      </main>
    );
  }

  // ⚠️ THANH ĐIỀU HƯỚNG — khu này TỪNG KHÔNG CÓ CÁI NÀO.
  //
  // Hệ quả đo được: mọi màn hình đã dựng (chương trình · kho câu hỏi · đề thi ·
  // khung chấm · hai hàng đợi chấm · báo cáo) chỉ tới được bằng cách gõ tay địa chỉ,
  // hoặc qua vài link chéo giữa chính các màn con của chúng. Một module gần đủ mã mà
  // chưa ai đi hết được một vòng nào.
  //
  // ⚠️ Gác theo QUYỀN, không hiện hết cho mọi người: một người học thuần thấy mục
  // "Chấm bài" là thấy một cánh cửa họ mở ra sẽ bị từ chối — và họ sẽ nghĩ mình mất
  // quyền chứ không nghĩ mục đó không dành cho mình.
  const soan = can(actor, "elearning:content:author");
  const cham = can(actor, "elearning:exam:grade");
  const giao = can(actor, "elearning:assignment:create");
  const baoCao = can(actor, "elearning:progress:view-all");
  // F-01 — Quản lý cơ sở chỉ có view-team: một lối vào duy nhất (R1, đã scope theo cơ sở), không thấy R4/R5/R7/Chứng nhận…
  const baoCaoDoi = !baoCao && can(actor, "elearning:progress:view-team");
  const quanLyYeuCau = can(actor, "elearning:requirement:manage");
  const quanLyChuongTrinh = can(actor, "elearning:program:manage");

  // Dựng menu là hàm THUẦN của các boolean trên (`_components/menu.ts`, có test bảng tổ hợp quyền → href).
  // Layout giữ việc HỎI quyền; menu chỉ quyết định VẼ lối vào nào. Không phải cổng bảo vệ — cổng thật là
  // `can()` ở từng trang và từng Server Action.
  const khu = menuElearning({
    soan,
    cham,
    giao,
    baoCao,
    baoCaoDoi,
    quanLyYeuCau,
    quanLyChuongTrinh,
    // EL-21 — mức gắn đánh giá: gác bằng `program:manage` (không mở khoá thứ 18) VÀ cờ riêng
    // `ELEARNING_EVAL_LINK_ENABLED` (mặc định OFF — đặc tả EL-21 mục 7).
    evalLinkBat: isElearningEvalLinkEnabled(),
    // E-learning Online (ADR 0005): cờ riêng + quyền `onl:*` riêng. Cờ OFF ⇒ khu không xuất hiện, route trả 404.
    onlineXem: isElearningOnlineEnabled() && can(actor, "onl:course:view"),
    onlineQuanLy: isElearningOnlineEnabled() && can(actor, "onl:course:manage"),
  });

  return (
    <ElearningThemeRoot>
      <KhungTheoKhu
        userId={session.user.id}
        userName={session.user.name ?? "Tài khoản"}
        nguoi={{ maSo: employee.employeeCode, chucDanh: employee.jobTitle, coSo: employee.center?.code ?? null }}
        // "Phạm vi dữ liệu" ở đáy thanh bên quản trị: suy từ QUYỀN xem tiến độ (toàn hệ / đội), không bịa — không có quyền nào thì không vẽ.
        phamVi={baoCao ? "Toàn hệ thống" : baoCaoDoi ? (employee.center?.code ? `Cơ sở ${employee.center.code}` : "Cơ sở bạn quản lý") : undefined}
        khu={khu}
      >
        {children}
      </KhungTheoKhu>
    </ElearningThemeRoot>
  );
}
