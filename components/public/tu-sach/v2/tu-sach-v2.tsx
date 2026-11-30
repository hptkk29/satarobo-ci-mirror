"use client";
/**
 * Trang «Tủ sách» bản V2 (cờ `GOC_GIA_DINH_V2_ENABLED`): hai khu «Tìm sách» và «Kho khám phá SataRobo», mỗi lúc chỉ hiện một khu.
 * `#kham-pha` trên URL mở thẳng khu khám phá. Cổng tải ebook dùng CHUNG cấu hình với bản đang chạy.
 */
import { useEffect, useRef, useState } from "react";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { CAU_HINH_CONG_TU_SACH } from "../tu-sach-trang";
import { useTuSachVm } from "../vm";
import { KhoKhamPha } from "./kho-kham-pha";
import { KhoTimSach } from "./kho-tim-sach";
import { LoiVaoChoiThu } from "./loi-vao-choi-thu";

type Khu = "tim-sach" | "kham-pha";

function NoiDung({ boQua }: { boQua: BoQua | null }) {
  const vm = useTuSachVm();
  const [khu, setKhu] = useState<Khu>("tim-sach");
  // Khu khám phá giữ nguyên trong DOM sau lần mở đầu để không mất bài đang xếp khi chuyển qua lại.
  const [daMoKhamPha, setDaMoKhamPha] = useState(false);

  const chon = (k: Khu) => {
    setKhu(k);
    if (k === "kham-pha") setDaMoKhamPha(true);
    window.history.replaceState(null, "", k === "kham-pha" ? "#kham-pha" : window.location.pathname + window.location.search);
  };

  /** Vào từ thẻ mời chơi: cần đưa tới đâu sau khi khu khám phá đã dựng. */
  const canToi = useRef<"ban-choi" | "dau-khu" | null>(null);
  const moKhamPhaToi = (dich: "ban-choi" | "dau-khu") => {
    canToi.current = dich;
    chon("kham-pha");
  };
  useEffect(() => {
    const dich = canToi.current;
    if (khu !== "kham-pha" || !dich) return;
    canToi.current = null;
    const tieuDe = document.getElementById("tsv-game");
    // Tiêu điểm theo người dùng bàn phím / trình đọc màn hình: nút họ vừa bấm đã biến khỏi màn.
    tieuDe?.focus({ preventScroll: true });
    const toi = dich === "ban-choi" ? document.querySelector("#tsv-khu-kham-pha .tc") : tieuDe;
    toi?.scrollIntoView?.({ block: "start" });
  }, [khu]);

  useEffect(() => {
    ghiSuKien("family_feature_view", { tinhNang: "tu-sach" });
    if (window.location.hash === "#kham-pha") {
      setKhu("kham-pha");
      setDaMoKhamPha(true);
    }
  }, []);

  const loi: readonly (readonly [Khu, string, string])[] = [
    ["tim-sach", "Tìm sách", `${EBOOKS.length} ebook · ${SGK.length} sách giáo khoa`],
    ["kham-pha", "Kho khám phá SataRobo", `Chơi Robot ${MAN_CHOI.length} màn · câu đố`],
  ];

  return (
    <div className="tsv">
      <header className="wrap tsv-dau">
        <nav className="crumb" aria-label="Breadcrumb">
          <a href="/">Trang chủ</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Tủ sách gia đình</span>
        </nav>
        <h1>Tủ sách gia đình</h1>
        <p>Tìm sách cho con, hoặc cùng con chơi thử một bài lập trình. Không cần đăng nhập.</p>
        <div className="tsv-loi" role="tablist" aria-label="Chọn khu">
          {loi.map(([k, ten, phu]) => (
            <button key={k} type="button" role="tab" id={`tsv-tab-${k}`} aria-selected={khu === k} aria-controls={`tsv-khu-${k}`} onClick={() => chon(k)}>
              <b>{ten}</b>
              <small>{phu}</small>
            </button>
          ))}
        </div>
      </header>

      <div className="wrap tsv-than">
        <div id="tsv-khu-tim-sach" role="tabpanel" aria-labelledby="tsv-tab-tim-sach" hidden={khu !== "tim-sach"}>
          <KhoTimSach
            vm={vm}
            duoiOTim={<LoiVaoChoiThu boQua={boQua} dangHien={khu === "tim-sach"} onChoi={() => moKhamPhaToi("ban-choi")} onKhamPha={() => moKhamPhaToi("dau-khu")} />}
          />
        </div>
        <div id="tsv-khu-kham-pha" role="tabpanel" aria-labelledby="tsv-tab-kham-pha" hidden={khu !== "kham-pha"}>
          {daMoKhamPha ? <KhoKhamPha boQua={boQua} /> : null}
        </div>

        <section className="tsv-khoi tsv-hoi" aria-labelledby="tsv-hoi">
          <h2 id="tsv-hoi">Ba mẹ thường hỏi</h2>
          {vm.faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
          <p className="tsv-luu-y">
            Ebook do Sata Robo biên soạn. Nội dung sách giáo khoa thuộc bản quyền của nhà xuất bản. Tủ sách chỉ dùng để học tập trong gia đình, xin đừng in bán hay chia sẻ lại.
          </p>
          <p className="tsv-khac">
            Cũng dành cho gia đình: <a href="/disc">Khám phá DISC</a> · <a href="/suc-khoe">Sức khoẻ cả nhà</a>
          </p>
        </section>
      </div>

      {vm.coToast && (
        <p className="ts-toast" role="status">
          {vm.toast}
        </p>
      )}
    </div>
  );
}

export function TuSachV2({ daMoKhoa, boQua }: { daMoKhoa: boolean; boQua: BoQua | null }) {
  return (
    <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={daMoKhoa} cauHinh={CAU_HINH_CONG_TU_SACH} lienHeToiThieu>
      <NoiDung boQua={boQua} />
    </CongThongTinProvider>
  );
}
