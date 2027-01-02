/**
 * PS-v3 AUTH — nguyên tử trình bày cho Đăng nhập / Kích hoạt / Quên mật khẩu / Nhận bài DISC (Figma SRD·07, fileKey fChBmnjM8vZX5eDOdBDg8T).
 * CHỈ HIỂN THỊ: không biết signIn, Server Action, mã OTP hay chuyển trang. Biểu mẫu thật (app/(auth)/…/*-form.tsx) giữ nguyên logic và
 * chọn nhánh giao diện bằng prop `bienThe="v3"`. Ô nhập dùng lại lớp `pub-o*` của `ONhap`, nút dùng lại `pub-nut*` của `Nut`.
 */
import { Check, Info, TriangleAlert } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, Ref } from "react";
import { SATA_ROBO_PHONE } from "@/lib/locations";

type TruongProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style" | "id"> & {
  id: string;
  nhan: ReactNode;
  /** `ma` = mã nhận bài: viết hoa, giãn chữ. */
  dang?: "ma";
  goiY?: ReactNode;
  loi?: string;
  /** Id của phần tử báo lỗi nằm NGOÀI ô (lỗi chung của cả biểu mẫu): ô được đánh dấu `aria-invalid` và `aria-describedby` trỏ tới đó. */
  loiId?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Ô nhập có nhãn LUÔN hiện phía trên (Figma «SR/Input»). */
export function TruongXT({ id, nhan, dang, goiY, loi, loiId, ref, ...rest }: TruongProps) {
  const idPhu = loi ? `${id}-loi` : loiId ? loiId : goiY ? `${id}-goi-y` : undefined;
  return (
    <div className="pub-o">
      <label htmlFor={id} className="pub-o-nhan pub-t-label">
        {nhan}
      </label>
      <input
        {...rest}
        ref={ref}
        id={id}
        className={dang ? "pub-o-dieu-khien pub-t-body pub-xt-ma" : "pub-o-dieu-khien pub-t-body"}
        aria-invalid={loi || loiId ? true : undefined}
        aria-describedby={idPhu}
      />
      {loi ? (
        <p id={idPhu} role="alert" className="pub-o-loi pub-t-caption">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>{loi}</span>
        </p>
      ) : goiY ? (
        <p id={idPhu} className="pub-o-goi-y pub-t-caption">
          {goiY}
        </p>
      ) : null}
    </div>
  );
}

/** Nút chính (cam, bo tròn, rộng hết thẻ). Giữ nguyên `type`/`disabled`/`onClick` do biểu mẫu truyền. */
export function NutXT({ children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style">) {
  return (
    <button {...rest} className="pub-nut pub-nut--chinh pub-xt-nut">
      {children}
    </button>
  );
}

/** Nút trông như liên kết gạch chân (Gửi lại mã, Đổi số…). */
export function NutLienKetXT({ children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style" | "type">) {
  return (
    <button {...rest} type="button" className="pub-xt-lk pub-t-small-sb">
      {children}
    </button>
  );
}

/** Hộp thông báo: `loi` đỏ, `luu-y` vàng, `thong-tin` xanh dương, `thanh-cong` xanh lá. Màu lấy từ token, không gõ tay. */
export function ThongBaoXT({
  loai,
  children,
  ...rest
}: { loai: "loi" | "luu-y" | "thong-tin" | "thanh-cong"; children: ReactNode; id?: string; role?: "alert" | "status"; "data-testid"?: string }) {
  const Icon = loai === "thong-tin" ? Info : loai === "thanh-cong" ? Check : TriangleAlert;
  return (
    <div {...rest} className={`pub-xt-bao pub-xt-bao--${loai} pub-t-small`}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/**
 * Hai hộp dưới ô mã 6 số (Figma Tài khoản V2 «Nhập mã» / «Không nhận được mã»): đang đếm ngược ⇒ hộp xanh «Hệ thống luôn báo đã gửi mã»
 * (câu `ghiChu` riêng của từng luồng); hết đếm ngược ⇒ hộp vàng «Chưa thấy mã?».
 * CHỐNG DÒ TÀI KHOẢN: chữ giống hệt nhau cho MỌI định danh — không nói số/email này có tài khoản hay không, không nói mã đã đi kênh nào.
 */
export function HopMaXT({ dangDemNguoc, ghiChu }: { dangDemNguoc: boolean; ghiChu: ReactNode }) {
  if (dangDemNguoc) {
    return (
      <ThongBaoXT loai="thong-tin" data-testid="hop-da-gui-ma">
        <b>Hệ thống luôn báo đã gửi mã</b>
        <p>{ghiChu}</p>
      </ThongBaoXT>
    );
  }
  return (
    <ThongBaoXT loai="luu-y" data-testid="hop-chua-thay-ma">
      <b>Chưa thấy mã?</b>
      <p>
        Mã gửi qua Zalo hoặc email và có thể đến chậm vài phút. Kiểm tra Zalo và hộp thư (cả thư rác), rồi bấm Gửi lại mã. Vẫn chưa thấy, ba mẹ gọi <a href={`tel:${SATA_ROBO_PHONE.tho}`}>{SATA_ROBO_PHONE.hien}</a> để trung tâm hỗ trợ.
      </p>
    </ThongBaoXT>
  );
}
