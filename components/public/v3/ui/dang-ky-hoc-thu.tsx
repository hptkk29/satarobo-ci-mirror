"use client";

/**
 * Popup «Đăng ký học thử» / «Nhận tư vấn» của các trang khoá học V3 (Figma 246:128613, 246:128669, 246:128725). Client island: các khối trong `sections/**`
 * là Server Component nên CTA của chúng là LIÊN KẾT thường (`/lien-he?free-trial=true`, `/lien-he?subject=tu-van-lo-trinh`) — không JS vẫn đi tới form /lien-he.
 * Island này bắt click các liên kết đó NẰM TRONG thân trang V3 (`[data-pub3-khoi]`; header/footer không bị đụng) và mở popup.
 *
 * Gửi lead: NGUYÊN hợp đồng `POST /api/leads` qua `dungPayloadLienHe` (`lib/lead/payload-lien-he.ts`, dùng chung với form /lien-he V2) — KHÔNG sửa validators.
 * Nguồn lead GIỮ như V2: `source` = slug khoá (trang danh sách: "lien-he") và ghi chú «[ĐĂNG KÝ HỌC THỬ TỪ TRANG …] / Khóa quan tâm: …» nguyên văn — đi qua hai tham số TUỲ CHỌN
 * `nguon` / `ghiChu` của `dungPayloadLienHe` (mặc định vẫn "lien-he" cho /lien-he); lưới `[PUB3-KH-GOLD]` chụp payload V2 và popup này phải ra đúng. PII: giá trị người dùng nhập chỉ đi vào body gửi lên API; không log, không ghi nơi khác.
 * Ô đồng ý Chính sách bảo mật BẮT BUỘC; ô bẫy bot `website` giữ như V2.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { TriangleAlert, X } from "lucide-react";
import { dungPayloadLienHe } from "@/lib/lead/payload-lien-he";
import { SATA_ROBO_LOCATIONS } from "@/lib/locations";
import { readAttribution } from "@/lib/marketing/attribution";
import { isValidPhoneVN } from "@/lib/phone";
import { DuongDan } from "./duong-dan";
import { Nut } from "./nut";
import { ONhap } from "./o-nhap";
import "./pub3-dang-ky.css";

type Kieu = "hoc-thu" | "tu-van";

const CO_SO = SATA_ROBO_LOCATIONS.filter((l) => l.status === "operational").map((l) => ({ ma: l.code, nhan: `${l.name.split(" - ")[0] ?? l.name} - ${l.address}` }));

const NOI_DUNG: Record<Kieu, { tieuDe: string; moTa: string; nut: string }> = {
  "hoc-thu": { tieuDe: "ĐĂNG KÝ CHO CON HỌC THỬ MIỄN PHÍ", moTa: "Con học một buổi 1 kèm 1 với giáo viên, ba mẹ ngồi xem cùng. Tư vấn viên gọi lại trong khoảng 30 phút.", nut: "Gửi đăng ký" },
  "tu-van": { tieuDe: "NHẬN TƯ VẤN LỘ TRÌNH", moTa: "Để lại số điện thoại, tư vấn viên gọi lại trong khoảng 30 phút để giúp ba mẹ chọn khoá và lịch học phù hợp.", nut: "Gửi yêu cầu tư vấn" },
};

const TRONG: { con: string; sdt: string; cs: string; dongY: boolean; bay: string } = { con: "", sdt: "", cs: CO_SO[0]?.ma ?? "", dongY: false, bay: "" };

/** Đọc cookie theo tên (chuỗi rỗng khi không có). */
const cookie = (ten: string) => document.cookie.match(new RegExp(`(^| )${ten}=([^;]+)`))?.[2] ?? "";

/** Kiểu liên kết CTA → kiểu popup; `null` khi không phải CTA đăng ký. Chỉ nhận đường `/lien-he` (đúng đích mà các khối V3 dùng). */
function kieuCuaLienKet(a: HTMLAnchorElement): Kieu | null {
  let u: URL;
  try {
    u = new URL(a.href, window.location.href);
  } catch {
    return null;
  }
  if (u.origin !== window.location.origin || u.pathname !== "/lien-he") return null;
  if (u.searchParams.get("free-trial") === "true") return "hoc-thu";
  if (u.searchParams.get("subject") === "tu-van-lo-trinh") return "tu-van";
  return null;
}

export function DangKyHocThu({ khoaSlug, khoaTen }: { khoaSlug: string | null; khoaTen: string }) {
  const [kieu, setKieu] = useState<Kieu | null>(null);
  const [xong, setXong] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [form, setForm] = useState(TRONG);
  const tuLucMo = useRef(0);
  const nutMo = useRef<HTMLElement | null>(null);
  const hop = useRef<HTMLDivElement | null>(null);

  const dong = useCallback(() => {
    setKieu(null);
    nutMo.current?.focus();
  }, []);

  // Bắt click CTA trong thân trang V3 (uỷ quyền sự kiện ở document; click có phím bổ trợ / chuột giữa đi như liên kết thường).
  // PHẢI ở pha CAPTURE + `stopPropagation`: CTA là `<Link>` của Next (Nut → DuongDan); handler của Link chạy ở pha bubble trong cây React và tự `preventDefault` + `router.push`,
  // nên bắt ở bubble (và bỏ qua `defaultPrevented`) thì sau hydrate CTA đi /lien-he thay vì mở popup ⇒ MẤT source=slug (QA #1350). Cùng cách popup A2 và form /lien-he.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = e.target;
      if (!(t instanceof Element)) return;
      const a = t.closest("[data-pub3-khoi] a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      const k = kieuCuaLienKet(a);
      if (!k) return;
      e.preventDefault();
      e.stopPropagation(); // chặn handler của <Link> (không điều hướng)
      nutMo.current = a;
      tuLucMo.current = Date.now();
      setXong(false);
      setLoi(null);
      setKieu(k);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Mở: khoá cuộn nền, đưa tiêu điểm vào ô đầu, Esc đóng, Tab xoay vòng trong hộp.
  useEffect(() => {
    if (!kieu) return;
    const cu = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    hop.current?.querySelector<HTMLElement>("input, button, select")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !dangGui) return dong();
      if (e.key !== "Tab" || !hop.current) return;
      const dsTab = [...hop.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([tabindex='-1']), select")];
      const dau = dsTab[0];
      const cuoi = dsTab[dsTab.length - 1];
      if (!dau || !cuoi) return;
      if (e.shiftKey && document.activeElement === dau) {
        e.preventDefault();
        cuoi.focus();
      } else if (!e.shiftKey && document.activeElement === cuoi) {
        e.preventDefault();
        dau.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = cu;
      document.removeEventListener("keydown", onKey);
    };
  }, [kieu, dangGui, dong]);

  async function gui(e: FormEvent) {
    e.preventDefault();
    if (dangGui || !kieu) return;
    if (form.con.trim().length < 2) return setLoi("Nhập họ và tên con (ít nhất 2 ký tự).");
    if (!isValidPhoneVN(form.sdt)) return setLoi("Số điện thoại chưa đúng. Ví dụ: 0912 345 678.");
    if (!form.dongY) return setLoi("Ba mẹ tích vào ô đồng ý Chính sách bảo mật để gửi.");
    setLoi(null);
    setDangGui(true);
    const coSo = CO_SO.find((c) => c.ma === form.cs);
    const slug = khoaSlug ?? "lien-he";
    const eventId = `hoc-thu-${slug}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const ghiChu = [`[${kieu === "hoc-thu" ? "ĐĂNG KÝ HỌC THỬ" : "NHẬN TƯ VẤN"} TỪ TRANG ${khoaSlug ? `/khoa-hoc/${khoaSlug}` : "/khoa-hoc"}]`, khoaSlug ? `Khóa quan tâm: ${khoaTen}` : null]
      .filter(Boolean)
      .join("\n");
    const payload = dungPayloadLienHe({
      giaTri: { hoTenCon: form.con, sdt: form.sdt, coSo: coSo?.nhan, website: form.bay, dongYCsbm: form.dongY },
      bien: "popup",
      searchParams: new URLSearchParams(window.location.search),
      nguon: slug,
      ghiChu,
      attribution: readAttribution(),
      centerCode: coSo?.ma,
      eventId,
      timeOnPage: Math.floor((Date.now() - tuLucMo.current) / 1000),
      landingPage: window.location.href,
      referrer: document.referrer || undefined,
      fbp: cookie("_fbp"),
      fbc: cookie("_fbc"),
    });
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Lỗi hệ thống");
      if (typeof window.fbq === "function") window.fbq("track", "Lead", { content_name: khoaTen, content_category: slug, value: 0, currency: "VND" }, { eventID: eventId });
      if (typeof window.gtag === "function") window.gtag("event", "generate_lead", { source: "dang-ky-hoc-thu", course_slug: slug, course_name: khoaTen });
      setXong(true);
      setForm(TRONG);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : "Gửi chưa được, ba mẹ thử lại giúp Sata Robo nhé.");
    } finally {
      setDangGui(false);
    }
  }

  if (!kieu) return null;
  const nd = NOI_DUNG[kieu];
  return (
    <div
      className="pub-hop-nen"
      onClick={(e) => {
        if (e.target === e.currentTarget && !dangGui) dong();
      }}
    >
      <div ref={hop} className="pub-hop" role="dialog" aria-modal="true" aria-labelledby="pub-hop-tieu-de">
        <button type="button" className="pub-hop-dong" onClick={dong} aria-label="Đóng">
          <X size={20} aria-hidden="true" />
        </button>
        {xong ? (
          <div className="pub-hop-xong">
            <h2 id="pub-hop-tieu-de" className="pub-hop-h pub-t-h3">
              ĐÃ NHẬN ĐĂNG KÝ
            </h2>
            <p className="pub-t-body">Cảm ơn ba mẹ! Sata Robo sẽ gọi lại trong khoảng 30 phút (8h – 21h, Thứ 3 – Chủ nhật).</p>
            <button type="button" className="pub-nut pub-nut--phu" onClick={dong}>
              <span>Đóng</span>
            </button>
          </div>
        ) : (
          <form onSubmit={gui} noValidate className="pub-hop-form">
            <h2 id="pub-hop-tieu-de" className="pub-hop-h pub-t-h3">
              {nd.tieuDe}
            </h2>
            <p className="pub-t-body pub-hop-mo-ta">{nd.moTa}</p>
            {khoaSlug ? (
              <p className="pub-hop-khoa pub-t-small">
                <span>Khoá đang xem</span> <b>{khoaTen}</b>
              </p>
            ) : null}
            <ONhap id="pub-hop-con" nhan="Họ và tên con" required autoComplete="off" placeholder="Ví dụ: Nguyễn Minh Khoa" value={form.con} onChange={(e) => setForm({ ...form, con: e.target.value })} />
            <ONhap id="pub-hop-sdt" nhan="Số di động phụ huynh" required type="tel" inputMode="tel" autoComplete="tel" placeholder="09xx xxx xxx" value={form.sdt} onChange={(e) => setForm({ ...form, sdt: e.target.value })} />
            <div className="pub-o">
              <label htmlFor="pub-hop-cs" className="pub-o-nhan pub-t-label">
                Cơ sở muốn học
              </label>
              <select id="pub-hop-cs" className="pub-o-dieu-khien pub-t-body" value={form.cs} onChange={(e) => setForm({ ...form, cs: e.target.value })}>
                {CO_SO.map((c) => (
                  <option key={c.ma} value={c.ma}>
                    {c.nhan}
                  </option>
                ))}
              </select>
            </div>
            {/* Bẫy bot: người thật không thấy, không tab tới. */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="pub-hop-bay" value={form.bay} onChange={(e) => setForm({ ...form, bay: e.target.value })} />
            <label htmlFor="pub-hop-ok" className="pub-hop-dong-y pub-t-small">
              <input id="pub-hop-ok" type="checkbox" required checked={form.dongY} onChange={(e) => setForm({ ...form, dongY: e.target.checked })} />
              <span>
                Tôi đồng ý với <DuongDan href="/chinh-sach-bao-mat">chính sách bảo mật</DuongDan>.
              </span>
            </label>
            {loi ? (
              <p role="alert" className="pub-o-loi pub-t-caption">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{loi}</span>
              </p>
            ) : null}
            <Nut type="submit" disabled={dangGui}>
              {dangGui ? "Đang gửi…" : nd.nut}
            </Nut>
            <button type="button" className="pub-hop-de-sau pub-t-body-sb" onClick={dong}>
              Để sau
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
