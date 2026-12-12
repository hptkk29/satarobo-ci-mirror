/**
 * PS-v3 AUTH — nguyên tử trình bày cho Đăng nhập / Kích hoạt / Quên mật khẩu / Nhận bài DISC (Figma SRD·07, fileKey fChBmnjM8vZX5eDOdBDg8T).
 * CHỈ HIỂN THỊ: không biết signIn, Server Action, mã OTP hay chuyển trang. Biểu mẫu thật (app/(auth)/…/*-form.tsx) giữ nguyên logic và
 * chọn nhánh giao diện bằng prop `bienThe="v3"`. Ô nhập dùng lại lớp `pub-o*` của `ONhap`, nút dùng lại `pub-nut*` của `Nut`.
 */
import { Info, TriangleAlert } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, Ref } from "react";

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

/** Hộp thông báo: `loi` đỏ, `luu-y` vàng, `thong-tin` xanh. Màu lấy từ token, không gõ tay. */
export function ThongBaoXT({
  loai,
  children,
  ...rest
}: { loai: "loi" | "luu-y" | "thong-tin"; children: ReactNode; id?: string; role?: "alert" | "status"; "data-testid"?: string }) {
  const Icon = loai === "thong-tin" ? Info : TriangleAlert;
  return (
    <div {...rest} className={`pub-xt-bao pub-xt-bao--${loai} pub-t-small`}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
