import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * [QDO] LƯỚI cho cổng đơn Online (`lib/finance/quyen-don-online.ts`) — M8 P0-1 + D2 (28/11/2026).
 *
 * Fail-closed: MỌI export (không phải kiểu) của một tệp `"use server"` trong bốn thư mục dưới đây phải (a) gọi một cổng nhận diện được,
 * hoặc (b) nằm trong `NGOAI_LE` kèm mã lý do. Action mới ⇒ đỏ cho tới khi có người phân loại. Lưới KHÔNG dò phép ghi: phần lớn thao tác ghi đi qua lib.
 *
 * HAI LOẠI CỔNG (D2 — «CHẶN, không chỉ gác quyền»):
 *   CHAN  = chức năng Offline bị chặn cứng trên đơn / tiền Online (hoặc từ chối mọi đơn không có cơ sở / mọi yêu cầu hoàn Online);
 *   QUYEN = chỉ gác quyền toàn hệ. Danh sách được GHIM ĐÚNG ở [QDO-5]: thêm một đường «chỉ gác quyền» là quyết định nghiệp vụ, không phải chi tiết mã.
 *
 * GIỚI HẠN — lưới chỉ phủ Server Action của bốn thư mục này. KHÔNG phủ `app/api/**`, thư mục admin khác, cron, hay nơi gọi thẳng lib.
 * Nó chỉ chứng minh «có gọi cổng», không chứng minh cổng đứng đúng chỗ hay kết quả được dùng — việc đó là của `[TTO-*]` / `[MDS-*]` / `[HTO-*]` / `[HTQ-*]` trên Postgres thật.
 */
const GOC = "app/(admin)/admin";
const THU_MUC = ["orders", "payments", "bien-dong-so-du", "hoan-tien"];

type LoaiCong = "CHAN" | "QUYEN";

/** Cổng CHẶN dùng ở mọi tệp. Mỗi hàm bọc (không phải `loiChanDonOnline`) được [QDO-3] kiểm là còn gọi cổng thật ở trong ruột. */
const CONG_CHAN = ["loiChanDonOnline", "loiChanTienOnline", "congDungHoc", "congDuongB", "laHoanDonOnline"];
/** Cổng CHẶN riêng của một tệp (hàm bọc cục bộ, hoặc cổng từ chối mọi đơn không có cơ sở ⇒ đơn Online `centerId NULL` không đi qua được). */
const CONG_THEO_TEP: Record<string, string[]> = {
  "payments/hoa-don/_actions.ts": ["congKeToanDon"],
  "orders/_actions-nguoi-mua.ts": ["batDau", "batDauXuatLien"],
  "orders/_actions.ts": ["congXemPhieuPos"],
  "orders/_qr-actions.ts": ["issueQrForRequestCore", "regenerateQrCore"],
  "orders/_hoc-bong-actions.ts": ["cong"],
  "orders/_pos-sai-ma-actions.ts": ["congSaiMa"],
  "orders/duyet/_actions.ts": ["loadScopedPendingOrder"],
  "bien-dong-so-du/_gan-theo-con.ts": ["congGanVaoDon"],
  "bien-dong-so-du/_pos-sai-ma-actions.ts": ["congKeToanSaiMa"],
};

type Ma =
  | "DOC" // chỉ đọc
  | "KHONG_GHI_DON" // cấu hình / máy ký / agent / tệp lô — không ghi lên một đơn được chỉ định
  | "KHONG_CHAM_ONLINE" // đường ghi không tới được đơn Online
  | "LIB_TU_CHOI_ONLINE"; // lib từ chối — ghim ở [QDO-3]

type NgoaiLe = { ma: Ma; tep: string; ham: string[]; ly: string };
const g = (ma: Ma, tep: string, ham: string[], ly: string): NgoaiLe => ({ ma, tep, ham, ly });

const NGOAI_LE: NgoaiLe[] = [
  // ───────── không tới được đơn Online / đã từ chối ─────────
  g("LIB_TU_CHOI_ONLINE", "hoan-tien/_actions.ts", ["approveRefundAction", "rejectRefundAction"], "approveRefund / rejectRefund"),
  g("KHONG_CHAM_ONLINE", "hoan-tien/_actions.ts", ["taoDeXuatHoanTienAction"], "đi từ ghi danh lớp của cơ sở (SUY)"),
  g("KHONG_CHAM_ONLINE", "orders/_actions.ts", ["recordOrderInstallmentsAction"], "luôn từ chối"),
  g("KHONG_CHAM_ONLINE", "payments/_actions.ts", ["bulkConfirmBackfillPaymentsAction"], "chỉ khoản mang dấu nhập từ sheet (SUY)"),
  g(
    "KHONG_CHAM_ONLINE",
    "payments/hoa-don/chung-tu-ngan-hang/_actions.ts",
    ["danhDauCanChungTuAction", "huyDanhDauChungTuAction", "kyTaiLenChungTuAction", "ghiChungTuDaTaiAction", "kiemTraChungTuAction", "yeuCauBoSungLaiChungTuAction"],
    "hồ sơ chứng từ đòi cơ sở của khoản thu (đo ở danhDauCanChungTu; các hàm còn lại SUY)",
  ),

  // ───────── không ghi lên đơn ─────────
  g("KHONG_GHI_DON", "bien-dong-so-du/_pos-actions.ts", ["batDauNhapPosAction", "nhapLoPosAction", "ketThucNhapPosAction", "dongCanhBaoHuyPosAction"], "nhập lô file thẻ (đòi tầm mọi cơ sở) / đóng cảnh báo — chỉ chạm giao dịch CARD_POS"),
  g("KHONG_GHI_DON", "bien-dong-so-du/pos-agent/_actions.ts", ["taoPosAgentAction", "taoLaiBiMatAgentAction", "doiTrangThaiAgentAction"], "máy trạm POS"),
  g("KHONG_GHI_DON", "payments/hoa-don/canh-bao/_ngoai-le-actions.ts", ["xuLyNgoaiLeAction"], "cảnh báo ngoại lệ hoá đơn (SUY)"),
  g("KHONG_GHI_DON", "payments/hoa-don/cau-hinh/_actions.ts", ["luuCauHinhHoaDonAction"], "cấu hình"),
  g("KHONG_GHI_DON", "payments/hoa-don/cau-hinh/_chinh-sach-actions.ts", ["taoNhapChinhSachAction", "guiDuyetChinhSachAction", "duyetChinhSachAction", "tuChoiChinhSachAction", "hetHieuLucChinhSachAction"], "cấu hình"),
  g("KHONG_GHI_DON", "payments/hoa-don/cau-hinh/_ket-noi-actions.ts", ["luuKetNoiAction", "kiemTraKetNoiAction"], "cấu hình"),
  g("KHONG_GHI_DON", "payments/hoa-don/cau-hinh/_ky-chinh-sach-actions.ts", ["luuHanMucKyAction", "tamDungKyAction", "batLaiKyAction"], "cấu hình"),
  g("KHONG_GHI_DON", "payments/hoa-don/cau-hinh/_ky-usb-actions.ts", ["taoLenhKyUsbAction", "kyLoUsbAction", "huyLenhKyUsbAction", "kiemTraLaiKyUsbAction", "taoMaGhepMayKyAction", "thuHoiMayKyAction"], "máy ký hoá đơn (hoá đơn đòi cơ sở)"),

  // ───────── chỉ đọc ─────────
  g("DOC", "orders/_actions.ts", ["queryOrders", "loadCreateOrderFormData", "timPhuHuynhTheoSdtAction"], "đọc"),
  g("DOC", "orders/_pham-vi-actions.ts", ["xemTruocGiaPhamViAction"], "xem trước giá"),
  g("DOC", "payments/_actions.ts", ["queryPayments", "revealPaymentsPii", "loadPaymentMethodOptions", "loadOrderOptions", "khoanBiBoAction"], "đọc"),
  g("DOC", "payments/hoa-don/chung-tu-ngan-hang/_actions.ts", ["timKhoanTheoMaDonAction"], "tìm khoản"),
  g("DOC", "bien-dong-so-du/_actions.ts", ["timDonDeGan"], "tìm đơn — đã loại đơn Online ([MDS-08])"),
];

/** ĐÚNG những đường chỉ GÁC QUYỀN trên đơn Online — xem đầu tệp. `confirmPaymentAction` sinh biên nhận Online (chờ Owner xác nhận); ba đường còn lại không chạm tiền. */
const CHI_GAC_QUYEN = [
  "orders/_actions.ts#luuThongTinHoaDonAction",
  "orders/_actions.ts#sendManualOrderEmailAction",
  "orders/_actions.ts#updateOrderNoteAction",
  "payments/_actions.ts#confirmPaymentAction",
];

const phanTich = (ten: string, ma: string) => ts.createSourceFile(ten, ma, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const laServer = (sf: ts.SourceFile) => {
  const dau = sf.statements[0];
  return !!dau && ts.isExpressionStatement(dau) && ts.isStringLiteral(dau.expression) && dau.expression.text === "use server";
};
const coExport = (n: ts.Node) => ts.canHaveModifiers(n) && !!ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

/** Mọi export chạy được. Dạng lạ (re-export, default, class…) vẫn được trả ra bằng một tên ⇒ không phân loại thì đỏ. */
function exportCuaTep(sf: ts.SourceFile): { ten: string; than: ts.Node }[] {
  const ra: { ten: string; than: ts.Node }[] = [];
  for (const s of sf.statements) {
    if (ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)) continue;
    if (ts.isExportDeclaration(s)) {
      if (!s.isTypeOnly) ra.push({ ten: s.getText(sf), than: s });
    } else if (ts.isExportAssignment(s)) {
      ra.push({ ten: "default", than: s });
    } else if (!coExport(s)) {
      continue;
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) ra.push({ ten: d.name.getText(sf), than: d });
    } else {
      ra.push({ ten: (s as ts.FunctionDeclaration).name?.text ?? s.getText(sf).slice(0, 60), than: s });
    }
  }
  return ra;
}

function loiGoi(than: ts.Node): ts.CallExpression[] {
  const ra: ts.CallExpression[] = [];
  const di = (n: ts.Node) => {
    if (ts.isCallExpression(n)) ra.push(n);
    ts.forEachChild(n, di);
  };
  di(than);
  return ra;
}

/** Loại cổng của một export; `CHAN` thắng khi gọi cả hai. `loadScopedPayment` đọc theo luật truyền vào (đối số thứ ba). */
function loaiCong(than: ts.Node, congThem: string[] = []): LoaiCong | null {
  let ra: LoaiCong | null = null;
  for (const c of loiGoi(than)) {
    const ten = ts.isIdentifier(c.expression) ? c.expression.text : "";
    if (CONG_CHAN.includes(ten) || congThem.includes(ten)) return "CHAN";
    if (ten === "loiQuyenDonOnline") ra = "QUYEN";
    if (ten === "loadScopedPayment") {
      const luat = c.arguments[2];
      if (luat && ts.isIdentifier(luat) && luat.text === "ONLINE_CHAN") return "CHAN";
      if (luat && ts.isIdentifier(luat) && luat.text === "ONLINE_XAC_NHAN") ra = "QUYEN";
    }
  }
  return ra;
}

function thanHam(tepTuGoc: string, ten: string): ts.FunctionDeclaration {
  const sf = phanTich(tepTuGoc, readFileSync(path.join(process.cwd(), tepTuGoc), "utf8"));
  const ham = sf.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === ten);
  if (!ham) throw new Error(`Không thấy hàm ${ten} trong ${tepTuGoc}`);
  return ham;
}
const goiTen = (than: ts.Node, ten: string) => loiGoi(than).some((c) => ts.isIdentifier(c.expression) && c.expression.text === ten);

function quet() {
  const tepServer: string[] = [];
  const hanhDong: { khoa: string; cong: LoaiCong | null }[] = [];
  for (const thuMuc of THU_MUC) {
    for (const tuong of readdirSync(path.join(process.cwd(), GOC, thuMuc), { recursive: true, encoding: "utf8" })) {
      const tep = `${thuMuc}/${tuong.replaceAll("\\", "/")}`;
      if (!/\.tsx?$/.test(tep) || /\.(test|spec)\.tsx?$/.test(tep)) continue;
      const sf = phanTich(tep, readFileSync(path.join(process.cwd(), GOC, tep), "utf8"));
      if (!laServer(sf)) continue;
      tepServer.push(tep);
      for (const e of exportCuaTep(sf)) hanhDong.push({ khoa: `${tep}#${e.ten}`, cong: loaiCong(e.than, CONG_THEO_TEP[tep]) });
    }
  }
  return { tepServer, hanhDong };
}

describe("[QDO] lưới cổng đơn Online", () => {
  const { tepServer, hanhDong } = quet();
  const khoaNgoaiLe = NGOAI_LE.flatMap((n) => n.ham.map((h) => `${n.tep}#${h}`));

  it("[QDO-0] bộ quét thấy tệp thật (không xanh vì quét rỗng)", () => {
    expect(tepServer).toEqual(expect.arrayContaining(["orders/_actions.ts", "payments/_actions.ts", "bien-dong-so-du/_gan-theo-con.ts", "hoan-tien/_actions.ts", "orders/[id]/chuyen-doi/_actions.ts"]));
    expect(hanhDong.length).toBeGreaterThan(120);
  });

  it("[QDO-1] mọi Server Action đều có cổng nhận diện được hoặc đã được phân loại", () => {
    expect(hanhDong.filter((h) => !h.cong && !khoaNgoaiLe.includes(h.khoa)).map((h) => h.khoa)).toEqual([]);
  });

  it("[QDO-2] danh sách ngoại lệ không mục thừa, không trùng, không mục nào đã có cổng", () => {
    const co = new Map(hanhDong.map((h) => [h.khoa, h.cong]));
    expect(khoaNgoaiLe.filter((k) => !co.has(k))).toEqual([]);
    expect(khoaNgoaiLe.filter((k) => co.get(k) != null)).toEqual([]);
    expect(khoaNgoaiLe.filter((k, i) => khoaNgoaiLe.indexOf(k) !== i)).toEqual([]);
  });

  it("[QDO-3] các hàm được tính là cổng vẫn thật sự chặn", () => {
    for (const [tep, ham] of [
      ["orders/_actions.ts", "congDungHoc"],
      ["orders/_actions.ts", "congDuongB"],
      ["orders/_actions.ts", "congXemPhieuPos"],
      ["orders/_hoc-bong-actions.ts", "cong"],
      ["orders/_pos-sai-ma-actions.ts", "congSaiMa"],
      ["orders/duyet/_actions.ts", "loadScopedPendingOrder"],
      ["bien-dong-so-du/_gan-theo-con.ts", "congGanVaoDon"],
      ["bien-dong-so-du/_pos-sai-ma-actions.ts", "congKeToanSaiMa"],
    ] as const) {
      const khoa = `${tep}#${ham}`;
      expect({ khoa, goi: goiTen(thanHam(`${GOC}/${tep}`, ham), "loiChanDonOnline") }).toEqual({ khoa, goi: true });
    }
    // `congDuongB` chặn MỌI khoá: không còn rẽ nhánh theo `quyen` quanh cổng.
    expect(thanHam(`${GOC}/orders/_actions.ts`, "congDuongB").getText()).toContain("const loiOnline = loiChanDonOnline(order.type);");
    for (const ham of ["issueQrForRequestCore", "regenerateQrCore"]) expect(goiTen(thanHam(`${GOC}/orders/_qr-core.ts`, ham), "loiChanDonOnline")).toBe(true);
    const khoanThu = readFileSync(path.join(process.cwd(), GOC, "payments/_actions.ts"), "utf8");
    expect(goiTen(thanHam(`${GOC}/payments/_actions.ts`, "loadScopedPayment"), "congDonOnline")).toBe(true);
    expect(khoanThu).toContain("const ONLINE_CHAN = (loaiDon: string | null | undefined) => loiChanDonOnline(loaiDon);");
    expect(khoanThu).toContain('const ONLINE_XAC_NHAN = (loaiDon: string | null | undefined, a: Actor) => loiQuyenDonOnline(loaiDon, a, "payments:confirm");');
    for (const ten of ["approveRefund", "rejectRefund"]) expect(goiTen(thanHam("lib/finance/refund.ts", ten), "laHoanDonOnline")).toBe(true);
    expect(thanHam(`${GOC}/payments/hoa-don/_actions.ts`, "congKeToanDon").getText()).toContain("!order.centerId");
    expect(thanHam(`${GOC}/orders/_actions-nguoi-mua.ts`, "batDau").getText()).toContain("!order?.centerId");
    expect(goiTen(thanHam(`${GOC}/orders/_actions-nguoi-mua.ts`, "batDauXuatLien"), "batDau")).toBe(true);
  });

  it("[QDO-4] bộ dò: chữ trong chú thích không phải cổng; phân đúng CHAN / QUYEN; export lạ không lọt", () => {
    const sf = phanTich(
      "x.ts",
      `"use server";
      export async function a() { /* loiChanDonOnline( */ return "congDungHoc("; }
      export async function b() { return congDuongB(id, "payments:record"); }
      export async function c() { return loadScopedPayment(u, id, ONLINE_XAC_NHAN); }
      export async function c2() { return loadScopedPayment(u, id, ONLINE_CHAN); }
      export async function c3() { return loadScopedPayment(u, id, () => null); }
      export const d = async () => loiQuyenDonOnline("ONLINE", actor, "orders:manage");
      export const d2 = async () => loiQuyenDonOnline(t, actor, "orders:manage") ?? loiChanDonOnline(t);
      export { e } from "./khac";`,
    );
    expect(laServer(sf)).toBe(true);
    expect(exportCuaTep(sf).map((e) => [e.ten, loaiCong(e.than)])).toEqual([
      ["a", null],
      ["b", "CHAN"],
      ["c", "QUYEN"],
      ["c2", "CHAN"],
      ["c3", null],
      ["d", "QUYEN"],
      ["d2", "CHAN"],
      ['export { e } from "./khac";', null],
    ]);
  });

  it("[QDO-5] đường «chỉ gác quyền» trên đơn Online được ghim ĐÚNG danh sách — mọi cổng còn lại là chặn cứng", () => {
    expect(hanhDong.filter((h) => h.cong === "QUYEN").map((h) => h.khoa).sort()).toEqual([...CHI_GAC_QUYEN].sort());
  });
});
