import "@/components/public/nap-token-v3";
import "@/components/public/dau-tu/dau-tu.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { docLoiMoi, NDA } from "@/lib/dau-tu/bao-mat";
import { isDauTuNdaEnabled } from "@/lib/flags";
import { xacNhanAction } from "./_actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thoả thuận bảo mật — Sata Robo", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function TrangBaoMat({ params, searchParams }: { params: Promise<{ ma: string }>; searchParams: Promise<{ kq?: string }> }) {
  if (!isDauTuNdaEnabled()) notFound();
  const { ma } = await params;
  const { kq } = await searchParams;
  const moi = await docLoiMoi(ma);
  const khung = (con: React.ReactNode) => (
    <div className={`${LOP_PUB3} dt`}>
      <section className="pub-khoi dt-khoi">
        <div className="pub-khoi-trong dt-trong dt-bao-mat">{con}</div>
      </section>
    </div>
  );
  if (kq === "xong")
    return khung(
      <p className="pub-t-body-l" role="status">
        Đã ghi nhận xác nhận của anh/chị. Hồ sơ chi tiết được gửi tới email anh/chị đã đăng ký. / Confirmed. The file is being sent to your registered email.
      </p>,
    );
  if (!moi)
    return khung(
      <p className="pub-t-body-l" role="alert">
        Liên kết không còn hiệu lực. Vui lòng nhắn ir@satarobo.vn để được gửi lại. / This link is no longer valid. Please email ir@satarobo.vn.
      </p>,
    );
  const n = NDA[moi.ngonNgu];
  return khung(
    <>
      <h1 className="pub-t-d2 dt-h2">{n.tieuDe}</h1>
      <p className="pub-t-body">{n.moDau}</p>
      <ol className="dt-buoc pub-t-body">
        {n.dieu.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ol>
      <form className="dt-form" action={xacNhanAction}>
        <input type="hidden" name="ma" value={ma} />
        <input type="hidden" name="vanBanHash" value={moi.vanBanHash} />
        <div className="dt-o dt-o--rong">
          <label htmlFor="bm-ten" className="pub-o-nhan pub-t-label">
            {n.nhanTen}
          </label>
          <input id="bm-ten" name="hoTenKy" className="pub-o-dieu-khien pub-t-body" required minLength={2} maxLength={80} autoComplete="name" />
        </div>
        <label className="dt-dong-y pub-t-body">
          <input type="checkbox" name="dongY" value="co" required /> <span>{n.dongY}</span>
        </label>
        {kq === "thieu" ? (
          <p className="pub-o-loi pub-t-caption" role="alert">
            Vui lòng nhập họ tên và đánh dấu đồng ý. / Please enter your name and tick the box.
          </p>
        ) : null}
        {kq === "doi-van-ban" ? (
          <p className="pub-o-loi pub-t-caption" role="alert">
            Văn bản vừa được cập nhật, mời anh/chị đọc lại rồi xác nhận. / The agreement was updated; please read it again.
          </p>
        ) : null}
        <button type="submit" className="pub-nut pub-nut--chinh">
          <span>{n.nut}</span>
        </button>
      </form>
    </>,
  );
}
