"use client";
/**
 * «BẢN ĐỒ NHÀ MÌNH» (DISC V3, Owner duyệt 30/12/2026) — màn đầu của DISC trong Site phụ huynh.
 * Chạm một người để xem riêng, hai người để xem cặp (hai chiều, lời khuyên khác nhau). Gợi ý, kế hoạch tuần, tình huống đều dựng từ dữ liệu thật của sổ
 * (`dungManNha`); người CHƯA LÀM là vòng nét đứt, chạm là vào câu 1 của đúng người đó. Người đã có kết quả cũ là vòng đặc, chạm là xem kết quả ấy. Không điểm hoàn thành, không ép làm đủ.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";

import { ghiDauVetAction, luuThanhVienAction } from "@/app/(portal)/portal/disc/_actions-so";
import { BanDo, Cau, Gap, HaiChieu, MucSau, NhanXet, TrucHaiNguoi, Vong, canhCua, mauCaNha, tenGiuaCau, type DiemBanDo, type Mau } from "@/components/disc-nha/hinh";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { CapCuVM, CapVM, ChanDungVM, GoiYVM, KeHoachTuanVM, LanChuaRoVM, MaKhia, NguoiNhaVM, NguoiVM, NhaVM } from "@/lib/disc/hieu-nhau/kieu";

import { CAU_CHUA_RO } from "@/lib/disc/so-gia-dinh/kieu";
import { XoaLanLam } from "./xoa-lan-lam";

const nho = tenGiuaCau;
const duongCap = (c: { a: NguoiVM; b: NguoiVM }) => `/portal/disc?muc=the-cap&a=${encodeURIComponent(c.a.id)}&b=${encodeURIComponent(c.b.id)}`;
type Che = "xem" | "hai-con" | "ke-hoach";

export function BanDoNha({ nha }: { nha: NhaVM }) {
  const router = useRouter();
  const [chon, setChon] = useState<readonly string[]>([]);
  const [khia, setKhia] = useState<MaKhia | null>(null);
  const [che, setChe] = useState<Che>("xem");
  const [an, setAn] = useState<ReadonlySet<string>>(new Set());
  const [thu, setThu] = useState<ReadonlySet<string>>(new Set(nha.daThu));
  const [phanHoi, setPhanHoi] = useState<Readonly<Record<string, string>>>(nha.phanHoi);
  const [loi, setLoi] = useState("");
  const [cho, chay] = useTransition();

  // Vai còn trống trong nhà (mẹ / bố) hiện thành vòng nét đứt; chưa tạo thành viên nào cho tới khi ba mẹ bấm.
  const vaiTrong = nha.goiY.flatMap((g) => (g.loai === "lam-bai" && g.nguoi.id === null && g.nguoi.vai && !an.has(g.ma) ? [{ id: `vai:${g.nguoi.vai}`, ten: g.nguoi.ten, vai: g.nguoi.vai as string, laTre: false }] : []));
  const mau: Mau = mauCaNha([...nha.nguoi, ...vaiTrong]);
  const diem: DiemBanDo[] = [
    ...nha.nguoi.map((n) => ({ id: n.id, ten: n.ten, laTre: n.laTre, mau: mau[n.id]!, trong: n.trangThai === "chua", ...(n.trangThai === "chua" ? { phu: "Chưa làm", nhanDoc: `Bắt đầu phần của ${nho(n.ten)}` } : n.trangThai === "cu" ? { phu: "Đã có kết quả" } : n.trangThai === "chua-ro" ? { phu: "Chưa rõ xu hướng" } : {}) })),
    ...vaiTrong.map((v) => ({ id: v.id, ten: v.ten, laTre: false, mau: mau[v.id]!, trong: true, phu: "Chưa làm", nhanDoc: `Bắt đầu phần của ${nho(v.ten)}` })),
  ];
  const goiY = nha.goiY.filter((g) => !an.has(g.ma));
  const cap = chon.length === 2 ? (nha.cap.find((c) => chon.includes(c.a.id) && chon.includes(c.b.id)) ?? null) : null;
  const capCu = chon.length === 2 && !cap ? (nha.capCu.find((c) => chon.includes(c.a.id) && chon.includes(c.b.id)) ?? null) : null;
  const motCu = chon.length === 1 ? nha.nguoi.find((n) => n.id === chon[0] && n.ketQuaCu) : undefined;
  const mot = chon.length === 1 ? nha.chanDung[chon[0]!] : undefined;
  const motRo = chon.length === 1 ? nha.nguoi.find((n) => n.id === chon[0] && n.trangThai === "chua-ro") : undefined;
  /** Hai người đều đã làm mà không có gì chung để so (vd một kết quả cũ, một chưa rõ xu hướng). */
  const haiThieu = chon.length === 2 && !cap && !capCu ? nha.nguoi.filter((n) => chon.includes(n.id)) : [];

  const ghi = (d: { loai: string; khoa: string; giaTri?: string; bo?: boolean }) =>
    chay(async () => {
      const r = await ghiDauVetAction(d);
      if (!r.ok) return setLoi(r.error);
      // Cặp vừa xem / gợi ý vừa ẩn / kế hoạch vừa thêm làm đổi danh sách gợi ý: đọc lại từ sổ, giữ nguyên chỗ đang đứng.
      if (d.loai !== "DA_THU" && d.loai !== "PHAN_HOI") router.refresh();
    });
  const moCap = (c: { a: string; b: string }, k: MaKhia | null = null, m: Che = "xem") => {
    setLoi("");
    setChon([c.a, c.b]);
    setKhia(k);
    setChe(m);
    const ve = nha.cap.find((x) => [x.a.id, x.b.id].includes(c.a) && [x.a.id, x.b.id].includes(c.b));
    if (ve) ghi({ loai: "XEM", khoa: m === "hai-con" ? `haicon:${ve.khoa}` : ve.khoa });
    document.getElementById("ban-do")?.scrollIntoView({ block: "start" });
  };
  const lamBai = (n: { id: string | null; vai: string | null; ten: string }) =>
    chay(async () => {
      setLoi("");
      let id = n.id;
      if (!id && n.vai) {
        const r = await luuThanhVienAction({ ten: n.ten, vaiTro: n.vai, namSinh: null, lop: null, studentId: null });
        if (!r.ok) return setLoi(r.error);
        id = r.id;
      }
      if (id) router.push(`/portal/disc/lam-bai?nguoi=${encodeURIComponent(id)}&mo=1`);
    });
  const chamNguoi = (id: string) => {
    const v = vaiTrong.find((x) => x.id === id);
    if (v) return lamBai({ id: null, vai: v.vai, ten: v.ten });
    const n = nha.nguoi.find((x) => x.id === id);
    if (!n) return;
    if (n.trangThai === "chua") return lamBai({ id, vai: null, ten: n.ten });
    setLoi("");
    setChe("xem");
    setKhia(null);
    if (chon.includes(id)) return setChon(chon.filter((x) => x !== id));
    if (chon.length === 1) return moCap({ a: chon[0]!, b: id });
    setChon([id]);
  };
  const lamGoiY = (g: GoiYVM) => {
    if (g.loai === "lam-bai") return lamBai(g.nguoi);
    if (g.loai === "hoat-dong") {
      ghi({ loai: "KE_HOACH", khoa: g.cap });
      return moCap({ a: g.a.id, b: g.b.id }, g.khia, "ke-hoach");
    }
    moCap({ a: g.a.id, b: g.b.id }, g.khia, g.loai === "hai-con" ? "hai-con" : "xem");
  };
  const anGoiY = (g: GoiYVM) => {
    setAn(new Set([...an, g.ma]));
    ghi({ loai: "AN", khoa: g.ma });
  };
  const doiThu = (ma: string) => {
    const co = thu.has(ma);
    const s = new Set(thu);
    if (co) s.delete(ma);
    else s.add(ma);
    setThu(s);
    ghi({ loai: "DA_THU", khoa: ma, ...(co ? { bo: true } : {}) });
  };

  const chinh = goiY[0];
  const sang = chinh && chon.length === 0 ? [chinh.loai === "lam-bai" ? (chinh.nguoi.id ?? `vai:${chinh.nguoi.vai}`) : chinh.a.id, chinh.loai === "lam-bai" ? (chinh.voi?.id ?? "") : chinh.b.id].sort().join("|") : null;
  const coHoSo = nha.nguoi.filter((n) => n.trangThai !== "chua").length;
  const ph = { mau, thu, doiThu, phanHoi, gui: (k: string, v: string) => (setPhanHoi({ ...phanHoi, [k]: v }), ghi({ loai: "PHAN_HOI", khoa: k, giaTri: v })) };

  return (
    <div className={`${LOP_GGD2} dn dn-ph mx-auto w-full max-w-[1160px]`} data-testid="ban-do-nha">
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 24px", alignItems: "end", marginBottom: 14 }}>
        <div>
          <h1 className="dn-h1">Bản đồ nhà mình</h1>
          <p className="dn-phu">{coHoSo > 1 ? "Chạm một người để xem riêng, hai người để xem cặp." : coHoSo === 1 ? "Thêm một người nữa là xem được cặp đầu tiên." : "Chưa ai có hồ sơ. Chạm một vòng để bắt đầu."}</p>
        </div>
        {nha.keHoach.length ? (
          <a className="dn-lk" href="#ke-hoach-tuan">
            Kế hoạch tuần này của nhà mình
          </a>
        ) : null}
      </header>
      <div id="ban-do" className="dn-b-ph" style={{ scrollMarginTop: 80 }}>
        <div className="dn-dem dn-cv">
          <BanDo diem={diem} noi={nha.cap.map((c) => ({ a: c.a.id, b: c.b.id, nhan: c.nhan }))} chon={chon} sang={sang} onDiem={(id) => void chamNguoi(id)} onNoi={(n) => moCap(n)} />
        </div>
        <section className="dn-panel" aria-live="polite" aria-busy={cho}>
          {cap ? (
            <PanelCap key={cap.khoa + che} cap={cap} khia={khia} che={che} keHoach={nha.keHoach.find((k) => k.cap === cap.khoa) ?? null} chanDung={nha.chanDung} onKeHoach={() => (ghi({ loai: "KE_HOACH", khoa: cap.khoa }), setChe("ke-hoach"))} {...ph} />
          ) : capCu ? (
            <PanelCapCu c={capCu} cho={cho} onLam={(n) => void lamBai({ id: n.id, vai: null, ten: n.ten })} />
          ) : motCu ? (
            <PanelNguoiCu n={motCu} mau={mau} cho={cho} onLam={() => void lamBai({ id: motCu.id, vai: null, ten: motCu.ten })} />
          ) : motRo ? (
            <PanelNguoiChuaRo n={motRo} cd={mot} mau={mau} cho={cho} onLam={() => void lamBai({ id: motRo.id, vai: null, ten: motRo.ten })} />
          ) : haiThieu.length === 2 ? (
            <>
              <h2 className="dn-h2">
                {haiThieu[0]!.ten} và {nho(haiThieu[1]!.ten)}
              </h2>
              <ThieuDeSo />
            </>
          ) : mot ? (
            <PanelNguoi cd={mot} mau={mau} lanChuaRo={nha.nguoi.find((n) => n.id === mot.nguoi.id)?.chuaRo ?? []} />
          ) : chinh ? (
            <GoiYChinh g={chinh} mau={mau} cho={cho} onLam={() => void lamGoiY(chinh)} onAn={() => anGoiY(chinh)} />
          ) : (
            <>
              <h2 className="dn-h2">Khám phá thêm về gia đình</h2>
              <p>Hôm nay không có gợi ý mới. Chạm hai người để xem lại một cặp.</p>
            </>
          )}
          {!chon.length && goiY.length > 1 ? <GoiYPhu ds={goiY.slice(1)} mau={mau} onLam={(g) => void lamGoiY(g)} /> : null}
          {chon.length ? (
            <button type="button" className="dn-lk" onClick={() => (setChon([]), setChe("xem"))}>
              Về cả nhà
            </button>
          ) : null}
          {loi ? (
            <p className="dn-loi" role="alert">
              {loi}
            </p>
          ) : null}
        </section>
      </div>
      {chon.length && goiY.length ? (
        <section className="dn-muc">
          <h2 className="dn-h2">Khám phá thêm về gia đình</h2>
          <GoiYPhu ds={goiY} mau={mau} onLam={(g) => void lamGoiY(g)} />
        </section>
      ) : null}
      {nha.cap.length + nha.capCu.length ? (
        <section className="dn-muc">
          <h2 className="dn-h2">Từng cặp trong nhà</h2>
          <ul className="dn-sau-cap dn-ds">
            {nha.cap.map((c) => (
              <li key={c.khoa} style={{ borderTop: "1px solid var(--dn-ke)" }}>
                <button type="button" aria-pressed={cap?.khoa === c.khoa} onClick={() => moCap({ a: c.a.id, b: c.b.id })}>
                  <Hai a={c.a} b={c.b} mau={mau} />
                  <span className="t">
                    <b className="ten">
                      {c.a.ten} và {nho(c.b.ten)}
                    </b>
                    <span className="dn-nho">{c.nhan}</span>
                  </span>
                </button>
              </li>
            ))}
            {nha.capCu.map((c) => (
              <li key={c.khoa} style={{ borderTop: "1px solid var(--dn-ke)" }}>
                <button type="button" aria-pressed={capCu?.khoa === c.khoa} onClick={() => moCap({ a: c.a.id, b: c.b.id })}>
                  <Hai a={c.a} b={c.b} mau={mau} />
                  <span className="t">
                    <b className="ten">
                      {c.a.ten} và {nho(c.b.ten)}
                    </b>
                    <span className="dn-nho">Đã có thẻ cặp bốn nhóm</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {nha.tinhHuong.length ? <TroLy nha={nha} mau={mau} phanHoi={phanHoi} gui={ph.gui} /> : null}
      {nha.keHoach.length ? (
        <section id="ke-hoach-tuan" className="dn-muc" style={{ scrollMarginTop: 80 }}>
          <h2 className="dn-h2">Kế hoạch tuần này</h2>
          <div className="dn-cot2">
            {nha.keHoach.map((k) => (
              <div key={k.cap}>
                <h3 className="dn-h3">
                  {k.a.ten} và {nho(k.b.ten)}
                </h3>
                <KeHoach k={k} mau={mau} thu={thu} doiThu={doiThu} />
              </div>
            ))}
          </div>
          <p className="dn-phu">
            Muốn đi đường dài hơn?{" "}
            <Link href="/portal/disc?muc=ke-hoach" className="dn-lk">
              Kế hoạch 7 ngày, 30 ngày và cả năm
            </Link>
          </p>
        </section>
      ) : null}
      <p className="dn-phu" style={{ marginTop: 32 }}>
        DISC mô tả cách cư xử thường ngày. Không chẩn đoán tâm lý, không đo năng lực.{" "}
        <Link href="/portal/disc?muc=bao-cao" className="dn-lk" style={{ fontSize: "inherit" }}>
          Báo cáo bốn nhóm của cả nhà
        </Link>
      </p>
    </div>
  );
}

const Hai = ({ a, b, mau }: { a: NguoiVM; b: NguoiVM; mau: Mau }) => (
  <span className="dn-doi-v">
    <Vong ten={a.ten} mau={mau[a.id]!} co="xs" />
    <Vong ten={b.ten} mau={mau[b.id]!} co="xs" />
  </span>
);

type PropPhanHoi = { mau: Mau; thu: ReadonlySet<string>; doiThu: (ma: string) => void; phanHoi: Readonly<Record<string, string>>; gui: (khoa: string, v: "HOP" | "CHUA_HOP") => void };

/** Một câu hỏi, hai nút. Phản hồi chỉ nằm trong Sổ của gia đình. */
function HopKhong({ khoa, phanHoi, gui }: { khoa: string } & Pick<PropPhanHoi, "phanHoi" | "gui">) {
  return (
    <p className="dn-phu" style={{ display: "flex", flexWrap: "wrap", gap: "0 18px", alignItems: "center" }}>
      Gợi ý này có hợp nhà mình không?
      {(
        [
          ["HOP", "Hợp"],
          ["CHUA_HOP", "Chưa hợp"],
        ] as const
      ).map(([v, t]) => (
        <button key={v} type="button" className="dn-lk" aria-pressed={phanHoi[khoa] === v} style={phanHoi[khoa] === v ? { color: "var(--dn-ink)", fontWeight: 800 } : undefined} onClick={() => gui(khoa, v)}>
          {t}
        </button>
      ))}
    </p>
  );
}

function PanelCap({ cap, khia, che, keHoach, chanDung, onKeHoach, mau, thu, doiThu, phanHoi, gui }: { cap: CapVM; khia: MaKhia | null; che: Che; keHoach: KeHoachTuanVM | null; chanDung: NhaVM["chanDung"]; onKeHoach: () => void } & PropPhanHoi) {
  const [k, setK] = useState<MaKhia | null>(khia ?? cap.chinh);
  const c = canhCua(cap, k);
  const ten = `${cap.a.ten} và ${nho(cap.b.ten)}`;
  if (che === "ke-hoach") {
    return (
      <>
        <h2 className="dn-h2">Kế hoạch tuần này</h2>
        <p className="dn-phu">{ten}</p>
        {keHoach ? <KeHoach k={keHoach} mau={mau} thu={thu} doiThu={doiThu} /> : <p role="status">Đang xếp kế hoạch…</p>}
      </>
    );
  }
  if (!c) {
    return (
      <>
        <h2 className="dn-h2">{ten}</h2>
        <ThieuDeSo />
      </>
    );
  }
  const maThu = `${cap.khoa}:${c.khia}`;
  if (che === "hai-con") {
    return (
      <>
        <h2 className="dn-h2">{cap.khia.find((x) => x.khia === c.khia)?.khi}, hai cách nói</h2>
        <div className="dn-chieu">
          {[cap.a, cap.b].map((n) => {
            const net = chanDung[n.id]?.net.find((x) => x.khia === c.khia);
            return net ? (
              <div key={n.id} className={mau[n.id]}>
                <p className="dn-ai">
                  <Vong ten={n.ten} mau={mau[n.id]!} co="xs" />
                  <span>{net.nhan}</span>
                </p>
                {net.noi ? <Cau>{net.noi}</Cau> : null}
                <p>{net.viec}</p>
              </div>
            ) : null;
          })}
        </div>
        <Gap ten="Khi hai con chơi với nhau">
          <HaiChieu canh={c} cap={cap} mau={mau} />
        </Gap>
      </>
    );
  }
  const da = thu.has(maThu);
  return (
    <>
      <div>
        <h2 className="dn-h2">{ten}</h2>
        <p className="dn-tua">{c.ten}</p>
      </div>
      <NhanXet canh={c} cap={cap} mau={mau} />
      <div className="dn-gy-b">
        <button type="button" className={`dn-nut${da ? "" : " c"}`} aria-pressed={da} onClick={() => doiThu(maThu)}>
          {da ? "Đang thử tối nay" : "Thử tối nay"}
        </button>
        {keHoach ? null : (
          <button type="button" className="dn-lk" onClick={onKeHoach}>
            Xếp thành kế hoạch tuần
          </button>
        )}
      </div>
      <HopKhong khoa={maThu} phanHoi={phanHoi} gui={gui} />
      <Gap ten="Mỗi người nên làm gì" mo>
        <HaiChieu canh={c} cap={cap} mau={mau} />
        {c.mongCanCu ? (
          <p className="dn-phu" style={{ marginTop: 12 }}>
            {c.mongCanCu}
          </p>
        ) : null}
      </Gap>
      <Gap ten={`Hai người trên ${cap.khia.filter((x) => x.canh).length} khía cạnh`}>
        <TrucHaiNguoi cap={cap} mau={mau} chon={c.khia} onChon={setK} />
      </Gap>
    </>
  );
}

const ThieuDeSo = () => (
  <>
    <p className="dn-tua">Chưa đủ dữ liệu để phân tích kết nối</p>
    <p>Hai người chưa có khía cạnh nào cùng trả lời đủ rõ để so. Kết quả của từng người vẫn giữ nguyên. Khi tiện, ba mẹ trả lời thêm cho một trong hai người, không bắt buộc.</p>
  </>
);

/** Các lần chưa rõ của một người: có ngày, xoá được từng lần như mọi lần làm khác. */
function LanChuaRo({ ds }: { ds: readonly LanChuaRoVM[] }) {
  return (
    <ul className="dn-ds" data-testid="lan-chua-ro">
      {ds.map((x) => (
        <li key={x.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 10px" }}>
          <span className="dn-phu">
            Ngày {x.ngay}, {x.gocNhin ? "người lớn trả lời hộ" : "tự làm"}: chưa rõ xu hướng.
          </span>
          <XoaLanLam baiId={x.id} lan={`lần làm ngày ${x.ngay}`} />
        </li>
      ))}
    </ul>
  );
}

/** Đã làm mà câu trả lời chưa nghiêng rõ: nói đúng như vậy, chỉ hiện nét có căn cứ, mời đánh giá lại chứ không bắt. */
function PanelNguoiChuaRo({ n, cd, mau, cho, onLam }: { n: NguoiNhaVM; cd: ChanDungVM | undefined; mau: Mau; cho: boolean; onLam: () => void }) {
  return (
    <>
      <div data-testid="nguoi-chua-ro">
        <h2 className="dn-h2">{n.ten}</h2>
        <p className="dn-tua">{CAU_CHUA_RO}</p>
        <p>Câu trả lời chưa nghiêng rõ về nhóm DISC nào, nên bản đồ không xếp nhóm và không ghi điểm. Đây không phải là làm sai.</p>
      </div>
      {cd?.net.length ? (
        <>
          <h3 className="dn-h3">Điều đọc được từ câu trả lời</h3>
          <Net cd={cd} mau={mau} />
        </>
      ) : null}
      <div>
        <button type="button" className="dn-nut" disabled={cho} onClick={onLam}>
          Đánh giá lại phần của {nho(n.ten)}
        </button>
        <p className="dn-phu">Không bắt buộc. Kết quả đã lưu vẫn giữ nguyên.</p>
      </div>
      <LanChuaRo ds={n.chuaRo} />
    </>
  );
}

const Net = ({ cd, mau }: { cd: ChanDungVM; mau: Mau }) => (
  <div className="dn-chieu">
    {cd.net.slice(0, 3).map((n) => (
      <div key={n.khia} className={mau[cd.nguoi.id]}>
        <span className="dn-nho">{n.khi}</span>
        <b>{n.nhan}</b>
        <p>{n.viec}</p>
        {n.noi ? <Cau>{n.noi}</Cau> : null}
      </div>
    ))}
  </div>
);

/** Kết quả cũ: hiện đúng thứ đang lưu, mời cập nhật chứ không bắt làm lại. */
function PanelNguoiCu({ n, mau, cho, onLam }: { n: NguoiNhaVM; mau: Mau; cho: boolean; onLam: () => void }) {
  const k = n.ketQuaCu!;
  return (
    <>
      <div>
        <h2 className="dn-h2">{n.ten}</h2>
        <p className="dn-tua">{k.nhan}</p>
        <p className="dn-phu">
          {k.gocNhin ? "Kết quả qua góc nhìn của người trong nhà" : "Kết quả tự làm"}, ngày {k.ngay}.
        </p>
      </div>
      <div className="dn-bd">
        {k.diem.map((d) => (
          <div key={d.ten} style={{ display: "contents" }}>
            <span>{d.ten}</span>
            <div role="img" aria-label={`${d.ten}: ${d.v} trên 100`}>
              <i className={mau[n.id]} style={{ width: `${d.v}%` }} />
            </div>
          </div>
        ))}
      </div>
      {n.chuaRo.length ? <LanChuaRo ds={n.chuaRo} /> : null}
      <Link className="dn-nut" href={`/portal/disc?muc=ca-nhan&nguoi=${encodeURIComponent(n.id)}`}>
        Xem báo cáo của {nho(n.ten)}
      </Link>
      <CapNhat chu="Trả lời 16 câu mới là so được từng khía cạnh với người khác. Kết quả này vẫn giữ nguyên trong lịch sử." cho={cho} onLam={onLam} />
    </>
  );
}

function PanelCapCu({ c, cho, onLam }: { c: CapCuVM; cho: boolean; onLam: (n: NguoiVM) => void }) {
  const n = c.canCapNhat[0]!;
  return (
    <>
      <div>
        <h2 className="dn-h2">
          {c.a.ten} và {nho(c.b.ten)}
        </h2>
        <p>Cả hai đã có kết quả bốn nhóm, xem được thẻ cặp ngay.</p>
      </div>
      <Link className="dn-nut" href={duongCap(c)}>
        Xem thẻ cặp
      </Link>
      <CapNhat chu={`Muốn xem hai người khác nhau ở từng khía cạnh thì cần thêm câu trả lời mới của ${c.canCapNhat.map((x) => nho(x.ten)).join(" và ")}.`} cho={cho} onLam={() => onLam(n)} nut={`Cập nhật phần của ${nho(n.ten)}`} />
    </>
  );
}

function CapNhat({ chu, cho, onLam, nut = "Bắt đầu cập nhật" }: { chu: string; cho: boolean; onLam: () => void; nut?: string }) {
  return (
    <div>
      <h3 className="dn-h3">Cập nhật DISC để khám phá thêm</h3>
      <p className="dn-phu">{chu}</p>
      <button type="button" className="dn-lk" disabled={cho} onClick={onLam}>
        {nut}
      </button>
    </div>
  );
}

function PanelNguoi({ cd, mau, lanChuaRo }: { cd: ChanDungVM; mau: Mau; lanChuaRo: readonly LanChuaRoVM[] }) {
  return (
    <>
      <div>
        <h2 className="dn-h2">{cd.dongDau}</h2>
        <p className="dn-phu">Chạm thêm một người để xem cặp.</p>
      </div>
      {cd.net.length ? (
        <Net cd={cd} mau={mau} />
      ) : (
        <p>Từng khía cạnh chưa đủ rõ để nhận xét. Khi tiện, trả lời thêm sẽ đọc được nhiều hơn.</p>
      )}
      <div>
        <MucSau ds={[cd]} />
      </div>
      <Link className="dn-lk" href={`/portal/disc?muc=ca-nhan&nguoi=${encodeURIComponent(cd.nguoi.id)}`}>
        Bốn nhóm DISC và các lần làm trước
      </Link>
      {lanChuaRo.length ? <LanChuaRo ds={lanChuaRo} /> : null}
    </>
  );
}

const haiBen = (g: GoiYVM) => (g.loai === "lam-bai" ? { a: { ten: g.nguoi.ten, id: g.nguoi.id ?? `vai:${g.nguoi.vai}` }, b: g.voi, trong: !g.daCo } : { a: g.a, b: g.b, trong: false });

/** Tên dài thì nhỏ chữ và xuống dòng theo từ, không cắt. */
const coTen = (t: string) => (t.length > 14 ? "rat-dai" : t.length > 6 ? "dai" : undefined);

function GoiYChinh({ g, mau, cho, onLam, onAn }: { g: GoiYVM; mau: Mau; cho: boolean; onLam: () => void; onAn: () => void }) {
  const { a, b, trong } = haiBen(g);
  return (
    <>
      <div className="dn-gy-n" aria-hidden="true">
        <span className={`${mau[a.id] ?? "p-lon"}${trong ? " trong" : ""}`}>
          <b className={coTen(a.ten)}>{a.ten}</b>
        </span>
        {b ? (
          <span className={mau[b.id]}>
            <b className={coTen(b.ten)}>{b.ten}</b>
          </span>
        ) : null}
        <em>{g.nhan}</em>
      </div>
      <div>
        <h2 className="dn-h2">{g.tieuDe}</h2>
        <p>{g.phu}</p>
      </div>
      <div className="dn-gy-b">
        <button type="button" className="dn-nut c" disabled={cho} onClick={onLam}>
          {g.nut}
        </button>
        <button type="button" className="dn-lk" onClick={onAn}>
          Ẩn gợi ý này
        </button>
      </div>
    </>
  );
}

function GoiYPhu({ ds, mau, onLam }: { ds: readonly GoiYVM[]; mau: Mau; onLam: (g: GoiYVM) => void }) {
  return (
    <ul className="dn-ds">
      {ds.map((g) => {
        const { a, b, trong } = haiBen(g);
        return (
          <li key={g.ma}>
            <button type="button" onClick={() => onLam(g)}>
              <span className="dn-doi-v">
                <Vong ten={a.ten} mau={mau[a.id] ?? "p-lon"} co="xs" trong={trong} />
                {b ? <Vong ten={b.ten} mau={mau[b.id]!} co="xs" /> : null}
              </span>
              <span className="t">
                <b className="ten">{g.tieuDe}</b>
                <span className="dn-nho">{g.nhan}</span>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function KeHoach({ k, mau, thu, doiThu }: { k: KeHoachTuanVM; mau: Mau; thu: ReadonlySet<string>; doiThu: (ma: string) => void }) {
  return (
    <>
      <ol className="dn-kh">
        {k.chang.map((c) => {
          const da = thu.has(c.ma);
          return (
            <li key={c.ma}>
              <button type="button" className="o" aria-pressed={da} aria-label={`${c.luc}: ${da ? "đã thử" : "đánh dấu đã thử"}`} onClick={() => doiThu(c.ma)}>
                <Check size={20} aria-hidden="true" />
              </button>
              <p className="dn-ai">
                {c.ai.map((x) => (
                  <Vong key={x.id} ten={x.ten} mau={mau[x.id]!} co="xs" />
                ))}
                {c.luc}
              </p>
              {c.laCauNoi ? <Cau>{c.chu}</Cau> : <p>{c.phu ? <b>{c.chu}</b> : c.chu}</p>}
              {c.phu ? <p className="dn-phu">{c.phu}</p> : null}
            </li>
          );
        })}
      </ol>
      <p className="dn-phu">Thử việc nào hợp là được, không cần làm đủ.</p>
    </>
  );
}

function TroLy({ nha, mau, phanHoi, gui }: { nha: NhaVM; mau: Mau } & Pick<PropPhanHoi, "phanHoi" | "gui">) {
  const [ma, setMa] = useState(nha.tinhHuong[0]!.ma);
  const th = useMemo(() => nha.tinhHuong.find((t) => t.ma === ma) ?? nha.tinhHuong[0]!, [nha.tinhHuong, ma]);
  return (
    <section className="dn-muc">
      <h2 className="dn-h2">Đang gặp chuyện gì với con?</h2>
      <div className="dn-th">
        <div className="dn-th-ds" role="group" aria-label="Tình huống">
          {nha.tinhHuong.map((t) => (
            <button key={t.ma} type="button" aria-pressed={t.ma === th.ma} onClick={() => setMa(t.ma)}>
              {t.ten}
            </button>
          ))}
        </div>
        <div className="dn-th-l" aria-live="polite">
          {th.loi.map((l) => {
            const khoa = `th:${th.ma}:${l.ve.map((v) => v.id).join("~")}`;
            return (
              <article key={khoa}>
                <p className="dn-ai">
                  {l.ve.map((v) => (
                    <Vong key={v.id} ten={v.ten} mau={mau[v.id]!} co="xs" />
                  ))}
                  <span>Với {l.ve.map((v) => nho(v.ten)).join(" và ")}</span>
                </p>
                <p>
                  <span className="dn-nho">Điều có thể đang xảy ra</span>
                  {l.dang}
                </p>
                <p>
                  <span className="dn-nho">Cách nên thử</span>
                  {l.thu}
                </p>
                <div className="dn-noi">
                  <div className={`nen ${mau[l.ve[0]!.id]}`}>
                    <span className="dn-nho">Câu nói có thể dùng</span>
                    <Cau>{l.noi}</Cau>
                  </div>
                </div>
                <p>
                  <span className="dn-nho">Điều nên tránh</span>
                  {l.tranh}
                </p>
                <HopKhong khoa={khoa} phanHoi={phanHoi} gui={gui} />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
