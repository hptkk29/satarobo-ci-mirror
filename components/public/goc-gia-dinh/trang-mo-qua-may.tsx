"use client";

/**
 * Phần chạy Ở TRÌNH DUYỆT của trang mở quà.
 *  - Robot của con và lời dặn lưu hồ sơ: đọc từ kết quả đang nằm trong tab (`sessionStorage`), cùng nguồn món «Hồ sơ Robot» đọc. Máy chủ
 *    không biết gì về con. Không có kết quả, bài chưa đủ kết luận, bốn xu hướng cân bằng, hoặc chưa xu hướng nào tới giữa thang ⇒ Robot
 *    CHUNG, không đoán một Robot cho con. Robot nào được nêu do `lib/disc/chu-theo-diem` quyết (cùng màn kết quả và hồ sơ).
 *  - Khung xem trước: thu nhỏ CHÍNH phần hiển thị của món quà (không phải ảnh vẽ riêng); ảnh hay phần dựng lỗi thì có nút thử lại.
 */
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT, THU_TU_NHOM } from "@/components/public/disc/v2/robot";
import { khoMacDinh, type KhoLuuTru } from "@/components/disc/ban-nhap";
import { docKetQuaMay } from "@/components/disc/may-v2";
import { docTheoDiem } from "@/lib/disc/chu-theo-diem";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";

export type HoSoTrenMay = {
  /** `true` ⇒ món hồ sơ sẽ dựng từ lượt làm bài của con (cùng điều kiện với `HoSoRobotView`). */
  coHoSo: boolean;
  /** Robot được phép nói là của con. Rỗng ⇒ dùng Robot chung. */
  robot: readonly { ma: MaNhom; nhanVat: string }[];
};

export function docHoSoTrenMay(kho: KhoLuuTru | null): HoSoTrenMay {
  const kq = docKetQuaMay(kho);
  const con = kq?.hocSinh;
  if (!kq || !con?.ok) return { coHoSo: false, robot: [] };
  // Kho máy đã cũ hoặc hỏng (thiếu điểm, thiếu xu hướng nổi bật) ⇒ không đoán Robot.
  const canCo = con.loai === "pha" ? 2 : con.loai === "don" ? 1 : 0;
  const hopLe = THU_TU_NHOM.every((m) => typeof con.diem?.[m] === "number") && Array.isArray(con.noiBat) && con.noiBat.length >= canCo && con.noiBat.every((n) => n.ma in ANH_ROBOT);
  if (!hopLe) return { coHoSo: true, robot: [] };
  const neuTen = docTheoDiem(con, kq.nhom).neuTen;
  return { coHoSo: true, robot: neuTen.filter((n) => n.ma in ANH_ROBOT && typeof n.nhanVat === "string").map((n) => ({ ma: n.ma, nhanVat: n.nhanVat })) };
}

/** `undefined` = chưa đọc (lần vẽ ở máy chủ và lần vẽ đầu của trình duyệt phải giống nhau). */
function useHoSoTrenMay(): HoSoTrenMay | undefined {
  const [hoSo, setHoSo] = useState<HoSoTrenMay>();
  useEffect(() => setHoSo(docHoSoTrenMay(khoMacDinh())), []);
  return hoSo;
}

/** Sticker CHÍNH THỨC «Quà» — Robot chung của mọi bộ. */
export function RobotChung() {
  return <img src="/portal/sticker/qua.webp" alt="" width={289} height={420} data-testid="ggd-robot-chung" />;
}

export function DauQuaDisc() {
  const hoSo = useHoSoTrenMay();
  const robot = hoSo?.robot ?? [];
  return (
    <>
      <div className={`ggd-mo-robot${robot.length > 1 ? " hai" : ""}${robot.length > 2 ? " nhieu" : ""}`}>
        {hoSo === undefined ? null : robot.length === 0 ? (
          <RobotChung />
        ) : (
          robot.map((r) => <PubAnh key={r.ma} id={ANH_ROBOT[r.ma]} alt={r.nhanVat} sizes="(max-width: 480px) 40vw, 190px" priority />)
        )}
      </div>
      {robot.length > 0 ? (
        <p className="ggd-mo-cua-con" data-testid="ggd-robot-cua-con">
          <b>{robot.map((r) => r.nhanVat).join(" + ")}</b> từ lượt làm bài của con
        </p>
      ) : null}
    </>
  );
}

/** Nói thật giới hạn lưu của hồ sơ DISC: chỉ còn trong tab đã làm bài. */
export function GhiChuHoSo() {
  const hoSo = useHoSoTrenMay();
  if (!hoSo) return null;
  return hoSo.coHoSo ? (
    <p className="ggd-mo-canh" data-testid="ggd-ho-so-con">
      <b>Kết quả của con chỉ còn trong tab này, đóng tab là mất.</b> Muốn giữ lại, mở hồ sơ rồi in hoặc lưu PDF ngay.
    </p>
  ) : (
    <p className="ggd-mo-canh" data-testid="ggd-ho-so-chung">
      Tab này không có kết quả bài làm của con, nên hồ sơ mở ra là bản giới thiệu chung theo Robot anh chị chọn.{" "}
      <Link href="/disc/bat-dau">Làm bài để có hồ sơ của con</Link>
    </p>
  );
}

type LoiProps = { onLoi: () => void; children: ReactNode };
class BatLoiXemTruoc extends Component<LoiProps, { hong: boolean }> {
  state = { hong: false };
  static getDerivedStateFromError() {
    return { hong: true };
  }
  componentDidCatch() {
    this.props.onLoi();
  }
  render() {
    return this.state.hong ? null : this.props.children;
  }
}

/**
 * Trang giấy thu nhỏ. `rong` = bề rộng dựng thật của nội dung (px); khung co nó lại cho vừa. Nội dung bên trong bị `inert` + `aria-hidden`:
 * chỉ để nhìn, không bấm được, trình đọc màn hình bỏ qua.
 */
export function KhungXemTruoc({ children, rong, nho = false }: { children: ReactNode; rong: number; nho?: boolean }) {
  const khung = useRef<HTMLDivElement>(null);
  const [tyLe, setTyLe] = useState<number>();
  const [loi, setLoi] = useState(false);
  const [lan, setLan] = useState(0);
  // Ảnh dựng sẵn từ máy chủ có thể hỏng TRƯỚC khi React gắn `onError` ⇒ soi lại các ảnh đã tải xong mà rỗng.
  useEffect(() => {
    const hong = Array.from(khung.current?.querySelectorAll("img") ?? []).some((i) => i.complete && i.naturalWidth === 0 && !!i.getAttribute("src"));
    if (hong) setLoi(true);
  }, []);
  useEffect(() => {
    const el = khung.current;
    if (!el) return;
    const do_ = () => el.clientWidth > 0 && setTyLe(el.clientWidth / rong);
    do_();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(do_);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rong]);
  return (
    <div ref={khung} className={`ggd-mo-xem${nho ? " nho" : ""}`} onErrorCapture={() => setLoi(true)}>
      <div key={lan} className="ggd-mo-xem-trong" aria-hidden="true" inert style={{ width: rong, ...(tyLe ? { transform: `scale(${tyLe})` } : { visibility: "hidden" }) }}>
        <BatLoiXemTruoc onLoi={() => setLoi(true)}>{children}</BatLoiXemTruoc>
      </div>
      {loi ? (
        <div className="ggd-mo-xem-loi" role="status">
          {nho ? null : <span>Chưa tải được hình xem trước.</span>}
          <button
            type="button"
            onClick={() => {
              setLoi(false);
              setLan((n) => n + 1);
            }}
          >
            Thử lại
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Xem trước hồ sơ: có kết quả ⇒ đúng trang đầu hồ sơ của con; không có ⇒ bìa bản chung (bốn Robot), không dựng hồ sơ cho ai. */
export function XemTruocHoSo({ children, rong, nho = false }: { children: ReactNode; rong: number; nho?: boolean }) {
  const hoSo = useHoSoTrenMay();
  if (hoSo?.coHoSo) {
    return (
      <KhungXemTruoc rong={rong} nho={nho}>
        {children}
      </KhungXemTruoc>
    );
  }
  return (
    <div className={`ggd-mo-xem ggd-mo-bia${nho ? " nho" : ""}`} aria-hidden="true" data-testid="ggd-bia-ho-so">
      {hoSo ? (
        <>
          <div>
            {THU_TU_NHOM.map((m) => (
              <PubAnh key={m} id={ANH_ROBOT[m]} alt="" sizes="90px" />
            ))}
          </div>
          {nho ? null : <span>Bản giới thiệu chung: chọn Robot khi mở</span>}
        </>
      ) : null}
    </div>
  );
}
