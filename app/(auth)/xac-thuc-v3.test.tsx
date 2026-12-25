// @vitest-environment jsdom
/**
 * [XT-V3] PS-v3 AUTH — biểu mẫu `bienThe="v3"` chạy ĐÚNG luồng V2 (cùng signIn/getSession/Server Action, cùng tham số, cùng thông báo lỗi)
 * và KHÔNG còn lớp / style V2 trong DOM. Dữ liệu GIẢ, không DB/mạng. Bản mặc định (V2) do `xac-thuc-v2.golden.test.tsx` canh.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const M = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signIn: vi.fn(),
  getSession: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
  guiKichHoat: vi.fn(async (_s: string) => ({ ok: true, cooldownSec: 60 }) as { ok: boolean; error?: string; cooldownSec?: number }),
  kichHoat: vi.fn(async (_i: Record<string, unknown>) => ({ ok: true }) as { ok: boolean; error?: string }),
  guiQuen: vi.fn(async (_s: string) => ({ ok: true, cooldownSec: 60 }) as { ok: boolean; error?: string; cooldownSec?: number }),
  datLai: vi.fn(async (_i: Record<string, unknown>) => ({ ok: true }) as { ok: boolean; error?: string }),
  guiDisc: vi.fn(async (_s: string) => ({ ok: true, cooldownSec: 60 }) as { ok: boolean; error?: string; cooldownSec?: number }),
  nhanDisc: vi.fn(async (_i: Record<string, unknown>) => ({ ok: false, error: "Không nhận được bài với thông tin này." }) as { ok: boolean; error?: string; canDangNhap?: boolean }),
}));
let tim = new URLSearchParams();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: M.push, refresh: M.refresh }), useSearchParams: () => tim }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: (p: any) => <span data-src={p.src} />,
}));
vi.mock("sonner", () => ({ toast: M.toast }));
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => M.signIn(...a), getSession: (...a: unknown[]) => M.getSession(...a) }));
vi.mock("./kich-hoat/_actions", () => ({ requestActivationOtp: M.guiKichHoat, activateAccount: M.kichHoat }));
// HF6 W4 — action PH tự đăng ký (?dang-ky=1) giả để test giao diện không kéo DB/next-auth.
vi.mock("./kich-hoat/dang-ky-actions", () => ({
  requestRegisterOtp: vi.fn(async () => ({ ok: true, cooldownSec: 60 })),
  registerParentAccount: vi.fn(async () => ({ ok: true })),
}));
vi.mock("./quen-mat-khau/_actions", () => ({ requestPasswordResetOtp: M.guiQuen, resetPassword: M.datLai }));
vi.mock("./kich-hoat/nhan-disc-actions", () => ({ requestDiscClaimOtp: M.guiDisc, claimDiscResult: M.nhanDisc }));
const doiMk = vi.hoisted(() => vi.fn(async (_a: Record<string, unknown>) => ({ ok: false, error: "Mật khẩu quá yếu" }) as { ok: boolean; error?: string }));
vi.mock("./doi-mat-khau/_actions", () => ({ changeOwnPasswordAction: doiMk }));

import { LoginForm } from "./login/login-form";
import { ActivateForm } from "./kich-hoat/activate-form";
import { NhanDiscForm } from "./kich-hoat/nhan-disc-form";
import { ResetForm } from "./quen-mat-khau/reset-form";
import { ChangePasswordForm } from "./doi-mat-khau/change-form";
import { BuocProvider, ThanhBuoc } from "@/components/public/xac-thuc/buoc-xac-thuc";

beforeEach(() => {
  tim = new URLSearchParams();
  Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} } });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** Chờ transition của Server Action (nút «Đang …») kết thúc: trong lúc đó nút bị khoá. */
const hetCho = (c: HTMLElement) => waitFor(() => expect(c.textContent).not.toMatch(/Đang (gửi|kích hoạt|đặt lại|kiểm tra)/));

/** Lớp / style của giao diện V2 — bản V3 không được dính. */
const LOP_V2 = ["fld", "inp", "btn", "btn-acc", "pw", "meter", "otp", "otp1", "linkbtn", "stepper", "st", "bar", "success", "burst", "grad", "tag", "dtag", "dalert", "hint", "mono"];
function sachV2(c: HTMLElement) {
  const lop = new Set<string>();
  c.querySelectorAll("[class]").forEach((e) => e.classList.forEach((l) => lop.add(l)));
  expect([...lop].filter((l) => LOP_V2.includes(l)), "lớp V2 lọt vào V3").toEqual([]);
  expect(c.querySelectorAll("[style]").length, "style nội tuyến lọt vào V3").toBe(0);
  expect(c.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|var\(--(muted|text|accT)\)/);
}

function dienLogin() {
  fireEvent.change(document.getElementById("identifier")!, { target: { value: "gv@satarobo.vn" } });
  fireEvent.change(document.getElementById("password")!, { target: { value: "matkhau123" } });
  fireEvent.click(screen.getByRole("button", { name: /Đăng nhập/ }));
}

describe("[XT-V3-01] LoginForm bienThe=v3: cùng luồng signIn/getSession với V2", () => {
  it("[XT-V3-01a] sạch lớp V2; ô tắt tự viết hoa/sửa; nhãn đúng; chỉ có liên kết quên mật khẩu + kích hoạt (không Google/Passkey/Đăng ký); ô «Ghi nhớ» mặc định TÍCH", () => {
    const { container } = render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    sachV2(container);
    for (const id of ["identifier", "password"]) {
      const el = document.getElementById(id)!;
      expect(el.getAttribute("autocapitalize"), id).toBe("none");
      expect(el.getAttribute("autocorrect"), id).toBe("off");
      expect(el.getAttribute("spellcheck"), id).toBe("false");
    }
    expect(screen.getByLabelText("Số điện thoại hoặc email")).toBe(document.getElementById("identifier"));
    expect(screen.getByLabelText("Mật khẩu")).toBe(document.getElementById("password"));
    expect(screen.getByText("Quên mật khẩu?").getAttribute("href")).toBe("/quen-mat-khau");
    expect(screen.getByText("Kích hoạt tài khoản").getAttribute("href")).toBe("/kich-hoat");
    expect(container.textContent).not.toMatch(/Google|Passkey|Đăng ký/);
    // Owner 24/12 «Làm thật»: ô thật, mặc định TÍCH (giữ hành vi 30 ngày cho trang dùng chung với nhân sự); ô ẩn báo server biểu mẫu CÓ ô.
    const ghiNho = screen.getByLabelText("Ghi nhớ đăng nhập trên thiết bị này") as HTMLInputElement;
    expect(ghiNho.type).toBe("checkbox");
    expect(ghiNho.name).toBe("ghiNho");
    expect(ghiNho.value).toBe("1");
    expect(ghiNho.checked).toBe(true);
    expect((container.querySelector('input[type="hidden"][name="coChonGhiNho"]') as HTMLInputElement | null)?.value).toBe("1");
  });

  it("[XT-V3-01b] signIn OK + có phiên ⇒ chuyển trang, callbackUrl ngoài bị chặn", async () => {
    M.signIn.mockResolvedValue({ error: undefined, ok: true });
    M.getSession.mockResolvedValue({ user: { id: "u1" } });
    // Server (`dichSauDangNhap`) đã làm sạch URL ngoài ⇒ "/"; biểu mẫu chỉ đẩy đúng giá trị nhận được, không bao giờ tới evil.example.
    render(<LoginForm bienThe="v3" callbackUrl="/" reason={null} loiBanDau="" />);
    dienLogin();
    await waitFor(() => expect(M.push).toHaveBeenCalledWith("/"));
    expect(M.push).not.toHaveBeenCalledWith(expect.stringContaining("evil"));
    // Ô «Ghi nhớ» mặc định TÍCH ⇒ gửi kèm cả hai cờ (server: không phiên tạm = 30 ngày như cũ).
    expect(M.signIn).toHaveBeenCalledWith("credentials", { identifier: "gv@satarobo.vn", password: "matkhau123", coChonGhiNho: "1", ghiNho: "1", redirect: false });
  });

  it("[XT-V3-01g] BỎ tích «Ghi nhớ» ⇒ signIn nhận coChonGhiNho=1, ghiNho rỗng (server cấp phiên tạm)", async () => {
    M.signIn.mockResolvedValue({ error: undefined, ok: true });
    M.getSession.mockResolvedValue({ user: { id: "u1" } });
    render(<LoginForm bienThe="v3" callbackUrl="/" reason={null} loiBanDau="" />);
    fireEvent.click(screen.getByLabelText("Ghi nhớ đăng nhập trên thiết bị này"));
    dienLogin();
    await waitFor(() => expect(M.signIn).toHaveBeenCalled());
    expect(M.signIn).toHaveBeenCalledWith("credentials", { identifier: "gv@satarobo.vn", password: "matkhau123", coChonGhiNho: "1", ghiNho: "", redirect: false });
  });

  it("[XT-V3-01c] signIn OK nhưng KHÔNG có phiên ⇒ không chuyển trang, báo lỗi phiên", async () => {
    M.signIn.mockResolvedValue({ error: undefined, ok: true });
    M.getSession.mockResolvedValue(null);
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    dienLogin();
    await waitFor(() => expect(screen.getByText(/Không tạo được phiên/)).toBeTruthy());
    expect(M.push).not.toHaveBeenCalled();
  });

  it("[XT-V3-01d] signIn ném lỗi ⇒ báo mạng, nút hết kẹt; sai thông tin ⇒ câu cũ và không gọi getSession", async () => {
    M.signIn.mockRejectedValueOnce(new Error("network"));
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    dienLogin();
    await waitFor(() => expect(screen.getByText(/Không kết nối được/)).toBeTruthy());
    expect((screen.getByRole("button", { name: /Đăng nhập/ }) as HTMLButtonElement).disabled).toBe(false);
    M.signIn.mockResolvedValueOnce({ error: "CredentialsSignin", code: "credentials" });
    fireEvent.click(screen.getByRole("button", { name: /Đăng nhập/ }));
    await waitFor(() => expect(screen.getByText(/mật khẩu chưa đúng/)).toBeTruthy());
    expect(M.getSession).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
  });

  it("[XT-V3-01e] ?reason= hiện đúng hai cảnh báo phiên", () => {
    const a = render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason="session-invalidated" loiBanDau="" />);
    expect(screen.getByRole("alert").textContent).toContain("Phiên đăng nhập đã hết hạn");
    a.unmount();
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason="session-disabled" loiBanDau="" />);
    expect(screen.getByRole("alert").textContent).toContain("Tài khoản đã bị vô hiệu hoá");
  });

  it("[XT-V3-01f] nút con mắt đổi type và nhãn «Hiện/Ẩn ký tự» (không chứa «mật khẩu» để getByLabel(\"Mật khẩu\") không khớp)", () => {
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    const o = document.getElementById("password") as HTMLInputElement;
    expect(o.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Hiện ký tự" }));
    expect(o.type).toBe("text");
    expect(screen.getByRole("button", { name: "Ẩn ký tự" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("[XT-V3-06] a11y: lỗi gắn đúng ô (aria-invalid + aria-describedby → phần tử báo lỗi có id)", () => {
  const loiCua = (id: string) => {
    const o = document.getElementById(id)!;
    const ref = o.getAttribute("aria-describedby");
    return { invalid: o.getAttribute("aria-invalid"), ref, hop: ref ? document.getElementById(ref) : null };
  };

  const nhap = (idf: string, v: string) => fireEvent.change(document.getElementById(idf)!, { target: { value: v } });
  const bam = () => fireEvent.click(screen.getByRole("button", { name: /Đăng nhập/ }));
  const sach = (id: string) => expect(loiCua(id), id).toMatchObject({ invalid: null, ref: null });

  it("[XT-V3-06a] đăng nhập: chưa lỗi ⇒ không có aria lỗi; CHỈ ô định danh sai ⇒ chỉ ô đó aria-invalid + describedby → lỗi của chính nó, ô mật khẩu hợp lệ không bị đánh dấu", async () => {
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    sach("identifier");
    sach("password");
    nhap("identifier", "khong-phai-sdt-hay-email");
    nhap("password", "matkhau123");
    bam();
    await waitFor(() => expect(document.getElementById("identifier-loi")).toBeTruthy());
    const l = loiCua("identifier");
    expect(l.invalid).toBe("true");
    expect(l.ref).toBe("identifier-loi");
    expect(l.hop?.getAttribute("role")).toBe("alert");
    expect(l.hop?.textContent).toMatch(/không hợp lệ/);
    sach("password");
    expect(M.signIn).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")).toHaveLength(1); // không còn thông báo chung trùng lặp
  });

  it("[XT-V3-06b] CHỈ ô mật khẩu sai (quá ngắn) ⇒ chỉ ô mật khẩu aria-invalid + describedby → #password-loi; ô định danh hợp lệ không bị đánh dấu; sửa lại rồi gửi ⇒ gỡ hết", async () => {
    M.signIn.mockResolvedValue({ error: undefined, ok: true });
    M.getSession.mockResolvedValue({ user: { id: "u1" } });
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    nhap("identifier", "gv@satarobo.vn");
    nhap("password", "ngan");
    bam();
    await waitFor(() => expect(document.getElementById("password-loi")).toBeTruthy());
    const l = loiCua("password");
    expect(l.invalid).toBe("true");
    expect(l.ref).toBe("password-loi");
    expect(l.hop?.getAttribute("role")).toBe("alert");
    expect(l.hop?.textContent).toMatch(/tối thiểu 8 ký tự/);
    sach("identifier");
    expect(M.signIn).not.toHaveBeenCalled();
    nhap("password", "matkhau123");
    bam();
    await waitFor(() => expect(M.push).toHaveBeenCalled());
    sach("identifier");
    sach("password");
    expect(document.getElementById("password-loi")).toBeNull();
  });

  it("[XT-V3-06b2] cả hai ô trống ⇒ MỖI ô trỏ tới lỗi của chính nó (hai id khác nhau)", async () => {
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
    bam();
    await waitFor(() => expect(document.getElementById("password-loi")).toBeTruthy());
    expect(loiCua("identifier").ref).toBe("identifier-loi");
    expect(loiCua("password").ref).toBe("password-loi");
    expect(loiCua("identifier").hop?.textContent).toMatch(/Nhập số điện thoại hoặc email/);
  });

  it("[XT-V3-06b3] lỗi mạng / không có phiên / sai thông tin ⇒ thông báo CHUNG cấp form (role=alert), KHÔNG ô nào aria-invalid hay describedby", async () => {
    const hop = [
      () => M.signIn.mockRejectedValueOnce(new Error("network")),
      () => {
        M.signIn.mockResolvedValueOnce({ error: undefined, ok: true });
        M.getSession.mockResolvedValueOnce(null);
      },
      () => M.signIn.mockResolvedValueOnce({ error: "CredentialsSignin", code: "credentials" }),
    ];
    for (const datLoi of hop) {
      cleanup();
      vi.clearAllMocks();
      datLoi();
      render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="" />);
      dienLogin();
      await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(1));
      expect(screen.getByRole("alert").textContent!.length).toBeGreaterThan(5);
      sach("identifier");
      sach("password");
      expect(document.getElementById("identifier-loi")).toBeNull();
      expect(document.getElementById("password-loi")).toBeNull();
    }
  });

  it("[XT-V3-06c] kích hoạt: nhập lại mật khẩu lệch ⇒ ô nhập lại aria-invalid + describedby → alert; khớp lại ⇒ gỡ; ô mật khẩu đầu không bị đánh dấu", async () => {
    const { container } = render(<ActivateForm bienThe="v3" />);
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã kích hoạt" }));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    fireEvent.change(document.getElementById("kh-mk1")!, { target: { value: "matkhau-gia-1" } });
    expect(loiCua("kh-mk2")).toMatchObject({ invalid: null, ref: null });
    fireEvent.change(document.getElementById("kh-mk2")!, { target: { value: "khac" } });
    const l = loiCua("kh-mk2");
    expect(l.invalid).toBe("true");
    expect(l.ref).toBe("kh-mk2-loi");
    expect(l.hop?.getAttribute("role")).toBe("alert");
    expect(l.hop?.textContent).toContain("Hai lần nhập chưa giống nhau");
    expect(loiCua("kh-mk1")).toMatchObject({ invalid: null, ref: null });
    fireEvent.change(document.getElementById("kh-mk2")!, { target: { value: "matkhau-gia-1" } });
    expect(loiCua("kh-mk2")).toMatchObject({ invalid: null, ref: null });
  });
});

describe("[XT-V3-02] ActivateForm bienThe=v3: cùng Server Action, cùng tham số", () => {
  it("[XT-V3-02a] bước 1 → 2 → xong; chỉ gửi mã khi đã tích chính sách; kích hoạt gửi {identifier, code, password}", async () => {
    const { container } = render(<ActivateForm bienThe="v3" />);
    sachV2(container);
    const gui = screen.getByRole("button", { name: "Gửi mã kích hoạt" }) as HTMLButtonElement;
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
    expect(gui.disabled).toBe(true);
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    expect(gui.disabled).toBe(false);
    fireEvent.click(gui);
    await waitFor(() => expect(M.guiKichHoat).toHaveBeenCalledWith("0905123456"));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    sachV2(container);
    fireEvent.change(screen.getByLabelText(/Mã kích hoạt \(6 số/), { target: { value: "123456" } });
    fireEvent.change(document.getElementById("kh-mk1")!, { target: { value: "matkhau-gia-1" } });
    const nut = screen.getByRole("button", { name: "Kích hoạt tài khoản" }) as HTMLButtonElement;
    expect(nut.disabled).toBe(true); // chưa nhập lại mật khẩu
    fireEvent.change(document.getElementById("kh-mk2")!, { target: { value: "khac-nhau" } });
    expect(screen.getByRole("alert").textContent).toContain("Hai lần nhập chưa giống nhau");
    expect(nut.disabled).toBe(true);
    fireEvent.change(document.getElementById("kh-mk2")!, { target: { value: "matkhau-gia-1" } });
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    await waitFor(() => expect(M.kichHoat).toHaveBeenCalledWith({ identifier: "0905123456", code: "123456", password: "matkhau-gia-1" }));
    await waitFor(() => expect(screen.getByText("Đã sẵn sàng")).toBeTruthy());
    expect(screen.getByRole("status").textContent).toContain("Kích hoạt thành công");
    fireEvent.click(screen.getByRole("button", { name: "Đến trang đăng nhập" }));
    expect(M.push).toHaveBeenCalledWith("/login");
  });

  it("[XT-V3-02b] «Đổi số» quay về bước 1 và xoá mã/mật khẩu", async () => {
    const { container } = render(<ActivateForm bienThe="v3" />);
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã kích hoạt" }));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    fireEvent.click(screen.getByRole("button", { name: "Đổi số" }));
    expect(container.querySelector(".pub-xt-otp")).toBeNull();
    expect(screen.getByRole("button", { name: "Gửi mã kích hoạt" })).toBeTruthy();
  });

  it("[XT-V3-02c] máy chủ từ chối gửi mã ⇒ toast lỗi, ở lại bước 1", async () => {
    M.guiKichHoat.mockResolvedValueOnce({ ok: false, error: "Gửi quá nhiều lần" });
    const { container } = render(<ActivateForm bienThe="v3" />);
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: "0905123456" } });
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã kích hoạt" }));
    await waitFor(() => expect(M.toast.error).toHaveBeenCalledWith("Gửi quá nhiều lần"));
    expect(container.querySelector(".pub-xt-otp")).toBeNull();
  });
});

describe("[XT-V3-03] ResetForm bienThe=v3: cùng Server Action, cùng tham số", () => {
  it("[XT-V3-03a] gửi mã → nhập mã + mật khẩu mới → đặt lại gửi {identifier, code, password}", async () => {
    const { container } = render(<ResetForm bienThe="v3" />);
    sachV2(container);
    fireEvent.change(document.getElementById("qm-id")!, { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đặt lại" }));
    await waitFor(() => expect(M.guiQuen).toHaveBeenCalledWith("0905123456"));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    sachV2(container);
    const nut = screen.getByRole("button", { name: "Đổi mật khẩu" }) as HTMLButtonElement;
    expect(nut.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Mã xác minh \(6 số/), { target: { value: "654321" } });
    fireEvent.change(document.getElementById("qm-mk")!, { target: { value: "matkhau-moi-1" } });
    expect(nut.disabled).toBe(true); // Tài khoản PH Đợt 1: chưa nhập lại mật khẩu
    fireEvent.change(document.getElementById("qm-mk2")!, { target: { value: "khac-nhau" } });
    expect(screen.getByRole("alert").textContent).toContain("Hai lần nhập chưa giống nhau");
    expect(nut.disabled).toBe(true);
    fireEvent.change(document.getElementById("qm-mk2")!, { target: { value: "matkhau-moi-1" } });
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    await waitFor(() => expect(M.datLai).toHaveBeenCalledWith({ identifier: "0905123456", code: "654321", password: "matkhau-moi-1" }));
    await waitFor(() => expect(screen.getByText("Đổi mật khẩu thành công!")).toBeTruthy());
  });

  it("[XT-V3-03b] «← Đổi tài khoản» quay về bước 1", async () => {
    const { container } = render(<ResetForm bienThe="v3" />);
    fireEvent.change(document.getElementById("qm-id")!, { target: { value: "0905123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đặt lại" }));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    fireEvent.click(screen.getByRole("button", { name: "← Đổi tài khoản" }));
    expect(container.querySelector(".pub-xt-otp")).toBeNull();
    expect(screen.getByRole("button", { name: "Gửi mã đặt lại" })).toBeTruthy();
  });
});

describe("[XT-V3-04] NhanDiscForm bienThe=v3 (nhánh ?disc=1): cùng Server Action, cùng tham số", () => {
  async function toiBuocNhan() {
    const r = render(<NhanDiscForm bienThe="v3" />);
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0905000111" } });
    fireEvent.change(screen.getByLabelText(/Mã nhận bài/), { target: { value: "ABCDE-23456" } });
    fireEvent.change(screen.getByLabelText(/Năm sinh của con/), { target: { value: "2015" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));
    await waitFor(() => expect(screen.getByLabelText(/Mã xác minh 6 chữ số/)).toBeTruthy());
    await hetCho(r.container);
    return r;
  }

  it("[XT-V3-04a] ô năm sinh bắt buộc, chỉ nhận chữ số tối đa 4 ký tự, có lời giải thích; gợi ý đăng nhập trỏ /login", () => {
    const { container } = render(<NhanDiscForm bienThe="v3" />);
    sachV2(container);
    const o = screen.getByLabelText(/Năm sinh của con/) as HTMLInputElement;
    expect(o.required).toBe(true);
    expect(o.maxLength).toBe(4);
    fireEvent.change(o, { target: { value: "20a1b5" } });
    expect(o.value).toBe("2015");
    expect(screen.getByText(/Nhập sai nhiều lần, bài sẽ bị khoá/)).toBeTruthy();
    expect(screen.getByText("đăng nhập").getAttribute("href")).toBe("/login");
  });

  it("[XT-V3-04b] gửi mã chỉ kèm SĐT; nhận bài gửi đủ SĐT · OTP · mã · NĂM SINH · mật khẩu · đồng ý tiếp thị", async () => {
    const { container } = await toiBuocNhan();
    sachV2(container);
    expect(M.guiDisc).toHaveBeenCalledWith("0905000111");
    expect(container.querySelector('[data-testid="disc-xacminh-huong-dan"]')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Mã xác minh 6 chữ số/), { target: { value: "123456" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "matkhau-gia-1" } });
    fireEvent.change(screen.getByLabelText("Nhập lại mật khẩu"), { target: { value: "matkhau-gia-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Nhận kết quả" }));
    await waitFor(() => expect(M.nhanDisc).toHaveBeenCalledTimes(1));
    expect(M.nhanDisc.mock.calls[0]![0]).toEqual({ soDienThoai: "0905000111", otp: "123456", maNhan: "ABCDE-23456", namSinhCon: "2015", matKhau: "matkhau-gia-1", dongYTiepThi: false });
    await waitFor(() => expect(container.querySelector('[data-testid="disc-nhan-loi"]')?.textContent).toContain("Không nhận được bài với thông tin này."));
  });

  it("[XT-V3-04c] mật khẩu ngắn / lệch ⇒ báo tại chỗ và KHÔNG gọi máy chủ", async () => {
    await toiBuocNhan();
    fireEvent.change(screen.getByLabelText(/Mã xác minh 6 chữ số/), { target: { value: "123456" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "ngan" } });
    fireEvent.click(screen.getByRole("button", { name: "Nhận kết quả" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("tối thiểu 8 ký tự"));
    expect(M.nhanDisc).not.toHaveBeenCalled();
  });

  it("[XT-V3-04d] «Đổi số điện thoại» quay về bước nhập (giữ data-testid cho e2e)", async () => {
    const { container } = await toiBuocNhan();
    fireEvent.click(container.querySelector('[data-testid="disc-doi-so"]')!);
    expect(screen.queryByLabelText(/Mã xác minh 6 chữ số/)).toBeNull();
  });

  it("[XT-V3-04e] máy chủ báo số đã có tài khoản ⇒ màn «Số này đã có tài khoản» có nút Đăng nhập", async () => {
    M.nhanDisc.mockResolvedValueOnce({ ok: false, canDangNhap: true });
    await toiBuocNhan();
    fireEvent.change(screen.getByLabelText(/Mã xác minh 6 chữ số/), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Nhận kết quả" }));
    await waitFor(() => expect(screen.getByText("Số này đã có tài khoản")).toBeTruthy());
    expect(screen.getAllByText("Đăng nhập").some((e) => e.getAttribute("href") === "/login")).toBe(true);
  });
});

describe("[XT-V3-05] ThanhBuoc bienThe=v3", () => {
  it("[XT-V3-05a] ba mục, bước hiện tại đánh dấu, sạch lớp V2", () => {
    const { container } = render(
      <BuocProvider>
        <ThanhBuoc bienThe="v3" ten="Các bước" nhan={["Thông tin", "Kích hoạt", "Hoàn tất"]} />
      </BuocProvider>,
    );
    sachV2(container);
    expect(container.querySelectorAll(".pub-xt-buoc-muc").length).toBe(3);
    expect(container.querySelector(".pub-xt-buoc-muc--nay")?.textContent).toBe("1. Thông tin");
    expect(screen.getByLabelText("Các bước")).toBeTruthy();
  });
});

describe("[XT-V3-TK1] Tài khoản PH Đợt 1 — chữ Figma, không lối Google, «Chưa thấy mã?» không lộ định danh", () => {
  it("[a] đăng nhập: cờ PH tự đăng ký BẬT ⇒ «Đăng ký phụ huynh» mang đích; TẮT ⇒ không có; luôn «Trung tâm đã tạo tài khoản? Kích hoạt tài khoản»", () => {
    const { container } = render(<LoginForm bienThe="v3" callbackUrl="/portal" reason={null} loiBanDau="" callbackGoc="/portal/qua-tang" mangDichSangKichHoat />);
    const a = container.querySelector('[data-testid="dn-sang-dang-ky"] a') as HTMLAnchorElement;
    expect(a.textContent).toBe("Đăng ký phụ huynh");
    expect(a.getAttribute("href")).toBe("/kich-hoat?dang-ky=1&callbackUrl=%2Fportal%2Fqua-tang");
    expect(container.textContent).toContain("Trung tâm đã tạo tài khoản?");
    cleanup();
    const b = render(<LoginForm bienThe="v3" callbackUrl="/portal" reason={null} loiBanDau="" />);
    expect(b.container.querySelector('[data-testid="dn-sang-dang-ky"]')).toBeNull();
  });

  it("[b] lỗi sai thông tin hiện trong hộp «Chưa đăng nhập được» (một role=alert)", () => {
    render(<LoginForm bienThe="v3" callbackUrl="/dashboard" reason={null} loiBanDau="Số điện thoại, email hoặc mật khẩu chưa đúng." />);
    const hop = screen.getByRole("alert");
    expect(hop.textContent).toContain("Chưa đăng nhập được");
    expect(hop.textContent).toContain("mật khẩu chưa đúng");
  });

  it("[c] không màn V3 nào còn chữ Google / «hoặc dùng số điện thoại»; «Ghi nhớ» CHỈ ở màn đăng nhập", async () => {
    const man = [
      <LoginForm key="dn" bienThe="v3" callbackUrl="/" reason={null} loiBanDau="Số điện thoại, email hoặc mật khẩu chưa đúng." mangDichSangKichHoat />,
      <ActivateForm key="kh" bienThe="v3" cheDo="kich-hoat" />,
      <ActivateForm key="dk" bienThe="v3" cheDo="dang-ky" />,
      <ResetForm key="qm" bienThe="v3" coMaTaiQuay />,
      <ChangePasswordForm key="dm" bienThe="phu-huynh" v3 />,
    ];
    for (const el of man) {
      const { container } = render(el);
      expect(container.textContent).not.toMatch(/Google|hoặc dùng số điện thoại|hoặc điền thông tin/);
      if (el.key !== "dn") expect(container.textContent, String(el.key)).not.toMatch(/Ghi nhớ/);
      cleanup();
    }
  });

  async function denBuocMa(dinhDanh: string, cooldownSec: number) {
    M.guiKichHoat.mockResolvedValueOnce({ ok: true, cooldownSec });
    const { container } = render(<ActivateForm bienThe="v3" />);
    fireEvent.change(document.getElementById("kh-id")!, { target: { value: dinhDanh } });
    fireEvent.click(container.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã kích hoạt" }));
    await waitFor(() => expect(container.querySelector(".pub-xt-otp")).toBeTruthy());
    await hetCho(container);
    return container;
  }

  it("[d] đang đếm ngược ⇒ hộp «Hệ thống luôn báo đã gửi mã»; hết đếm ⇒ hộp «Chưa thấy mã?» + nút Gửi lại mã", async () => {
    let c = await denBuocMa("0905123456", 60);
    expect(c.querySelector('[data-testid="hop-da-gui-ma"]')?.textContent).toContain("Hệ thống luôn báo đã gửi mã");
    expect(c.querySelector('[data-testid="hop-chua-thay-ma"]')).toBeNull();
    cleanup();
    c = await denBuocMa("0905123456", 0);
    expect(c.querySelector('[data-testid="hop-chua-thay-ma"]')?.textContent).toContain("Chưa thấy mã?");
    expect(screen.getByRole("button", { name: "Gửi lại mã" })).toBeTruthy();
  });

  it("[e] chống dò: hộp «Chưa thấy mã?» GIỐNG HỆT nhau cho SĐT và email khác nhau (không nói có tài khoản, không nói kênh đã gửi)", async () => {
    const hop = async (d: string) => {
      const c = await denBuocMa(d, 0);
      const t = c.querySelector('[data-testid="hop-chua-thay-ma"]')!.textContent;
      cleanup();
      return t;
    };
    const a = await hop("0905123456");
    const b = await hop("me.be@example.com");
    expect(a).toBe(b);
    expect(a).not.toMatch(/không tồn tại|chưa có tài khoản|đã gửi qua Zalo tới|đã gửi qua email tới/);
  });

  it("[f] /doi-mat-khau PH V3: hai ô phải khớp và ≥ 8 ký tự mới bấm được; lỗi máy chủ hiện trong hộp; gọi đúng action", async () => {
    render(<ChangePasswordForm bienThe="phu-huynh" v3 dich="/portal/gia-dinh" />);
    const nut = screen.getByRole("button", { name: "Lưu và tiếp tục" }) as HTMLButtonElement;
    expect(nut.disabled).toBe(true);
    fireEvent.change(document.getElementById("dm-moi")!, { target: { value: "matkhau-moi-1" } });
    fireEvent.change(document.getElementById("dm-lai")!, { target: { value: "khac" } });
    expect(screen.getByRole("alert").textContent).toContain("Hai lần nhập chưa giống nhau");
    expect(nut.disabled).toBe(true);
    fireEvent.change(document.getElementById("dm-lai")!, { target: { value: "matkhau-moi-1" } });
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    await waitFor(() => expect(doiMk).toHaveBeenCalledWith({ newPassword: "matkhau-moi-1", confirmPassword: "matkhau-moi-1" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Mật khẩu quá yếu"));
  });
});
