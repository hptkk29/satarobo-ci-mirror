/** «Cam kết» (Figma): nền tím đậm, lưới 2×2 bốn cam kết (số lớn + một dòng), chú thích dưới. Mobile một cột. */
export type CamKetProps = { nhan: string; muc: { tieuDe: string; moTa: string }[]; chuThich: string };

export function CamKet({ props }: { props: CamKetProps }) {
  return (
    <section className="pub-sec pub-cam">
      <div className="pub-sec-trong pub-cam-trong">
        <p className="pub-cam-nhan pub-t-body-sb">{props.nhan}</p>
        <ul className="pub-cam-luoi">
          {props.muc.map((m) => (
            <li key={m.tieuDe} className="pub-cam-muc">
              <h3 className="pub-cam-tieu-de pub-t-h1">{m.tieuDe}</h3>
              <p className="pub-cam-mo-ta pub-t-body-l">{m.moTa}</p>
            </li>
          ))}
        </ul>
        {props.chuThich ? <p className="pub-cam-chu-thich pub-t-small">{props.chuThich}</p> : null}
      </div>
    </section>
  );
}
