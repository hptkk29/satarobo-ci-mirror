/**
 * HÌNH DÙNG CHUNG của DISC «Hiểu nhau»: trang công khai và Site phụ huynh vẽ cùng một kết quả bằng cùng một bộ hình.
 * Không giữ trạng thái, không gọi mạng. Mọi câu chữ về con người đến từ máy chủ (`lib/disc/hieu-nhau`).
 */
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { CanhVM, CapVM, ChanDungVM, KhiaCapVM, MaKhia, NetVM, ViTri } from "@/lib/disc/hieu-nhau/kieu";
import "./nha.css";

export type NguoiVe = { readonly id: string; readonly ten: string; readonly mau: string };
export type Mau = Readonly<Record<string, string>>;

/** Màu gắn với NGƯỜI, không gắn với nhóm DISC: mẹ, bố, người lớn khác, rồi từng con theo thứ tự trong nhà. */
export function mauCaNha(ds: readonly { id: string; laTre: boolean; vai: string }[]): Mau {
  let con = 0;
  return Object.fromEntries(ds.map((n) => [n.id, n.laTre ? `p-c${(con++ % 4) + 1}` : n.vai === "me" ? "p-me" : n.vai === "bo" ? "p-bo" : "p-lon"]));
}

/**
 * Chữ nằm vừa trong vòng tròn, luôn là một TỪ TRỌN VẸN khi có thể: cả tên nếu ngắn, không thì tên gọi (từ cuối, kèm số thứ tự nếu có). Âm tiết dài nhất
 * của tiếng Việt có 7 chữ («Nghiêng»). Không lấy họ thay cho tên.
 * Không từ nào vừa ⇒ chữ cái đầu của từng từ. Tên đầy đủ luôn nằm cạnh vòng, không chỉ dựa vào chữ này.
 */
export function chuVong(ten: string): string {
  const t = ten.trim().normalize("NFC");
  if (t.length <= 6) return t;
  const tu = t.split(/\s+/);
  const so = /^\d+$/.test(tu[tu.length - 1]!) && tu.length > 1 ? ` ${tu.pop()}` : "";
  const goi = tu[tu.length - 1]! + so;
  return goi.length <= 7 ? goi : tu.map((x) => x[0]!.toLocaleUpperCase("vi-VN")).join("").slice(0, 3);
}

/** Cỡ chữ theo độ dài, để tên 5–6 chữ không chạm viền vòng tròn. */
export const lopChu = (chu: string) => (chu.length > 4 ? " dai" : "");

export function Vong({ ten, mau, co = "", trong = false }: { ten: string; mau: string; co?: "" | "xs" | "s" | "m"; trong?: boolean }) {
  return (
    <b className={`dn-v ${co} ${mau}${trong ? " trong" : ""}${lopChu(chuVong(ten))}`} aria-hidden="true">
      {chuVong(ten)}
    </b>
  );
}

export const Cau = ({ children }: { children: ReactNode }) => <q className="dn-q">{children}</q>;

export function Gap({ ten, children, mo = false }: { ten: string; children: ReactNode; mo?: boolean }) {
  return (
    <details className="dn-gap" open={mo || undefined}>
      <summary>
        {ten}
        <ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

const COT = (v: ViTri) => (v === "L" ? 0 : v === "R" ? 2 : 1);

function Hang({ l, r, children, chon, onChon, ten }: { l: string; r: string; children: ReactNode; chon?: boolean; onChon?: () => void; ten: string }) {
  const than = (
    <>
      <span className="l">{l}</span>
      <span className="r">{r}</span>
      <span className="dn-day">{children}</span>
    </>
  );
  return onChon ? (
    <button type="button" className="dn-hg" aria-pressed={chon} aria-label={ten} onClick={onChon}>
      {than}
    </button>
  ) : (
    <div className="dn-hg" role="img" aria-label={ten}>
      {than}
    </div>
  );
}

/** Hai người trên cùng một trục, chỉ các khía cạnh đủ căn cứ. */
export function TrucHaiNguoi({ cap, mau, chon, onChon }: { cap: CapVM; mau: Mau; chon?: MaKhia | null; onChon?: (k: MaKhia) => void }) {
  const cho = (v: ViTri) => (v === "L" ? 0 : v === "R" ? 1 : 2);
  const doc = (d: KhiaCapVM, v: ViTri) => [d.nhanL, d.nhanR, "chưa nghiêng rõ"][cho(v)]!.toLowerCase();
  return (
    <div className="dn-truc" role="group" aria-label={`${cap.a.ten} và ${cap.b.ten} trên từng khía cạnh`}>
      {cap.khia
        .filter((d) => d.canh)
        .map((d) => {
          const [a, b] = [COT(d.a), COT(d.b)];
          const m = Math.min(a, b);
          return (
            <Hang key={d.khia} l={d.nhanL} r={d.nhanR} ten={`${d.khi}: ${cap.a.ten} ${doc(d, d.a)}, ${cap.b.ten} ${doc(d, d.b)}`} chon={chon === d.khia} onChon={onChon && (() => onChon(d.khia))}>
              <i style={{ left: `${m * 50}%`, width: `${Math.abs(a - b) * 50}%` }} />
              <span className={`dn-cho c${a}${a === b ? " sat1" : ""}`}>
                <Vong ten={cap.a.ten} mau={mau[cap.a.id]!} co="s" />
              </span>
              <span className={`dn-cho c${b}${a === b ? " sat2" : ""}`}>
                <Vong ten={cap.b.ten} mau={mau[cap.b.id]!} co="s" />
              </span>
            </Hang>
          );
        })}
    </div>
  );
}

export function TrucMotNguoi({ cd, mau }: { cd: ChanDungVM; mau: string }) {
  return (
    <div className="dn-truc" role="group" aria-label={`${cd.nguoi.ten} trên từng khía cạnh`}>
      {cd.net.map((n) => (
        <Hang key={n.khia} l={n.nhanL} r={n.nhanR} ten={`${n.khi}: ${n.nhan}`}>
          <span className={`dn-cho c${COT(n.o)}`}>
            <Vong ten={cd.nguoi.ten} mau={mau} co="s" />
          </span>
        </Hang>
      ))}
    </div>
  );
}

/** Nên tránh / nên nói của một cảnh, màu theo người nói. */
export function HaiCachNoi({ canh, cap, mau }: { canh: CanhVM; cap: CapVM; mau: Mau }) {
  const ten = canh.aiNoi === cap.b.id ? cap.b.ten : cap.a.ten;
  return (
    <div className="dn-noi">
      <div className="tranh">
        <span className="dn-nho">Nên tránh nói</span>
        <Cau>{canh.thuongNoi}</Cau>
      </div>
      <div className={`nen ${mau[canh.aiNoi] ?? mau[cap.a.id]}`}>
        <span className="dn-nho">{ten} nên thử nói</span>
        <Cau>{canh.thuNoi}</Cau>
      </div>
    </div>
  );
}

/** Tên theo vai («Mẹ», «Bé 1») viết thường khi đứng giữa câu; tên riêng giữ nguyên. */
export const tenGiuaCau = (t: string) => (/^(?:(?:Bé|Con)(?: \d+)?|Mẹ|Bố|Ông|Bà)$/.test(t) ? thuongDau(t) : t);
const thuongDau = (s: string) => (s ? s.charAt(0).toLocaleLowerCase("vi-VN") + s.slice(1) : s);

/** Một câu: hai người giống hay khác nhau ở đâu, đúng nhãn hành vi suy từ câu trả lời của từng người. */
export const cauKhacBiet = (c: CanhVM, cap: Pick<CapVM, "a" | "b">) => `${cap.a.ten} ${thuongDau(c.nhanA)}, ${tenGiuaCau(cap.b.ten)} ${thuongDau(c.nhanB)}.`;

/** Một nhận xét, năm ý ngắn: điểm khác biệt · tình huống · nên tránh nói · nên thử nói · hành động. */
export function NhanXet({ canh, cap, mau }: { canh: CanhVM; cap: CapVM; mau: Mau }) {
  return (
    <div className="dn-nx">
      <p>
        <span className="dn-nho">{canh.giong ? "Điểm giống nhau" : "Điểm khác biệt"}</span>
        {cauKhacBiet(canh, cap)}
      </p>
      <p>
        <span className="dn-nho">Tình huống dễ xảy ra</span>
        {canh.viDu}
      </p>
      <HaiCachNoi canh={canh} cap={cap} mau={mau} />
      <p>
        <span className="dn-nho">Hành động</span>
        {canh.viecA}
      </p>
    </div>
  );
}

export const canhCua = (cap: CapVM, k: MaKhia | null): CanhVM | null => cap.khia.find((d) => d.khia === k)?.canh ?? cap.khia.find((d) => d.khia === cap.chinh)?.canh ?? null;

/** Hai chiều: A thử gì với B, và B thử gì với A. */
export function HaiChieu({ canh, cap, mau }: { canh: CanhVM; cap: CapVM; mau: Mau }) {
  const ben = [
    { n: cap.a, kia: cap.b, nhan: canh.nhanA, nghi: canh.nghiA, viec: canh.viecA },
    { n: cap.b, kia: cap.a, nhan: canh.nhanB, nghi: canh.nghiB, viec: canh.viecB },
  ];
  return (
    <div className="dn-chieu">
      {ben.map((x) => (
        <div key={x.n.id} className={mau[x.n.id]}>
          <p className="dn-ai">
            <Vong ten={x.n.ten} mau={mau[x.n.id]!} co="xs" />
            <span>
              {x.n.ten} với {x.kia.ten}: {x.nhan}
            </span>
          </p>
          <div>
            <span className="dn-nho">Có thể nghĩ</span>
            <Cau>{x.nghi}</Cau>
          </div>
          <p>
            <span className="dn-nho">Nên thử</span>
            {x.viec}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Phần phân tích sâu của một người: năm mục, điểm mạnh, chỗ cần hỗ trợ, câu trả lời làm căn cứ. */
export function MucSau({ ds }: { ds: readonly ChanDungVM[] }) {
  return (
    <>
      <Gap ten="Giao tiếp, động lực, học tập">
        <div className="dn-cot2">
          {ds.map((c) => (
            <div key={c.nguoi.id}>
              <h3 className="dn-h3">{c.nguoi.ten}</h3>
              <ul>
                {c.muc.map((m) => (
                  <li key={m.ten}>
                    <b>{m.ten}.</b> {m.chu}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Gap>
      <Gap ten="Điểm mạnh và chỗ cần hỗ trợ">
        <div className="dn-cot2">
          {ds.map((c) => (
            <div key={c.nguoi.id}>
              <h3 className="dn-h3">{c.nguoi.ten}</h3>
              <ul>
                {c.manh.map((m) => (
                  <li key={m}>{m}</li>
                ))}
                {c.hoTro.map((m) => (
                  <li key={m}>
                    <b>Cần hỗ trợ.</b> {m}
                  </li>
                ))}
              </ul>
              {c.manh.length + c.hoTro.length === 0 ? <p className="dn-phu">Câu trả lời chưa nghiêng rõ về phía nào.</p> : null}
            </div>
          ))}
        </div>
      </Gap>
      <Gap ten="Câu trả lời làm căn cứ">
        <div className="dn-cot2">
          {ds.map((c) => (
            <div key={c.nguoi.id}>
              <h3 className="dn-h3">{c.nguoi.ten}</h3>
              <ul>
                {c.net.map((n) => (
                  <li key={n.khia}>
                    <b>{n.nhan}</b>
                    {n.mong ? " (cần quan sát thêm)" : ""}
                    {n.canCu.map((q) => (
                      <span key={q.cau} className="dn-nho">
                        {q.cau}: {q.dap}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Gap>
    </>
  );
}

/* ── Bản đồ ──────────────────────────────────────────────────────────────── */
export type DiemBanDo = NguoiVe & { readonly laTre: boolean; /** Chưa có hồ sơ: vòng nét đứt. */ readonly trong?: boolean; readonly thu?: boolean; readonly phu?: string; readonly nhanDoc?: string; readonly tinh?: boolean };
/** Nửa bề ngang nhãn trên đường nối (px), ước theo số chữ ở cỡ 15–16px, gồm đệm hai bên. */
export const nuaNhan = (nhan: string) => Math.round(nhan.length * 4 + 20);
/** Nhãn dài ở sát mép bản đồ thì lùi vào trong, không tràn khỏi khung trên điện thoại hẹp. */
export const traiNhan = (x: number, nhan: string) => `clamp(${nuaNhan(nhan)}px, ${x}%, calc(100% - ${nuaNhan(nhan)}px))`;

export type NoiBanDo = { readonly a: string; readonly b: string; readonly nhan: string };

const HANG_X: Readonly<Record<number, readonly number[]>> = { 1: [50], 2: [22, 78], 3: [14, 50, 86], 4: [11, 37, 63, 89] };
const HANG_Y: Readonly<Record<number, readonly number[]>> = { 1: [46], 2: [25, 75], 3: [14, 50, 86], 4: [11, 37, 63, 89] };
/** Người lớn hàng trên, con hàng dưới. Nhà đông (nhóm quá 4 người) thì mỗi hàng tối đa 3 để vòng và tên không chồng nhau trên điện thoại. */
export function hangCua<T extends { readonly laTre: boolean }>(ds: readonly T[]): readonly (readonly T[])[] {
  const nhom = [ds.filter((d) => !d.laTre), ds.filter((d) => d.laTre)].filter((n) => n.length > 0);
  const toiDa = nhom.some((n) => n.length > 4) ? 3 : 4;
  return nhom.flatMap((n) => {
    const soHang = Math.ceil(n.length / toiDa);
    const moi = Math.ceil(n.length / soHang);
    return Array.from({ length: soHang }, (_, i) => n.slice(i * moi, (i + 1) * moi));
  });
}
export function viTri(ds: readonly { id: string; laTre: boolean }[]): Record<string, readonly [number, number]> {
  const ra: Record<string, readonly [number, number]> = {};
  const hang = hangCua(ds);
  hang.forEach((h, r) => {
    const y = HANG_Y[hang.length]?.[r] ?? 8 + (84 * r) / Math.max(1, hang.length - 1);
    h.forEach((d, i) => {
      // So le nhẹ khi chỉ có một, hai hàng, để đường nối không chồng lên nhau.
      const le = i % 2 === 0 || hang.length > 2 ? 0 : h.length > 2 ? 12 : 4;
      ra[d.id] = [HANG_X[h.length]![i]!, h[0]!.laTre && hang.length === 2 ? y - le : y + le];
    });
  });
  return ra;
}

export function BanDo({ diem, noi, chon = [], sang = null, onDiem, onNoi }: { diem: readonly DiemBanDo[]; noi: readonly NoiBanDo[]; chon?: readonly string[]; /** Cặp được tô sáng (gợi ý đang mời). */ sang?: string | null; onDiem?: (id: string) => void; onNoi?: (n: NoiBanDo) => void }) {
  const vt = viTri(diem);
  const duong = diem.flatMap((p, i) =>
    diem.slice(i + 1).map((q) => {
      const n = noi.find((x) => (x.a === p.id && x.b === q.id) || (x.a === q.id && x.b === p.id)) ?? null;
      const trong = !!(p.trong && !p.thu) || !!(q.trong && !q.thu);
      const on = chon.length === 2 && chon.includes(p.id) && chon.includes(q.id);
      const lq = (chon.length === 1 && (chon.includes(p.id) || chon.includes(q.id))) || p.thu || q.thu || sang === [p.id, q.id].sort().join("|");
      return { k: `${p.id}|${q.id}`, p: vt[p.id]!, q: vt[q.id]!, n, lop: on ? "on" : trong ? "mo" : lq ? "lq" : "" };
    }),
  );
  // Nhãn chỉ hiện khi đọc được: ít người, hoặc các đường của người đang chọn.
  const hienNhan = (d: (typeof duong)[number]) => d.n && d.n.nhan && (d.lop === "on" || (chon.length === 1 ? d.lop === "lq" : diem.length <= 3));
  return (
    <div className={`dn-bando${hangCua(diem).length > 2 ? " cao" : ""}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {duong.map((d) => (
          <line key={d.k} className={d.lop} x1={d.p[0]} y1={d.p[1]} x2={d.q[0]} y2={d.q[1]} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {duong.filter(hienNhan).map((d) => {
        const st = { left: traiNhan((d.p[0] + d.q[0]) / 2, d.n!.nhan), top: `${(d.p[1] + d.q[1]) / 2}%` };
        const on = d.lop === "on" || !onNoi;
        return onNoi ? (
          <button key={d.k} type="button" className={`dn-noi-nhan${on ? " on" : ""}`} style={st} onClick={() => onNoi(d.n!)}>
            {d.n!.nhan}
          </button>
        ) : (
          <span key={d.k} className="dn-noi-nhan on" style={st}>
            {d.n!.nhan}
          </span>
        );
      })}
      {diem.map((d) => {
        const [x, y] = vt[d.id]!;
        // Dưới vòng là hai từ cuối của tên; tên đầy đủ có ở nhãn đọc màn hình và ở khung bên cạnh.
        const ten = chuVong(d.ten) === d.ten.trim() ? null : d.ten.trim().split(/\s+/).slice(/\d$/.test(d.ten.trim()) ? -3 : -2).join(" ");
        const phu = [ten, d.phu].filter(Boolean);
        const lop = `dn-diem${y < 50 ? " tren" : ""}`;
        const than = (
          <>
            <b className={`dn-v m ${d.mau}${d.trong ? " trong" : ""}${d.thu ? " thu" : ""}${lopChu(chuVong(d.ten))}`}>{chuVong(d.ten)}</b>
            {phu.length ? (
              <small>
                {phu.map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </small>
            ) : null}
          </>
        );
        return onDiem && !d.tinh ? (
          <button key={d.id} type="button" className={lop} style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={d.trong && !d.thu ? undefined : chon.includes(d.id) || !!d.thu} aria-label={d.nhanDoc ?? d.ten} onClick={() => onDiem(d.id)}>
            {than}
          </button>
        ) : (
          <span key={d.id} className={lop} style={{ left: `${x}%`, top: `${y}%` }}>
            {than}
          </span>
        );
      })}
    </div>
  );
}

export const netTop = (cd: ChanDungVM): readonly NetVM[] => cd.net.slice(0, 3);
