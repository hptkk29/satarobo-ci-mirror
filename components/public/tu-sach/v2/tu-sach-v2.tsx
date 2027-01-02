"use client";
/**
 * Trang «Tủ sách» bản V2 (cờ `GOC_GIA_DINH_V2_ENABLED`): màn giới thiệu (`gioi-thieu.tsx`, Owner 29/12/2026) · Thư viện sách · Chi tiết sách · Kho khám phá — view trong MỘT route (`./khu.ts`).
 * Dữ liệu, trình đọc và cổng đọc tiếp ebook dùng CHUNG với bản đang chạy (`useTuSachVm`, `CAU_HINH_CONG_TU_SACH`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Info, LayoutGrid } from "lucide-react";
import { CauVaoCong } from "@/components/public/goc-gia-dinh/cau-vao-cong";
import { CongThongTinProvider } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { KhoiKhamPhaQua } from "@/components/public/goc-gia-dinh/khoi-kham-pha-qua";
import { TaoTaiKhoanCta } from "@/components/public/goc-gia-dinh/tao-tai-khoan-cta";
import { KhoiTaiKhoanGiaDinh } from "@/components/public/goc-gia-dinh/khoi-tai-khoan-gia-dinh";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import type { BoKhac } from "@/components/public/goc-gia-dinh/niem-vui-tiep-theo";
import { TroChoiRobot, docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { SGK } from "@/lib/tu-sach/sgk";
import { CAU_HINH_CONG_TU_SACH } from "../tu-sach-trang";
import { useTuSachVm } from "../vm";
import { KhoiQuyenLoiChung } from "@/components/public/goc-gia-dinh/khoi-quyen-loi-chung";
import { ID_KHOI_NHAN_TAI_LIEU, nhanNhanTaiLieu } from "./bo-tai-lieu";
import { KhoiNhanTaiLieuTuSach } from "./khoi-nhan-tai-lieu";
import { MoiVaoTuSach } from "./moi-vao-tu-sach";
import type { DoTrangMau } from "./trang-mau";
import { ChiTietEbook, ChiTietSgk } from "./chi-tiet";
import { GioiThieuTuSach } from "./gioi-thieu";
import { hashCuaMan, useMan, type Man } from "./khu";
import { DiToiMan, LienMan } from "./lien-man";
import { CacCauDo, CachChoi, ChonMan, GioiThieuTroChoi, HoanThanh, KHOA_TIEN_DO_CONG_KHAI, TrangKho, daQuaHetCacMan } from "./kho-kham-pha";
import { KhoTimSach } from "./kho-tim-sach";
import { useManDangChoi } from "./man-dang-choi";
import { ThanhPhu } from "./thanh-phu";
import { TrinhDocV2 } from "./trinh-doc";

type DichCuon = "ban-choi" | "cau-do" | "dau-trang";

/** Lấy ở MÁY CHỦ (`page.tsx`): bộ quà THẬT của công cụ khác đang bật + hub `/goc-gia-dinh` có mở không. */
type QuaKhac = { dsKhac: readonly BoKhac[]; hubMo: boolean };

function NoiDung({ boQua, quaKhac }: { boQua: BoQua | null; quaKhac: QuaKhac }) {
  const vm = useTuSachVm({ beChung: true });
  const [man, toiMan, quayLai] = useMan();
  const khu = man.khu;
  const dangXem = hashCuaMan(man);
  // Thư viện, bàn chơi và khối quà giữ nguyên trong DOM sau lần mở đầu để không mất bộ lọc / bài đang xếp / phiếu đang gõ.
  const [daMo, setDaMo] = useState<Readonly<Partial<Record<"thu-vien" | "choi" | "kham-pha", true>>>>({});
  // Đổi số này là dựng lại bàn chơi để nó đọc màn vừa chọn.
  const [luotChoi, setLuotChoi] = useState(0);
  // Lời mời quà chỉ ở trang kho (cuối trang) và SAU phần chơi / câu đố — không ở màn giới thiệu, cách chơi, chọn màn (chưa chơi gì).
  // Hotfix chuyển đổi (Owner 02/12 lần 3): ở màn CHI TIẾT SÁCH phiếu nhận nằm ở KHUNG ĐẦU (cạnh bìa / tiêu đề), KHÔNG ở cuối màn ⇒ màn chi tiết KHÔNG nằm trong
  // `coLoiMoi` (khối cuối) và không dựng khối cuối (tránh hai phiếu / hai id `tsv-nhan-tai-lieu`).
  const laChiTiet = khu === "sgk" || khu === "ebook";
  const coLoiMoi = khu === "kham-pha" || khu === "choi" || khu === "cau-do" || khu === "hoan-thanh";
  /** Chủ đề ebook đang lọc ở Thư viện, để trả lại sau khi rời màn chi tiết ebook. */
  const chuDeTruoc = useRef<string | null>(null);
  const [quaHet, setQuaHet] = useState(false);
  const [soDangChoi, setSoDangChoi] = useState(1);
  // Gọi sau khi bàn chơi đã ghi tiến độ của màn vừa thắng.
  const khiThang = useCallback(() => setQuaHet(daQuaHetCacMan(docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.xong ?? [])), []);
  const [q, setQ] = useState("");
  const [moDoc, setMoDoc] = useState(false);
  const goc = useRef<HTMLDivElement>(null);
  const manDangChoi = useManDangChoi(dangXem);

  useEffect(() => {
    const giu = khu === "thu-vien" || khu === "choi" ? khu : coLoiMoi ? "kham-pha" : null;
    if (giu) setDaMo((m) => (m[giu] ? m : { ...m, [giu]: true }));
    // Đổi màn (kể cả bằng nút Back) thì đóng sách đang đọc.
    setMoDoc(false);
    // Màn chi tiết ebook cần đúng cuốn đang mở trong danh sách của trình đọc ⇒ tạm bỏ lọc chủ đề, rời màn thì trả lại.
    if (khu === "ebook") {
      chuDeTruoc.current ??= vm.chuDeEbook.find((c) => c.on)?.ten ?? null;
      vm.chuDeEbook[0]!.pick();
    } else if (chuDeTruoc.current) {
      vm.chuDeEbook.find((c) => c.ten === chuDeTruoc.current)?.pick();
      chuDeTruoc.current = null;
    }
    // Đã qua đủ màn từ lần trước (tải lại trang) thì lối sang màn hoàn thành vẫn phải có.
    if (khu === "choi") setQuaHet(daQuaHetCacMan(docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.xong ?? []));
    // Chỉ chạy khi đổi MÀN: `vm` đổi sau mỗi lần gõ, đưa vào phụ thuộc là đóng sách giữa lúc đọc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khu, dangXem]);

  /** Người dùng bấm chuyển màn: sau khi màn đã dựng thì đưa đúng chỗ vào tầm mắt. */
  const canToi = useRef<DichCuon | null>(null);
  const toi = useCallback(
    (m: Man, dich: DichCuon = "dau-trang") => {
      canToi.current = dich;
      toiMan(m);
    },
    [toiMan],
  );
  useEffect(() => {
    const dich = canToi.current;
    if (!dich) return;
    canToi.current = null;
    if (dich === "dau-trang") {
      goc.current?.scrollIntoView?.({ block: "start" });
      return;
    }
    const tieuDe = document.getElementById(dich === "cau-do" ? "tsv-cau-do" : "tsv-game");
    // Tiêu điểm theo người dùng bàn phím / trình đọc màn hình: nút họ vừa bấm đã biến khỏi màn.
    tieuDe?.focus({ preventScroll: true });
    const diemCuon = dich === "ban-choi" ? document.querySelector("#tsv-khu-choi .tc") : tieuDe;
    diemCuon?.scrollIntoView?.({ block: "start" });
  }, [dangXem]);

  useEffect(() => {
    ghiSuKien("family_feature_view", { tinhNang: "tu-sach" });
  }, []);

  /** Trang mẫu / đọc thử: mỗi mốc phát đúng MỘT lần trong lượt mở trang, không kèm mã sách. */
  const daDo = useRef(new Set<string>());
  const doTrangMau = useCallback<DoTrangMau>((ten) => {
    if (daDo.current.has(ten)) return;
    daDo.current.add(ten);
    ghiSuKien(ten, { tinhNang: "tu-sach" });
  }, []);

  const vaoCauDo = (so = 1) => toi({ khu: "cau-do", so }, "cau-do");
  const vaoChoi = () => toi({ khu: "choi" }, "ban-choi");
  const chonMan = (so: number) => {
    const cu = docTienDo(KHOA_TIEN_DO_CONG_KHAI);
    try {
      window.localStorage.setItem(KHOA_TIEN_DO_CONG_KHAI, JSON.stringify({ xong: cu?.xong ?? [], dang: so }));
    } catch {
      /* chế độ riêng tư: vẫn chơi được từ màn 1 */
    }
    setLuotChoi((n) => n + 1);
    vaoChoi();
  };
  // «Đọc thử» ở màn chi tiết: mở trình đọc rồi gọi đúng `doc` của bản đang chạy (nó tự cuộn tới trình đọc).
  const vmDoc: typeof vm = {
    ...vm,
    ebooks: vm.ebooks.map((e) => ({
      ...e,
      doc: () => {
        setMoDoc(true);
        doTrangMau("experience_start");
        e.doc();
      },
    })),
  };
  const sachSgk = man.khu === "sgk" ? SGK.find((b) => b.id === man.id) : undefined;
  // Máy còn mốc «ẩn lời mời» (cảnh báo Sức khỏe, OD-06): không mời ở màn chi tiết — khối «Bộ tài liệu», nút «Nhận bộ tài liệu» và nút Google đều ẩn.
  const mocAn = useMocAnLoiMoi();
  const anLoiMoi = mocAn === true;
  const quaChiTiet = anLoiMoi ? null : boQua;
  const dangDangNhap = useTaiKhoanTrang()?.kieu === "phu-huynh";
  const sachDangXem = man.khu === "sgk" ? man.id : man.khu === "ebook" ? String(man.so) : null;
  const moSachNay = <MoiVaoTuSach sach={sachDangXem} coQua={false} />;
  // Lối nhận ở khung đầu chi tiết sách; chưa có bộ quà thì mời mở Tủ sách gia đình. Phụ huynh đang đăng nhập có thêm nút mở đúng cuốn trong Cổng.
  const formNhanDau = quaChiTiet ? (
    <div id={ID_KHOI_NHAN_TAI_LIEU} tabIndex={-1} className="tsv-qua-dau">
      {/* Khung dùng chung của W4. `khamPha` tắt: «Khám phá bộ quà tặng» vẫn nằm ở cuối màn (`tsv-qua-them`), không chiếm khung đầu. */}
      <KhoiQuyenLoiChung
        nguon="tu-sach"
        tieuDe={nhanNhanTaiLieu(quaChiTiet, sachSgk?.lop)}
        mucDich="Không cần số điện thoại. Đăng nhập thì bộ tài liệu được lưu vào tài khoản gia đình."
        khamPha={false}
      >
        <KhoiNhanTaiLieuTuSach boQua={quaChiTiet} nguCanh="chi-tiet-sach" lop={sachSgk?.lop} sach={sachDangXem} gonTieuDe />
        {dangDangNhap ? moSachNay : null}
      </KhoiQuyenLoiChung>
    </div>
  ) : mocAn === false ? (
    <div className="tsv-qua-dau">{moSachNay}</div>
  ) : null;

  return (
    <DiToiMan.Provider value={toi}>
      <div className={`tsv ${LOP_GGD2}`} ref={goc}>
        {khu === "trang-chu" ? null : <ThanhPhu man={man} />}

        {khu === "trang-chu" ? (
          <GioiThieuTuSach coQua={boQua !== null} anLoiMoi={anLoiMoi} onDo={doTrangMau} />
        ) : null}

        <div id="tsv-khu-thu-vien" hidden={khu !== "thu-vien"}>
          {daMo["thu-vien"] || khu === "thu-vien" ? (
            <div className="tsv-hop tsv-than">
              <h1 className="tsv-h1-khu">Thư viện sách</h1>
              <KhoTimSach vm={vm} q={q} onQ={setQ} />
            </div>
          ) : null}
        </div>

        {sachSgk ? <ChiTietSgk sach={sachSgk} onCauDo={() => vaoCauDo()} boQua={quaChiTiet} formNhan={formNhanDau} /> : null}
        {man.khu === "ebook" ? <ChiTietEbook vm={vmDoc} so={man.so} onCauDo={() => vaoCauDo()} onDo={doTrangMau} boQua={quaChiTiet} formNhan={formNhanDau} /> : null}
        {moDoc ? (
          <div className="tsv-hop">
            <TrinhDocV2 vm={vm} onDong={() => setMoDoc(false)} />
          </div>
        ) : null}

        {khu === "kham-pha" ? <TrangKho man={manDangChoi} onChoi={vaoChoi} /> : null}
        {khu === "tro-choi" ? <GioiThieuTroChoi man={manDangChoi} onChoi={vaoChoi} /> : null}
        {khu === "cach-choi" ? <CachChoi man={manDangChoi} onChoi={vaoChoi} /> : null}
        {khu === "chon-man" ? <ChonMan man={manDangChoi} onChonMan={chonMan} /> : null}
        {khu === "hoan-thanh" ? <HoanThanh onChoi={vaoChoi} /> : null}
        {man.khu === "cau-do" ? <CacCauDo so={man.so} onDoi={vaoCauDo} /> : null}

        {/* Điện thoại: màn chơi phủ kín màn hình (Figma 229:131625) — chỉ CSS dưới 768px; không khoá cuộn trang. Thẻ bọc luôn có mặt để khối quà
            không bị dựng lại (mất phiếu đang gõ) khi đổi màn; lối ra: nút quay lại hoặc nút Back của trình duyệt. */}
        <div className={khu === "choi" ? "tsv-toan-man" : undefined}>
          <div id="tsv-khu-choi" hidden={khu !== "choi"}>
            {daMo.choi || khu === "choi" ? (
              <div className="tsv-hop tsv-choi">
                <div className="tsv-choi-dau">
                  <button type="button" className="tsv-choi-ve" aria-label="Quay lại" onClick={() => quayLai({ khu: "kham-pha" })}>
                    <ArrowLeft size={20} aria-hidden="true" />
                  </button>
                  <p className="tsv-choi-so">
                    Màn {soDangChoi} / {MAN_CHOI.length}
                  </p>
                  <h1 id="tsv-game" tabIndex={-1}>
                    Đưa Robot về trạm năng lượng
                  </h1>
                  <span>
                    <LienMan man={{ khu: "cach-choi" }} className="tsv-nut-vien">
                      <Info size={20} aria-hidden="true" />
                      <span>Cách chơi</span>
                    </LienMan>
                    <LienMan man={{ khu: "chon-man" }} className="tsv-nut-vien">
                      <LayoutGrid size={20} aria-hidden="true" />
                      <span>Chọn màn</span>
                    </LienMan>
                  </span>
                </div>
                <TroChoiRobot key={luotChoi} man={MAN_CHOI} khoaTienDo={KHOA_TIEN_DO_CONG_KHAI} onThang={khiThang} onDoiMan={setSoDangChoi} />
                {quaHet ? (
                  <p className="tsv-ht-lk">
                    <LienMan man={{ khu: "hoan-thanh" }} className="tsv-nut-vien">
                      Con đã qua đủ {MAN_CHOI.length} màn — xem màn hoàn thành
                    </LienMan>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* MỘT khối quà cho khu khám phá / chơi / câu đố, đứng SAU phần chơi; không bao giờ chặn chơi hay đọc. Màn chi tiết sách có phiếu RIÊNG ở khung đầu (`formNhanDau`),
              nên khối cuối không dựng ở đó. Ngữ cảnh gửi lên CRM chỉ là LOẠI chỗ đặt, không mang mã / tên / lớp của cuốn đang xem. */}
          {boQua && !laChiTiet && (daMo["kham-pha"] || daMo.choi || coLoiMoi) ? (
            <div id="tsv-nhan-qua-cuoi" tabIndex={-1} className="tsv-hop tsv-qua" hidden={!coLoiMoi}>
              <KhoiNhanTaiLieuTuSach boQua={boQua} nguCanh="sau-tro-choi" />
            </div>
          ) : null}
        </div>

        {/* P0-04 (Owner 02/12): sau khối nhận quà — «Khám phá bộ quà tặng» (W5, dùng chung) + lời mời nhẹ tài khoản gia đình. Chỉ khi hub mở thật. */}
        {quaKhac.hubMo && (laChiTiet || khu === "kham-pha" || khu === "hoan-thanh") ? (
          <div className="tsv-hop tsv-qua-them">
            <KhoiKhamPhaQua nguon="tu-sach" bien="dai" dsKhac={quaKhac.dsKhac} />
            {/* Có bộ quà ⇒ `KhoiNhanTaiLieuTuSach` đã đặt lời mời tài khoản của màn này; màn chi tiết thì nút Google ở khung đầu là lời mời duy nhất. */}
            {boQua || laChiTiet ? null : <TaoTaiKhoanCta nguon="tu-sach" coQua={false} />}
            <KhoiTaiKhoanGiaDinh />
          </div>
        ) : null}

        {khu === "trang-chu" || khu === "thu-vien" ? (
          <div className="tsv-hop">
            {/* Owner 19/12/2026: thiết kế lại «Ba mẹ thường hỏi» — trái: đầu mục + lưu ý bản quyền + lối sang công cụ khác; phải: thẻ hỏi đáp. */}
            <section className="tsv-khoi tsv-hoi" aria-labelledby="tsv-hoi">
              <div className="tsv-hoi-dau">
                <p className="tsv-nhan">Hỏi đáp</p>
                <h2 id="tsv-hoi">Ba mẹ thường hỏi</h2>
                <p className="tsv-hoi-mo">Những điều ba mẹ hay hỏi trước khi mở sách cùng con.</p>
              </div>
              <div className="tsv-hoi-phu">
                <p className="tsv-hoi-ghi">
                  <Info size={18} aria-hidden="true" />
                  <span>
                    Ebook do Sata Robo biên soạn. Nội dung sách giáo khoa thuộc bản quyền của nhà xuất bản. Tủ sách chỉ dùng để học tập trong gia đình, xin đừng in bán hay chia sẻ lại.
                  </span>
                </p>
                <nav className="tsv-hoi-khac" aria-label="Cũng dành cho gia đình">
                  <p>Cũng dành cho gia đình</p>
                  <a href="/disc">
                    <span>
                      <b>Khám phá DISC</b>
                      <small>Hiểu tính cách từng người trong nhà</small>
                    </span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </a>
                  <a href="/suc-khoe">
                    <span>
                      <b>Sức khoẻ cả nhà</b>
                      <small>Giấc ngủ, vận động, dinh dưỡng</small>
                    </span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </a>
                </nav>
              </div>
              <div className="tsv-hoi-ds">
                {vm.faqs.map((f) => (
                  <details key={f.q} className="tsv-hoi-o">
                    <summary>
                      <span>{f.q}</span>
                      <i aria-hidden="true" />
                    </summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {vm.coToast && (
          <p className="ts-toast" role="status">
            {vm.toast}
          </p>
        )}
      </div>
    </DiToiMan.Provider>
  );
}

export function TuSachV2({
  daMoKhoa,
  boQua,
  dsKhac = [],
  hubMo = false,
}: {
  daMoKhoa: boolean;
  boQua: BoQua | null;
  /** Bộ quà THẬT của công cụ khác (`boKhacDangBat("tu-sach")`, máy chủ). */
  dsKhac?: readonly BoKhac[];
  /** `hubQuaDangMo()` (máy chủ): không mở ⇒ không vẽ nút «Khám phá bộ quà tặng». */
  hubMo?: boolean;
}) {
  return (
    <CauVaoCong qua="tu-sach">
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={daMoKhoa} cauHinh={CAU_HINH_CONG_TU_SACH} lienHeToiThieu keoToiLoiKhiHong>
        <NoiDung boQua={boQua} quaKhac={{ dsKhac, hubMo }} />
      </CongThongTinProvider>
    </CauVaoCong>
  );
}
