/**
 * BÀN CHƠI THẬT ở trạng thái xuất phát — chỉ để XEM (không phải trò chơi, không nghe sự kiện). Vẽ từ chính `ban` của màn qua `docBanDo`,
 * cùng lớp CSS và cùng Robot chính thức với trò chơi, nên thứ phụ huynh thấy trước đúng là thứ sẽ chơi.
 */
import { docBanDo, khoaO, type ManChoi } from "@/lib/goc-gia-dinh/tro-choi/engine";
import "@/app/(public)/pub-design/tu-sach-tro-choi.css";

export function BanXemTruoc({ man }: { man: ManChoi }) {
  const banDo = docBanDo(man.ban);
  const { x: rx, y: ry, huong } = banDo.batDau;
  return (
    <div
      className="tc-san tc-xem"
      role="img"
      aria-label={`Bàn chơi màn ${man.so}: Robot Sata Robo ở vạch xuất phát, đích là trạm năng lượng.`}
      // Cột khoá bằng nhau: để `1fr` thì cột chứa ô trạm nở theo chữ và bàn mất vuông.
      style={{ gridTemplateColumns: `repeat(${banDo.rong}, minmax(0, 1fr))` }}
      data-testid="tc-xem-truoc"
    >
      {Array.from({ length: banDo.cao }, (_, y) =>
        Array.from({ length: banDo.rong }, (_, x) => {
          const o = khoaO(x, y);
          return (
            <span key={o} className={"tc-o" + (banDo.tuong.has(o) ? " tuong" : "") + (o === banDo.tram ? " tram" : "")} data-o={o}>
              {o === banDo.tram ? <span aria-hidden="true">⚡</span> : null}
              {banDo.pin.includes(o) ? <i className="tc-pin" aria-hidden="true" /> : null}
            </span>
          );
        }),
      )}
      <span className="tc-robot" style={{ width: `${100 / banDo.rong}%`, height: `${100 / banDo.cao}%`, transform: `translate(${rx * 100}%, ${ry * 100}%)` }}>
        <img src="/portal/sticker/chao.webp" alt="" width={64} height={64} />
        <span className="tc-mui" style={{ transform: `rotate(${huong * 90}deg)` }} aria-hidden="true">
          <i />
        </span>
      </span>
    </div>
  );
}
