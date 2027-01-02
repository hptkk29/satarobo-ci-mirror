"use client";

/**
 * Món «Hồ sơ Robot» trên trang quà CÔNG KHAI.
 *
 * Hotfix P0 02/12 (Owner, quyết định D1): Public Site KHÔNG dựng hồ sơ DISC đầy đủ và KHÔNG xuất báo cáo (không In/PDF, không tải ảnh hồ sơ).
 * Hồ sơ riêng của con chỉ đến qua liên kết bảo mật trong email (`/disc/xem#token`). Trang này:
 *  · không đọc kết quả trong tab (sessionStorage), không đọc phiên hồ sơ `sr_disc_hs` của máy chủ;
 *  · nói thật đường nhận hồ sơ đầy đủ, và cho đọc bản giới thiệu CHUNG của từng Robot ngay trên màn hình (không phải của con, không tải về).
 */
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { KetQuaCongKhai, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { HoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { trangGioiThieuChung, type Khoi, type TrangHoSo } from "@/lib/goc-gia-dinh/qua/disc-ho-so";
import { MAU_NHOM } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { DongViet, TrangDisc } from "./trang";

const NEN_DEU = "#f4f1f8";

const DS = ({ ds }: { ds: readonly string[] }) => (
  <ul>
    {ds.map((c) => (
      <li key={c}>{c}</li>
    ))}
  </ul>
);

/** Bản giới thiệu chung không có biểu đồ điểm (không phải kết quả của ai) ⇒ khối «bieu» không vẽ. */
function MotKhoi({ x }: { x: Khoi }) {
  switch (x.k) {
    case "bia":
      return (
        <div className="dq-bia" style={{ background: x.ma.length === 4 ? NEN_DEU : MAU_NHOM[x.ma[0]!].nen }}>
          <div className={`dq-bia-anh${x.ma.length === 1 ? " mot" : ""}`}>
            {x.ma.map((m) => (
              <PubAnh key={m} id={ANH_ROBOT[m]} alt="" sizes="150px" loading="eager" />
            ))}
          </div>
          <div>
            <h2>{x.tieuDe}</h2>
            <p>
              <strong>{x.phu}</strong>
            </p>
          </div>
        </div>
      );
    case "h2":
      return <h2>{x.chu}</h2>;
    case "h3":
      return <h3>{x.chu}</h3>;
    case "doan":
      return (
        <p>
          {x.dam ? <strong>{x.dam} </strong> : null}
          {x.chu}
        </p>
      );
    case "nho":
      return <p className="dq-nhe">{x.chu}</p>;
    case "rao":
      return (
        <p className="dq-rao">
          {x.dam ? <strong>{x.dam} </strong> : null}
          {x.chu}
        </p>
      );
    case "bieu":
      return null;
    case "cot":
      return (
        <div className="dq-hai-cot">
          {[x.trai, x.phai].map((c) => (
            <section key={c.tieuDe} className="dq-o">
              <h3>{c.tieuDe}</h3>
              <DS ds={c.muc} />
            </section>
          ))}
        </div>
      );
    case "nhom":
      return (
        <section className="dq-o">
          <div className="dq-nhom-dau">
            <PubAnh id={ANH_ROBOT[x.ma]} alt="" sizes="60px" loading="eager" />
            <h3>{x.tieuDe}</h3>
          </div>
          {x.doan.map((d) => (
            <p key={d}>{d}</p>
          ))}
        </section>
      );
    case "noiBat":
      return (
        <div className="dq-noi-bat">
          <h3>{x.tieuDe}</h3>
          <p>{x.chu}</p>
        </div>
      );
    case "viet":
      return <DongViet nhan={x.nhan} so={x.so} />;
    case "oViet":
      return <div className="dq-o-viet">{x.chu}</div>;
  }
}

function CacTrang({ trang, mon }: { trang: readonly TrangHoSo[]; mon: string }) {
  return (
    <>
      {trang.map((t, i) => (
        <TrangDisc key={i} mon={mon} so={i + 1} tong={trang.length} lop={t.gon ? "dq-gon" : ""} testId={t.dau === "chung" ? "disc-ho-so-chung" : undefined}>
          {t.khoi.map((x, j) => (
            <MotKhoi key={j} x={x} />
          ))}
        </TrangDisc>
      ))}
    </>
  );
}

function ChonRobot({ chung, chon, onChon }: { chung: readonly HoSoRobotChung[]; chon: MaNhom | null; onChon: (m: MaNhom) => void }) {
  return (
    <>
      <p>Chọn một Robot để đọc bản giới thiệu chung (không phải hồ sơ riêng của con):</p>
      <div className={`${LOP_GGD2} dv2-chon-ro`} role="group" aria-label="Chọn Robot">
        {chung.map((x) => (
          <button key={x.ma} type="button" className="g2-small-sb dv2-chip" aria-pressed={chon === x.ma} onClick={() => onChon(x.ma)}>
            {x.nhanVat}
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * Giữ export cho nơi gọi cũ (trang mở quà, W4) — hotfix P0 02/12: giá trị BỊ BỎ QUA, trang công khai không dựng hồ sơ đầy đủ từ máy chủ.
 * W4 gỡ lời gọi ở `app/(public)/goc-gia-dinh/qua/[nguon]/[mon]/page.tsx`.
 */
export function KetQuaMayChuProvider({ children }: { ketQua: KetQuaCongKhai | null; children: ReactNode }) {
  return <>{children}</>;
}

/** Lời nhận hồ sơ riêng của con trên Public Site: qua liên kết bảo mật trong email. Cổng PH truyền `loiNhan` riêng (hồ sơ nằm trong tài khoản). */
export function LoiNhanHoSoQuaEmail() {
  return (
    <>
      <p>
        <strong>Hồ sơ Robot đầy đủ của con được gửi qua liên kết bảo mật trong email.</strong> Ba mẹ làm khảo sát rồi để lại email ở màn hoàn thành;
        liên kết trong thư mở đúng hồ sơ của lượt làm bài đó. Trang quà không tải hay in hồ sơ.
      </p>
      <p>
        <Link href="/disc/bat-dau">Làm khảo sát và nhận hồ sơ qua email</Link>
      </p>
    </>
  );
}

/**
 * HF6 W1: `loiNhan` (tuỳ chọn) thay khối lời nhận hồ sơ — mặc định là lời của Public Site (qua email). Phần chọn Robot + bản giới thiệu CHUNG
 * giữ nguyên ở mọi nơi dùng: thuần props, không đọc cookie, không đọc kết quả của ai.
 */
export function HoSoRobotView({ chung, loiNhan }: { chung: readonly HoSoRobotChung[]; loiNhan?: ReactNode }) {
  const [chon, setChon] = useState<MaNhom | null>(null);
  const r = chung.find((x) => x.ma === chon);
  return (
    <>
      <div className="dnote vi" role="status" style={{ display: "block" }} data-testid="disc-ho-so-qua-email">
        {loiNhan ?? <LoiNhanHoSoQuaEmail />}
        <ChonRobot chung={chung} chon={chon} onChon={setChon} />
      </div>
      {r ? <CacTrang trang={trangGioiThieuChung(r)} mon="Giới thiệu chung về một Robot" /> : null}
    </>
  );
}
