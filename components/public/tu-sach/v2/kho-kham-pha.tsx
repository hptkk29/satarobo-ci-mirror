"use client";
/**
 * «Kho khám phá SataRobo» bản V2: trang kho + các màn của trò «Đưa Robot về trạm năng lượng» (giới thiệu · cách chơi · chọn màn) + câu đố từng câu.
 * (Figma 229:115226 · 115715 · 116043 · 116333 · 117205.) Chỉ đổi giao diện: LUẬT chơi ở engine, đáp án ở `cau-do-mau.ts`.
 * Khác Figma vì mã là vậy: mọi màn đều mở (không khoá), lệnh là Tiến / Quay trái / Quay phải / Lặp. Hoạt động STEM, Robot giấy, bài không cần máy tính
 * là MÓN QUÀ nên không bày ở đây.
 */
import { useEffect, useState } from "react";
import { ArrowRight, Check, Play, RotateCw } from "lucide-react";
import { BanXemTruoc } from "@/components/public/goc-gia-dinh/tro-choi/ban-xem-truoc";
import { docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { CAU_DO_MAU, type CauDoMau } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";
import { SO_LAN_LAP, THAN_LAP_TOI_DA, type ManChoi } from "@/lib/goc-gia-dinh/tro-choi/engine";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { LienMan } from "./lien-man";
import { bieuTuongCauDo, tomTatCauDo } from "./the-cau-do";

/** Khoá nhớ tiến độ 12 màn công khai (thẻ mời chơi ở màn đầu đọc cùng khoá). */
export const KHOA_TIEN_DO_CONG_KHAI = "sr-tro-choi-robot";

export const daQuaHetCacMan = (xong: readonly number[]) => MAN_CHOI.every((m) => xong.includes(m.so));

/** Các màn đã qua trên máy này; đọc lại mỗi khi màn đang xem hiện ra. */
function useDaQua(): readonly number[] {
  const [xong, setXong] = useState<readonly number[]>([]);
  useEffect(() => {
    setXong((docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.xong ?? []).filter((n) => MAN_CHOI.some((m) => m.so === n)));
  }, []);
  return xong;
}

const nhanChoi = (man: ManChoi) => (man.so > 1 ? `Chơi tiếp màn ${man.so}` : "Chơi thử ngay");

export function TrangKho({ man, onChoi }: { man: ManChoi; onChoi: () => void }) {
  return (
    <>
      <section className="tsv-kp-dau" aria-labelledby="tsv-kp-h1">
        <div className="tsv-hop">
          <div>
            <p className="tsv-moi-nhan">Kho khám phá Sata Robo</p>
            <h1 id="tsv-kp-h1">
              <span>Chơi thử,</span> <span>làm thử,</span> <span>nghĩ thử.</span>
            </h1>
            <p>Trò chơi lập trình và câu đố do Sata Robo soạn. Không cần tài khoản.</p>
          </div>
          <img src="/portal/sticker/chao.webp" alt="" width={180} height={180} />
        </div>
      </section>

      <section className="tsv-hop tsv-kp-noi" aria-labelledby="tsv-kp-game">
        <div className="tsv-kp-ban">
          <BanXemTruoc man={man} />
        </div>
        <div className="tsv-kp-chu">
          <p className="tsv-nhan">Trò chơi nổi bật · {MAN_CHOI.length} màn</p>
          <h2 id="tsv-kp-game">Đưa Robot về trạm năng lượng</h2>
          <p>Con xếp khối lệnh, bấm Chạy, xem Robot đi từng bước và sửa lệnh khi Robot đi lạc.</p>
          <div className="tsv-ct-nut">
            <button type="button" className="tsv-nut-cam" onClick={onChoi}>
              {nhanChoi(man)} <ArrowRight size={18} aria-hidden="true" />
            </button>
            <LienMan man={{ khu: "tro-choi" }} className="tsv-nut-vien">
              Giới thiệu trò chơi
            </LienMan>
            <LienMan man={{ khu: "chon-man" }} className="tsv-nut-vien">
              Chọn màn
            </LienMan>
          </div>
        </div>
      </section>

      <section className="tsv-hop tsv-kp-do" aria-labelledby="tsv-kp-do">
        <h2 id="tsv-kp-do">{CAU_DO_MAU.length} câu đố</h2>
        <p>Không tính điểm, không xếp hạng. Chưa đúng thì thử lại.</p>
        <ul>
          {CAU_DO_MAU.map((c, i) => {
            const { hoi, day } = tomTatCauDo(c);
            const BieuTuong = bieuTuongCauDo(c);
            return (
              <li key={c.id}>
                <LienMan man={{ khu: "cau-do", so: i + 1 }}>
                  <span className="tsv-kp-do-hinh" aria-hidden="true">
                    {day ?? <BieuTuong size={40} />}
                  </span>
                  <small>
                    Câu đố {i + 1} / {CAU_DO_MAU.length}
                  </small>
                  <b>{c.nhom}</b>
                  <span className="tsv-do-hoi">{hoi}</span>
                </LienMan>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

const BUOC = [
  [ArrowRight, "Xếp khối lệnh"],
  [Play, "Bấm Chạy"],
  [Check, "Robot về trạm"],
] as const;

export function GioiThieuTroChoi({ man, onChoi }: { man: ManChoi; onChoi: () => void }) {
  const xong = useDaQua();
  return (
    <section className="tsv-hop tsv-gt">
      <div className="tsv-gt-hinh">
        <img src="/portal/sticker/chao.webp" alt="" width={200} height={200} />
        <BanXemTruoc man={man} />
      </div>
      <div className="tsv-gt-chu">
        <p className="tsv-nhan">Kho khám phá · Trò chơi</p>
        <h1>Đưa Robot về trạm năng lượng</h1>
        <ol className="tsv-gt-buoc">
          {BUOC.map(([Hinh, ten]) => (
            <li key={ten}>
              <span aria-hidden="true">
                <Hinh size={26} />
              </span>
              {ten}
            </li>
          ))}
        </ol>
        <button type="button" className="tsv-nut-cam" onClick={onChoi}>
          {nhanChoi(man)} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <div className="tsv-ct-nut">
          <LienMan man={{ khu: "cach-choi" }} className="tsv-nut-vien">
            Cách chơi
          </LienMan>
          <LienMan man={{ khu: "chon-man" }} className="tsv-nut-vien">
            Chọn màn
          </LienMan>
        </div>
        {xong.length ? (
          <p className="tsv-ct-ghi">
            Con đã qua {xong.length}/{MAN_CHOI.length} màn. Tiến độ lưu trên trình duyệt này.
          </p>
        ) : null}
        <div className="tsv-gt-ba-me">
          <b>Dành cho ba mẹ</b>
          <p>Con tập chia đường đi thành từng bước lệnh rồi kiểm tra, sửa lỗi. Trò chơi không xếp hạng và không đánh giá năng lực của con.</p>
        </div>
      </div>
    </section>
  );
}

const LENH_CHOI: readonly (readonly [string, string, string])[] = [
  ["↑", "Tiến", "Robot đi một ô theo hướng đang nhìn."],
  ["↶", "Quay trái", "Robot xoay sang trái, đứng nguyên một chỗ."],
  ["↷", "Quay phải", "Robot xoay sang phải, đứng nguyên một chỗ."],
  ["⟳", "Lặp", `Làm lại một nhóm lệnh ${SO_LAN_LAP.join(" / ")} lần, tối đa ${THAN_LAP_TOI_DA} lệnh trong một khối. Có ở những màn cần tới.`],
];

/** Bốn bước theo khung «Cách chơi» (229:116043); lời mỗi bước theo đúng engine. */
const BUOC_CACH_CHOI: readonly (readonly [string, string, string])[] = [
  ["↑ ↷", "Xếp khối lệnh", "Mỗi lần bấm thêm một khối vào chương trình."],
  ["▶", "Bấm Chạy", "Robot đi theo từng lệnh, từ khối đầu tiên."],
  ["▨", "Tránh ô sọc", "Đụng chướng ngại thì lượt chạy dừng và nói dừng ở lệnh nào. Sửa lệnh rồi thử lại."],
  ["⚡", "Về trạm", "Robot tới trạm năng lượng là xong màn."],
];

export function CachChoi({ man, onChoi }: { man: ManChoi; onChoi: () => void }) {
  return (
    <section className="tsv-hop tsv-cc">
      <h1>Cách chơi</h1>
      <p>Đưa Robot tới trạm năng lượng bằng một chương trình ngắn. Mỗi màn có giới hạn số khối.</p>
      <ol className="tsv-cc-buoc">
        {BUOC_CACH_CHOI.map(([hinh, ten, giai], i) => (
          <li key={ten}>
            <span className="tsv-cc-hinh" aria-hidden="true">
              {hinh}
            </span>
            <b>
              <i aria-hidden="true">{i + 1}</i>
              {ten}
            </b>
            <p>{giai}</p>
          </li>
        ))}
      </ol>
      <h2>Bốn loại khối lệnh</h2>
      <ul>
        {LENH_CHOI.map(([dau, ten, giai]) => (
          <li key={ten}>
            <span aria-hidden="true">{dau}</span>
            <b>{ten}</b>
            <p>{giai}</p>
          </li>
        ))}
      </ul>
      <p>
        Bấm «Chạy» để xem Robot đi hết chương trình, hoặc «Từng bước» để xem từng lệnh. Chạy sai thì sửa khối rồi thử lại. Dùng bàn phím: ↑ tiến, ← → quay,
        Backspace xoá khối cuối.
      </p>
      <button type="button" className="tsv-nut-cam" onClick={onChoi}>
        {nhanChoi(man)} <ArrowRight size={18} aria-hidden="true" />
      </button>
    </section>
  );
}

export function ChonMan({ man, onChonMan }: { man: ManChoi; onChonMan: (so: number) => void }) {
  const xong = useDaQua();
  return (
    <section className="tsv-hop tsv-cm">
      <h1>Chọn màn</h1>
      <p>
        Đã qua {xong.length} / {MAN_CHOI.length} màn · tiến độ lưu trên trình duyệt này. Màn nào cũng mở, con chơi theo thứ tự nào cũng được.
      </p>
      <ol>
        {MAN_CHOI.map((m) => {
          const qua = xong.includes(m.so);
          const dang = m.so === man.so && !qua;
          const trangThai = qua ? "Đã về trạm" : dang && (xong.length > 0 || m.so > 1) ? "Chơi tiếp" : "Chơi";
          return (
            <li key={m.so}>
              <button type="button" className={"tsv-cm-o" + (qua ? " qua" : dang ? " dang" : "")} onClick={() => onChonMan(m.so)} aria-label={`Màn ${m.so}: ${m.ten}. ${trangThai}`}>
                {qua ? <Check size={18} aria-hidden="true" /> : null}
                <b aria-hidden="true">{m.so}</b>
                <small aria-hidden="true">{trangThai}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * «Trò chơi · Hoàn thành» (Figma 229:116894). Chỉ khen khi máy này THẬT SỰ nhớ đủ mọi màn; mở thẳng địa chỉ mà chưa qua hết thì nói còn mấy màn.
 * Không có «huy hiệu» (không có tính năng đó) và không bày Robot giấy (là món quà).
 */
export function HoanThanh({ onChoi }: { onChoi: () => void }) {
  const xong = useDaQua();
  const du = daQuaHetCacMan(xong);
  return (
    <>
      <section className="tsv-ht-dau">
        <div className="tsv-hop">
          <img src={du ? "/portal/sticker/an-mung.webp" : "/portal/sticker/chao.webp"} alt="" width={160} height={160} />
          <h1>{du ? `${MAN_CHOI.length} màn, Robot đã về trạm!` : `Còn ${MAN_CHOI.length - xong.length} màn nữa`}</h1>
          <p>
            {du
              ? "Con đã tự xếp lệnh, phát hiện lệnh sai và sửa lại."
              : `Máy này mới nhớ ${xong.length}/${MAN_CHOI.length} màn đã qua.`}
          </p>
          {du ? null : (
            <button type="button" className="tsv-nut-cam" onClick={onChoi}>
              Chơi tiếp <ArrowRight size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
      <section className="tsv-hop tsv-ht-tiep" aria-labelledby="tsv-ht-tiep">
        <h2 id="tsv-ht-tiep">Thử tiếp?</h2>
        <ul>
          <li>
            <LienMan man={{ khu: "cau-do", so: 1 }}>
              <b>{CAU_DO_MAU[0]!.nhom}</b>
              <small>Câu đố 1 / {CAU_DO_MAU.length}</small>
              <span>
                Chơi câu đố <ArrowRight size={16} aria-hidden="true" />
              </span>
            </LienMan>
          </li>
          <li>
            <LienMan man={{ khu: "chon-man" }}>
              <b>Chơi lại màn con thích</b>
              <small>{MAN_CHOI.length} màn</small>
              <span>
                Chọn màn <ArrowRight size={16} aria-hidden="true" />
              </span>
            </LienMan>
          </li>
        </ul>
      </section>
    </>
  );
}

function CauDo({ c }: { c: CauDoMau }) {
  const [chon, setChon] = useState<number | null>(null);
  const dung = chon === c.dung;
  return (
    <>
      <h2 className="tsv-cau-de">{c.de}</h2>
      <div className="tsv-cau-chon" role="group" aria-label={`Chọn đáp án: ${c.nhom}`}>
        {c.luaChon.map((l, i) => (
          <button key={l} type="button" aria-pressed={chon === i} className={chon === null ? "" : i === chon ? (dung ? "dung" : "sai") : ""} onClick={() => setChon(i)}>
            {l}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {chon === null ? null : dung ? (
          <p className="tsv-cau-giai">
            <b>Đúng rồi.</b> {c.giaiThich}
          </p>
        ) : (
          <details className="tsv-cau-giai">
            <summary>Chưa đúng, con thử chọn lại. Hoặc mở lời giải</summary>
            <p>{c.giaiThich}</p>
          </details>
        )}
      </div>
    </>
  );
}

export function CacCauDo({ so, onDoi }: { so: number; onDoi: (so: number) => void }) {
  const tong = CAU_DO_MAU.length;
  const c = CAU_DO_MAU[so - 1]!;
  return (
    <section className="tsv-hop tsv-cd">
      <div className="tsv-cd-dau">
        <h1 id="tsv-cau-do" tabIndex={-1} className="tsv-nhan">
          Câu đố {so} / {tong} · {c.nhom}
        </h1>
        <span className="tsv-cd-vach" aria-hidden="true">
          {CAU_DO_MAU.map((x, i) => (
            <i key={x.id} className={i < so ? "on" : ""} />
          ))}
        </span>
      </div>
      {/* Cả bốn câu ở lại trong DOM để lật qua lật lại không mất lựa chọn. */}
      {CAU_DO_MAU.map((x, i) => (
        <div key={x.id} hidden={i !== so - 1}>
          <CauDo c={x} />
        </div>
      ))}
      <p className="tsv-cd-hoi">Ba mẹ hỏi con «Vì sao con chọn vậy?» trước khi xem lời giải.</p>
      <div className="tsv-ct-nut">
        {so > 1 ? (
          <button type="button" className="tsv-nut-vien" onClick={() => onDoi(so - 1)}>
            Câu trước
          </button>
        ) : null}
        {so < tong ? (
          <button type="button" className="tsv-nut-vien" onClick={() => onDoi(so + 1)}>
            Câu tiếp theo <ArrowRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <LienMan man={{ khu: "kham-pha" }} className="tsv-nut-vien">
            <RotateCw size={18} aria-hidden="true" /> Về Kho khám phá
          </LienMan>
        )}
      </div>
    </section>
  );
}
