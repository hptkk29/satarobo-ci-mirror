/** «Nếu con có thể nói với bố mẹ…» — 6 tình huống × 4 xu hướng. Trang mở đầu + mỗi xu hướng hai trang A4 (3 tình huống một trang). */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { CAM_NANG, CAU_RAO_CAM_NANG, MAU_NHOM, TINH_HUONG } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { DongViet, TrangDisc } from "./trang";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";

const TEN_MON = "Nếu con có thể nói với bố mẹ…";

export function CamNang() {
  const robot = hoSoRobotChung();
  const tong = 1 + robot.length * 2;
  return (
    <>
      <TrangDisc mon={TEN_MON} so={1} tong={tong}>
        <h2>Nếu con có thể nói với bố mẹ…</h2>
        <p className="dq-rao">
          <strong>{CAU_RAO_CAM_NANG}</strong>
        </p>
        <p>Cách dùng: tìm xu hướng gần với kết quả của con nhất, đọc đúng tình huống đang gặp, thử một việc. Hợp thì giữ, không hợp thì bỏ. Mỗi người là pha trộn của cả bốn xu hướng, nên đọc trang khác cũng có ích.</p>
        <p>
          <strong>Sáu tình huống:</strong> {TINH_HUONG.map((t) => t.ten.replace(/^Khi /, "")).join(" · ")}.
        </p>
        <div className="dq-hai-cot">
          {robot.map((r) => (
            <section key={r.ma} className="dq-o" style={{ background: MAU_NHOM[r.ma].nen }}>
              <div className="dq-nhom-dau">
                <PubAnh id={ANH_ROBOT[r.ma]} alt="" sizes="60px" loading="eager" />
                <h3>
                  {r.nhanVat} ({r.ten})
                </h3>
              </div>
              <p>{r.loiKhuyen.noiTheNao}</p>
            </section>
          ))}
        </div>
        <div className="dq-o-viet">Nhà mình thấy con gần với xu hướng nào nhất, trong những lúc nào?</div>
      </TrangDisc>
      {robot.flatMap((r, iR) =>
        [TINH_HUONG.slice(0, 3), TINH_HUONG.slice(3)].map((nua, i) => (
          <TrangDisc key={`${r.ma}-${i}`} mon={TEN_MON} so={2 + iR * 2 + i} tong={tong}>
            <div className="dq-bia" style={{ background: MAU_NHOM[r.ma].nen }}>
              <div className="dq-bia-anh mot">
                <PubAnh id={ANH_ROBOT[r.ma]} alt="" sizes="120px" loading="eager" />
              </div>
              <div>
                <h2>
                  {r.nhanVat} · xu hướng {r.ten}
                </h2>
                <p>Gợi ý diễn giải, không phải lời hay suy nghĩ thật của con.</p>
              </div>
            </div>
            {nua.map((th) => {
              const o = CAM_NANG[r.ma][th.id];
              return (
                <section key={th.id} className="dq-th" style={{ borderLeftColor: MAU_NHOM[r.ma].nhan }} data-testid="disc-cam-nang-o">
                  <h3>{th.ten}</h3>
                  <p>
                    <strong>Có thể con muốn nói:</strong> “{o.coThe}”
                  </p>
                  <p>
                    <strong>Ba mẹ thử:</strong> {o.thu}
                  </p>
                  <p>
                    <strong>Một câu có thể nói:</strong> “{o.noi}”
                  </p>
                  <DongViet nhan="Nhà mình thử ngày ……… · Con phản ứng ra sao:" />
                </section>
              );
            })}
          </TrangDisc>
        )),
      )}
    </>
  );
}
