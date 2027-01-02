"use client";

/**
 * PS-v3 KHUNG — đảo client của header (khung Figma «SR/Header Desktop», «Menu mobile»; spec ở mô tả component).
 * Chỉ giữ TRẠNG THÁI GIAO DIỆN: cuộn > 24px, bảng xổ (mega), menu Mobile Web, mục đang đứng, đổi sáng/tối. Không nạp dữ liệu, không đọc cờ:
 * mọi dữ liệu (danh sách mục, khoá học, cờ cổng thông tin) do `dau-trang.tsx` ở server truyền xuống bằng prop.
 *
 * Transparent chỉ khi trang có ảnh nền đầu trang (khối phát dấu `data-pub3-hero-anh`, CSS `:has` ở pub3-khung.css) VÀ chưa cuộn, chưa mở bảng/menu;
 * mọi trường hợp còn lại là Solid. Bảng xổ: hover/focus mục có mũi tên sau 120ms, đóng sau 200ms khi rời cả header lẫn bảng, Esc trả tiêu điểm về mục,
 * bấm ra ngoài đóng; đang mở mục này mà hover mục khác thì đổi thẳng.
 */
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, ChevronRight, Menu, Moon, ShoppingCart, Sun, UserRound, X } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { BieuTuongGoc } from "@/components/public/goc-bieu-tuong";
import { datChuDe, dongBoChuDeDaLuu, type PubTheme } from "@/components/public/pub-theme";
import { coLoiVaoGio, dangO, MO_TA_GOC, type CoThuongMai, type MegaKhoaHoc, type MucNav } from "./nav";
import { MA_MEGA_HOC_THU, VT_MEGA_HOC_THU } from "@/lib/pub-anh/vi-tri-khoa";

type MoBang = "khoa-hoc" | "goc" | "he-sinh-thai" | null;
/**
 * `khoaOnline`: SLOT do server vẽ (danh mục đọc từ DB, `danh-muc-online.tsx`) — `bang` cho phần «Khoá online» của bảng xổ «Khoá học», `diDong` là các `<li>` của menu Mobile Web.
 * Đảo client không nạp dữ liệu; chỉ quyết định mở/đóng.
 */
export type SlotKhoaOnline = { bang: ReactNode; diDong: ReactNode };
export type DauTrangDaoProps = { muc: readonly MucNav[]; khoa: MegaKhoaHoc; thuongMai: CoThuongMai; soDienThoai: string; soTho: string; khoaOnline?: SlotKhoaOnline };

/** Ảnh cột «Học thử» của bảng Khoá học: ảnh mà `lib/pub-anh/vi-tri-dung.ts` đã ghi cho nhóm «Khoá học». Test [PUB3-ANH-01] canh. */
export const ANH_MEGA_HOC_THU = MA_MEGA_HOC_THU;

const TRE_MO = 120;
const TRE_DONG = 200;
const NGUONG_CUON = 24;
/** Giữ NGUYÊN đích này: CSS ẩn lời mời của Góc gia đình (OD-06) khớp theo `a[href^="/lien-he?free-trial"]`. */
const HREF_HOC_THU = "/lien-he?free-trial=true";

function useChuDe(): PubTheme {
  const [chuDe, setChuDe] = useState<PubTheme>("light");
  useEffect(() => {
    dongBoChuDeDaLuu();
    const goc = document.querySelector<HTMLElement>(".sr-pub");
    if (!goc) return;
    const doc = () => setChuDe(goc.classList.contains("theme-dark") ? "dark" : "light");
    doc();
    const mo = new MutationObserver(doc);
    mo.observe(goc, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return chuDe;
}

function NutChuDe() {
  const chuDe = useChuDe();
  const nhan = chuDe === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";
  return (
    <button type="button" className="pub-hd-tien-ich" aria-label={nhan} title={nhan} onClick={() => datChuDe(chuDe === "dark" ? "light" : "dark")}>
      {chuDe === "dark" ? <Sun size={22} aria-hidden="true" /> : <Moon size={22} aria-hidden="true" />}
    </button>
  );
}

/**
 * Lối vào giỏ hàng (chỉ dựng khi cờ cho phép — `coLoiVaoGio`). Không hiện số khoá: giỏ lưu ở trình duyệt có thể còn khoá đã ngừng bán
 * (trang giỏ mới ghép với bảng giá) ⇒ đếm ở header dễ nói sai. Hiện cả dưới 1024px, nơi «Đăng nhập» / «Đăng ký học thử» đã ẩn.
 */
function NutGioHang() {
  return (
    <Link href="/gio-hang" rel="nofollow" className="pub-hd-tien-ich" aria-label="Giỏ hàng" title="Giỏ hàng" data-testid="gio-header">
      <ShoppingCart size={22} aria-hidden="true" />
    </Link>
  );
}

function Thuong({ size }: { size: number }) {
  return (
    <span className="pub-hd-thuong">
      <Image src="/pub/7f3174f1b3c85f9cd78c9295c2624fe4.png" alt="" width={size} height={size} className="pub-hd-logo" style={{ width: size, height: size }} priority />
      <span className="pub-hd-ten pub-t-h3">SATA ROBO</span>
    </span>
  );
}

export function DauTrangDao({ muc, khoa, thuongMai, soDienThoai, soTho, khoaOnline }: DauTrangDaoProps) {
  const pathname = usePathname();
  const [daGan, setDaGan] = useState(false);
  const [cuon, setCuon] = useState(false);
  const [bang, setBang] = useState<MoBang>(null);
  const [menu, setMenu] = useState(false);
  const [moNhom, setMoNhom] = useState<string | null>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goc = useRef<HTMLElement>(null);
  const thanh = useRef<HTMLDivElement>(null);
  const hopMenu = useRef<HTMLDivElement>(null);
  const nutMenu = useRef<HTMLButtonElement>(null);
  const nutBang = useRef<Record<string, HTMLButtonElement | null>>({});
  // Trả tiêu điểm về nút mục bằng mã (Esc) KHÔNG được làm bảng mở lại qua `onFocus` của mục.
  const boQuaFocus = useRef(false);
  // Mở bằng bàn phím (↓ / Enter / Space) ⇒ chuyển tiêu điểm vào liên kết đầu của bảng ngay khi bảng dựng xong.
  const focusVaoBang = useRef<Exclude<MoBang, null> | null>(null);

  // SSR + lần render đầu không đánh dấu «đang đứng» (HTML khớp lúc hydrate — trang là ISR).
  useEffect(() => setDaGan(true), []);
  useEffect(() => {
    setBang(null);
    setMenu(false);
    setMoNhom(null);
  }, [pathname]);
  useEffect(() => {
    const doc = () => setCuon(window.scrollY > NGUONG_CUON);
    doc();
    window.addEventListener("scroll", doc, { passive: true });
    return () => window.removeEventListener("scroll", doc);
  }, []);

  const xoaHen = () => {
    if (hen.current) clearTimeout(hen.current);
    hen.current = null;
  };
  useEffect(() => xoaHen, []);
  const henMo = useCallback((ten: Exclude<MoBang, null>) => {
    xoaHen();
    hen.current = setTimeout(() => setBang(ten), TRE_MO);
  }, []);
  const henDong = useCallback(() => {
    xoaHen();
    hen.current = setTimeout(() => setBang(null), TRE_DONG);
  }, []);

  const bangHienTai = useRef<MoBang>(null);
  bangHienTai.current = bang;
  const dongBang = useCallback((traFocus: boolean) => {
    xoaHen();
    const cu = bangHienTai.current;
    if (cu && traFocus) {
      boQuaFocus.current = true;
      nutBang.current[cu]?.focus();
      boQuaFocus.current = false;
    }
    setBang(null);
  }, []);

  /**
   * Vào bảng bằng bàn phím (↓ / Enter / Space): bảng CHƯA mở ⇒ mở rồi chuyển tiêu điểm (effect lo); bảng ĐÃ mở (do hover / focus sau 120ms) ⇒ chuyển tiêu điểm NGAY
   * tới liên kết đầu — không đặt lại state (cùng giá trị thì effect không chạy) và tuyệt đối KHÔNG đóng.
   */
  const vaoBang = useCallback((ten: Exclude<MoBang, null>) => {
    xoaHen();
    if (bangHienTai.current === ten) document.querySelector<HTMLElement>(`#pub-mega-${ten} a[href]`)?.focus();
    else {
      focusVaoBang.current = ten;
      setBang(ten);
    }
  }, []);

  // Esc / bấm ra ngoài: chỉ lắng nghe khi có gì đang mở. Esc HUỶ hẹn giờ (không để bảng mở lại) và trả tiêu điểm về mục.
  useEffect(() => {
    if (!bang && !menu) return;
    const phim = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) setMenu(false); // nút ☰ nhận lại tiêu điểm ở cleanup của effect menu
      if (bang) dongBang(!menu);
    };
    const bam = (e: PointerEvent) => {
      if (bang && goc.current && !goc.current.contains(e.target as Node)) dongBang(false);
    };
    window.addEventListener("keydown", phim);
    window.addEventListener("pointerdown", bam);
    return () => {
      window.removeEventListener("keydown", phim);
      window.removeEventListener("pointerdown", bam);
    };
  }, [bang, menu, dongBang]);

  // Mở bằng bàn phím ⇒ tiêu điểm vào liên kết đầu của bảng.
  useEffect(() => {
    if (!bang || focusVaoBang.current !== bang) return;
    focusVaoBang.current = null;
    document.querySelector<HTMLElement>(`#pub-mega-${bang} a[href]`)?.focus();
  }, [bang]);

  // Menu Mobile Web = hộp thoại THẬT: tiêu điểm vào trong, nền (mọi phần của trang ngoài menu) inert + aria-hidden, khoá cuộn;
  // đóng ⇒ trả mọi thứ về cũ và trả tiêu điểm cho nút ☰ đã mở nó.
  useEffect(() => {
    if (!menu) return;
    const opener = nutMenu.current;
    const hop = hopMenu.current;
    const cuOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const nen: HTMLElement[] = [];
    const gocPub = document.querySelector<HTMLElement>(".sr-pub");
    for (const con of Array.from(gocPub?.children ?? [])) if (con instanceof HTMLElement && !(hop && con.contains(hop))) nen.push(con);
    if (thanh.current) nen.push(thanh.current);
    const cu = nen.map((e) => [e, e.hasAttribute("inert"), e.getAttribute("aria-hidden")] as const);
    for (const e of nen) {
      e.setAttribute("inert", "");
      e.setAttribute("aria-hidden", "true");
    }
    hop?.querySelector<HTMLElement>("button, a[href]")?.focus();
    return () => {
      document.body.style.overflow = cuOverflow;
      for (const [e, coInert, ariaCu] of cu) {
        if (!coInert) e.removeAttribute("inert");
        if (ariaCu === null) e.removeAttribute("aria-hidden");
        else e.setAttribute("aria-hidden", ariaCu);
      }
      opener?.focus();
    };
  }, [menu]);

  // Giữ Tab trong hộp thoại.
  const giuTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const ds = Array.from(hopMenu.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? []);
    if (ds.length === 0) return;
    const dau = ds[0]!;
    const cuoi = ds[ds.length - 1]!;
    if (e.shiftKey && document.activeElement === dau) {
      e.preventDefault();
      cuoi.focus();
    } else if (!e.shiftKey && document.activeElement === cuoi) {
      e.preventDefault();
      dau.focus();
    }
  };

  const dongHet = () => {
    setBang(null);
    setMenu(false);
  };
  const hrefOnline = muc.find((m) => m.kieu === "khoa-hoc")?.hrefOnline;
  const dang = (href: string) => daGan && dangO(pathname, href);
  const baNutBang = (ten: Exclude<MoBang, null>) => ({
    onMouseEnter: () => {
      if (bang) {
        xoaHen();
        setBang(ten);
      } else henMo(ten);
    },
    onFocus: () => {
      if (!boQuaFocus.current) henMo(ten);
    },
  });

  return (
    <header ref={goc} className="pub-hd" data-cuon={cuon ? "1" : "0"} data-mo={bang || menu ? "1" : "0"} onMouseLeave={henDong} onMouseEnter={xoaHen}>
      <div className="pub-hd-thanh" ref={thanh}>
        <Link href="/" className="pub-hd-thuong-lk" aria-label="Sata Robo — Trang chủ">
          <Thuong size={40} />
        </Link>
        <nav className="pub-hd-nav" aria-label="Menu chính">
          {muc.map((m) => {
            if (m.kieu === "lien-ket") {
              const on = dang(m.href);
              return (
                <span key={m.href} className="pub-hd-muc" data-on={on ? "1" : "0"}>
                  <Link href={m.href} aria-current={on ? "page" : undefined} className="pub-hd-lk">
                    {m.nhan}
                  </Link>
                </span>
              );
            }
            const ten = m.kieu;
            const on = m.kieu !== "khoa-hoc" ? m.nhom.some((g) => g.href !== null && dang(g.href)) : dang(m.href) || (!!m.hrefOnline && dang(m.hrefOnline));
            return (
              <span key={ten} className="pub-hd-muc" data-on={on ? "1" : "0"} data-mo={bang === ten ? "1" : "0"} {...baNutBang(ten)}>
                {m.kieu === "khoa-hoc" ? (
                  <Link href={m.href} aria-current={dang(m.href) ? "page" : undefined} className="pub-hd-lk">
                    {m.nhan}
                  </Link>
                ) : (
                  <span className="pub-hd-lk">{m.nhan}</span>
                )}
                <button
                  type="button"
                  ref={(e) => {
                    nutBang.current[ten] = e;
                  }}
                  className="pub-hd-mui"
                  aria-expanded={bang === ten}
                  aria-controls={`pub-mega-${ten}`}
                  aria-label={`${bang === ten ? "Đóng" : "Mở"} menu ${m.nhan}`}
                  data-testid={`${ten}-header`}
                  onClick={(e) => {
                    // detail === 0: Enter / Space ⇒ vào bảng (không bao giờ đóng bảng đã mở — Esc mới đóng). Chuột: bấm lần nữa thì đóng.
                    if (e.detail === 0) return vaoBang(ten);
                    xoaHen();
                    if (bang === ten) return dongBang(false);
                    setBang(ten);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      vaoBang(ten);
                    }
                  }}
                >
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </nav>
        <div className="pub-hd-nhom">
          <NutChuDe />
          {coLoiVaoGio(thuongMai) ? <NutGioHang /> : null}
          <Link href="/login" rel="nofollow" className="pub-hd-dang-nhap" aria-label="Đăng nhập">
            <UserRound size={22} className="pub-hd-dn-icon" aria-hidden="true" />
            <span className="pub-hd-dn-chu">Đăng nhập</span>
          </Link>
          <Link href={HREF_HOC_THU} className="pub-nut pub-nut--chinh pub-hd-cta">
            <span>Đăng ký học thử</span>
          </Link>
          <button type="button" ref={nutMenu} className="pub-hd-menu-nut" aria-label="Mở menu" aria-expanded={menu} aria-controls="pub-menu-di-dong" onClick={() => setMenu(true)}>
            <Menu size={24} aria-hidden="true" />
          </button>
        </div>
      </div>

      {bang === "khoa-hoc" ? (
        // Bấm một liên kết trong bảng ⇒ đóng bảng (liên kết danh mục online chỉ đổi `?danh-muc=` nên `pathname` không đổi, effect đóng-theo-đường-dẫn không chạy).
        <div className="pub-mega" id="pub-mega-khoa-hoc" role="region" aria-label="Khoá học" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && dongHet()}>
          <div className="pub-mega-trong pub-mega-khoa">
            <div className="pub-mega-cot pub-mega-cot--rong">
              <p className="pub-mega-nhan pub-t-caption">HỌC TẠI TRUNG TÂM</p>
              <div className="pub-mega-hai-cot">
                {[khoa.theoLop, khoa.luyenThi].map((ds, i) => (
                  <ul key={i} className="pub-mega-ds">
                    {ds.map((k) => (
                      <li key={k.href}>
                        <Link href={k.href} className="pub-mega-khoa-lk">
                          <span className="pub-t-body-sb">{k.ten}</span>
                          <span className="pub-t-caption pub-mega-phu">{k.phu}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
              <Link href={khoa.laptrinh.href} className="pub-mega-lk-mui-ten pub-t-body-sb">
                {khoa.laptrinh.ten}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/khoa-hoc" className="pub-mega-lk-mui-ten pub-t-body-sb">
                Tất cả khoá tại trung tâm
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {hrefOnline ? (
              <div className="pub-mega-cot pub-mega-cot--online" data-testid="khoa-hoc-header-online">
                <p className="pub-mega-nhan pub-t-caption">KHOÁ ONLINE</p>
                {khoaOnline?.bang}
                <Link href={hrefOnline} className="pub-mega-lk-mui-ten pub-t-body-sb">
                  Tất cả khoá online
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            ) : null}
            {/* CẢ cột là MỘT liên kết `/lien-he?free-trial…`: khi có cảnh báo sức khoẻ, selector OD-06 sẵn có
                (`html[data-ggd-an-loi-moi] .page a[href^="/lien-he?free-trial"]`) ẩn nguyên cột (ảnh + câu + nút), không để lại ảnh mồ côi. */}
            <Link href={HREF_HOC_THU} className="pub-mega-cot pub-mega-cot--hoc-thu">
              <span className="pub-mega-anh">
                <PubAnh id={ANH_MEGA_HOC_THU} vt={VT_MEGA_HOC_THU} alt="Bé lắp robot Alpha trong buổi học thử" sizes="300px" className="pub-mega-anh-img" />
              </span>
              <span className="pub-t-small pub-mega-hoc-thu-chu">Buổi học thử miễn phí: 45 phút kiểm tra đầu vào và 90 phút học 1 kèm 1.</span>
              <span className="pub-nut pub-nut--phu">
                <span>Đặt lịch học thử</span>
              </span>
            </Link>
          </div>
        </div>
      ) : null}

      {bang === "goc" ? (
        <div className="pub-mega" id="pub-mega-goc" role="region" aria-label="Góc gia đình" data-testid="goc-header-panel">
          <div className="pub-mega-trong pub-mega-goc">
            {muc.flatMap((m) =>
              m.kieu === "goc"
                ? m.nhom.map((g) => (
                    <div key={g.ma} className="pub-mega-cot">
                      <Link href={g.href} className="pub-mega-goc-tieu-de pub-t-h3" data-testid={`goc-header-${g.ma}`}>
                        <span className="pub-mega-goc-icon">
                          <BieuTuongGoc ma={g.ma} />
                        </span>
                        {g.label}
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                      <p className="pub-t-small pub-mega-phu">{MO_TA_GOC[g.ma]}</p>
                    </div>
                  ))
                : [],
            )}
          </div>
        </div>
      ) : null}

      {bang === "he-sinh-thai" ? (
        <div className="pub-mega" id="pub-mega-he-sinh-thai" role="region" aria-label="Hệ sinh thái Sata" data-testid="he-sinh-thai-header-panel">
          <div className="pub-mega-trong pub-mega-goc">
            {muc.flatMap((m) =>
              m.kieu === "he-sinh-thai"
                ? m.nhom.map((g) => (
                    <div key={g.ma} className="pub-mega-cot">
                      {g.href !== null ? (
                        <Link href={g.href} className="pub-mega-goc-tieu-de pub-t-h3">
                          {g.nhan}
                          <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="pub-mega-goc-tieu-de pub-mega-chua-mo pub-t-h3">{g.nhan}</span>
                      )}
                      <p className="pub-t-small pub-mega-phu">{g.moTa}</p>
                    </div>
                  ))
                : [],
            )}
          </div>
        </div>
      ) : null}

      {menu ? (
        <div ref={hopMenu} onKeyDown={giuTab} className="pub-menu-di-dong" id="pub-menu-di-dong" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <div className="pub-menu-dau">
            <Link href="/" className="pub-hd-thuong-lk" aria-label="Sata Robo — Trang chủ" onClick={dongHet}>
              <Thuong size={34} />
            </Link>
            <button type="button" className="pub-hd-tien-ich" aria-label="Đóng menu" onClick={() => setMenu(false)}>
              <X size={24} aria-hidden="true" />
            </button>
          </div>
          <ul className="pub-menu-ds">
            {muc.map((m) => {
              if (m.kieu === "lien-ket") {
                return (
                  <li key={m.href}>
                    <Link href={m.href} className="pub-menu-muc pub-t-title" aria-current={dang(m.href) ? "page" : undefined} onClick={dongHet}>
                      <span>{m.nhan}</span>
                      <ChevronRight size={20} aria-hidden="true" />
                    </Link>
                  </li>
                );
              }
              const mo = moNhom === m.kieu;
              const con: { href: string | null; nhan: string }[] =
                m.kieu === "khoa-hoc"
                  ? [...khoa.theoLop, ...khoa.luyenThi, khoa.laptrinh, { href: "/khoa-hoc", ten: "Tất cả khoá tại trung tâm", phu: "" }].map((k) => ({ href: k.href, nhan: k.ten }))
                  : m.kieu === "goc"
                    ? m.nhom.map((g) => ({ href: g.href, nhan: g.label }))
                    : m.nhom.map((g) => ({ href: g.href, nhan: g.nhan }));
              return (
                <li key={m.kieu}>
                  <button type="button" className="pub-menu-muc pub-t-title" aria-expanded={mo} onClick={() => setMoNhom(mo ? null : m.kieu)}>
                    <span>{m.nhan}</span>
                    <ChevronDown size={20} aria-hidden="true" data-mo={mo ? "1" : "0"} />
                  </button>
                  {mo ? (
                    <ul className="pub-menu-con" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && dongHet()}>
                      {m.kieu === "khoa-hoc" && m.hrefOnline ? <li className="pub-menu-con-nhan pub-t-caption">HỌC TẠI TRUNG TÂM</li> : null}
                      {con.map((c) => (
                        <li key={c.nhan}>
                          {c.href !== null ? (
                            <Link href={c.href} className="pub-menu-con-lk pub-t-body" onClick={dongHet}>
                              {c.nhan}
                            </Link>
                          ) : (
                            <span className="pub-menu-con-lk pub-menu-con-chua-mo pub-t-body">{c.nhan} · Sắp ra mắt</span>
                          )}
                        </li>
                      ))}
                      {m.kieu === "khoa-hoc" && m.hrefOnline ? (
                        <>
                          <li className="pub-menu-con-nhan pub-t-caption">KHOÁ ONLINE</li>
                          {khoaOnline?.diDong}
                          <li>
                            <Link href={m.hrefOnline} className="pub-menu-con-lk pub-t-body">
                              Tất cả khoá online
                            </Link>
                          </li>
                        </>
                      ) : null}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <div className="pub-menu-chan">
            <Link href="/login" rel="nofollow" className="pub-menu-dang-nhap pub-t-body" onClick={dongHet}>
              Đăng nhập
            </Link>
            <Link href={HREF_HOC_THU} className="pub-nut pub-nut--chinh" onClick={dongHet}>
              <span>Đăng ký học thử</span>
            </Link>
            <a href={`tel:${soTho}`} className="pub-menu-dt pub-t-small">
              Tư vấn: {soDienThoai}
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
