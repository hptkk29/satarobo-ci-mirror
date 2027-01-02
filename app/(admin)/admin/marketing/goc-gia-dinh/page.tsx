// Màn quản trị «Góc gia đình» V2: báo cáo chuyển đổi (dữ liệu thật), bộ quà (tắt món / lời mời, sửa chữ), trạng thái cờ.
// Nằm dưới `/marketing/` CÓ CHỦ ĐÍCH: một segment admin tên `goc-gia-dinh` sẽ đụng trang quà công khai `/goc-gia-dinh/qua/**` ở `decideRoute()`.
// Thuật toán DISC và công thức sức khỏe KHÔNG sửa được ở đây.
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { laDuongRiengTu } from "@/lib/disc/rieng-tu-duong-dan";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { CATALOG_QUA, boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { docCauHinhQua } from "@/lib/goc-gia-dinh/cau-hinh";
import { QUYEN_SUA_GOC_GIA_DINH, cauHinhCuaBo, type CauHinhQua } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import { docDongBaoCao } from "@/lib/goc-gia-dinh/bao-cao/doc";
import { tinhBaoCao } from "@/lib/goc-gia-dinh/bao-cao/tinh";
import { docBaoCaoAff, type BaoCaoAffGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/aff";
import { docBaoCaoDungQua, type BaoCaoDungQua } from "@/lib/goc-gia-dinh/bao-cao/dung-qua";
import { docBaoCaoPheu, type BaoCaoPheu } from "@/lib/goc-gia-dinh/bao-cao/pheu";
import { docBaoCaoTheoQua } from "@/lib/goc-gia-dinh/bao-cao/theo-qua";
import type { BaoCaoTheoQua } from "@/lib/goc-gia-dinh/bao-cao/theo-qua-tinh";
import { PageHeader } from "@/components/admin/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { FormCauHinhQua, type BoQuaChoForm } from "@/components/admin/goc-gia-dinh/form-cau-hinh-qua";
import { BaoCaoChuyenDoi } from "@/components/admin/goc-gia-dinh/bao-cao-chuyen-doi";
import { BaoCaoAffGocGiaDinhView } from "@/components/admin/goc-gia-dinh/bao-cao-aff";
import { BaoCaoDungQuaView } from "@/components/admin/goc-gia-dinh/bao-cao-dung-qua";
import { BaoCaoPheuView } from "@/components/admin/goc-gia-dinh/bao-cao-pheu";
import { BaoCaoTheoQuaView } from "@/components/admin/goc-gia-dinh/bao-cao-theo-qua";

export const dynamic = "force-dynamic";
export const metadata = { title: "Góc gia đình | Admin" };

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

export default async function GocGiaDinhPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkPermission("leads:view-all"))) redirect("/dashboard");

  const sp = await searchParams;
  const tu = sp.tu?.trim() || undefined;
  const den = sp.den?.trim() || undefined;

  const actor = await resolveActor(session.user.id);
  // Báo cáo link aff (Owner 23/12/2026): gác bằng `affiliates:view` — đúng khoá các màn Affiliate đang dùng (QLCS, Marketing Hội sở, quản trị tối cao…).
  const [xemAff, xemTen] = await Promise.all([checkPermission("affiliates:view"), checkPermission("leads:view-pii")]);
  const [duocSua, dong, cauHinh, baoCaoAff, baoCaoDungQua, baoCaoPheu, baoCaoTheoQua] = await Promise.all([
    // CÙNG quyền với `luuCauHinhQuaAction` — form mở mà action từ chối là lời hứa suông (luật 12).
    checkPermission(QUYEN_SUA_GOC_GIA_DINH),
    // Đọc hỏng ⇒ `null` và màn nói là đọc hỏng — KHÔNG hiện bảng toàn số 0.
    docDongBaoCao(scopedDb(actor), { tu, den }).catch(() => null),
    // Đọc hỏng ⇒ `null` và KHOÁ form: vẽ form «chưa tắt gì» rồi để người ta bấm Lưu là ghi đè mọi lệnh tắt đang có.
    docCauHinhQua().catch((): CauHinhQua | null => null),
    // Không có khoá ⇒ KHÔNG truy vấn (`undefined` = không vẽ khối); đọc hỏng ⇒ `null` và màn nói là đọc hỏng.
    xemAff
      ? docBaoCaoAff({ actor, sdb: scopedDb(actor), khoang: { tu, den }, xemTen }).catch((): BaoCaoAffGocGiaDinh | null => null)
      : Promise.resolve(undefined),
    // Có tên đối tác aff ⇒ cùng khoá với báo cáo aff. Số ẩn danh theo máy, không có lead nào để thu hẹp theo cơ sở.
    xemAff ? docBaoCaoDungQua({ tu, den }).catch((): BaoCaoDungQua | null => null) : Promise.resolve(undefined),
    // Cùng khoá, cùng lý do.
    xemAff ? docBaoCaoPheu({ tu, den }).catch((): BaoCaoPheu | null => null) : Promise.resolve(undefined),
    // Số máy toàn hệ ⇒ cùng khoá với phễu; phần lead đi qua client đã scope theo người xem.
    xemAff ? docBaoCaoTheoQua({ sdb: scopedDb(actor), khoang: { tu, den } }).catch((): BaoCaoTheoQua | null => null) : Promise.resolve(undefined),
  ]);

  const tinhNang = [
    { ten: "Góc gia đình bản mới", bien: "GOC_GIA_DINH_V2_ENABLED", bat: isGocGiaDinhV2Enabled() },
    { ten: "DISC", bien: "DISC_ENABLED", bat: isDiscEnabled() },
    { ten: "Sức khỏe", bien: "SUC_KHOE_ENABLED", bat: isSucKhoeEnabled() },
    { ten: "Tủ sách", bien: "TU_SACH_ENABLED", bat: isTuSachEnabled() },
  ];

  const bo: BoQuaChoForm[] = NGUON_QUA.map((nguon) => ({
    nguon,
    tinhNangDangBat: CO_TINH_NANG[nguon](),
    catalog: CATALOG_QUA[nguon],
    dangBatTrongMa: boQuaDangBat(nguon),
  }));

  // Lệnh tắt trỏ tới món đã gỡ khỏi mã bị bỏ ở đây: giữ lại thì đường ghi từ chối cả lượt lưu và không ai gỡ được.
  const banDau = cauHinh
    ? Object.fromEntries(
        NGUON_QUA.map((n) => {
          const c = cauHinhCuaBo(cauHinh, n);
          const coThat = new Set(CATALOG_QUA[n].mon.map((m) => m.id));
          return [n, { ...c, monTat: c.monTat.filter((id) => coThat.has(id)) }];
        }),
      )
    : null;

  return (
    <div className="max-w-5xl space-y-10">
      <PageHeader title="Góc gia đình" subtitle="Bộ quà cho phụ huynh và số lead đi tiếp tới tư vấn, học thử, ghi danh." />

      <section aria-labelledby="ggd-tinh-nang">
        <h2 id="ggd-tinh-nang" className="text-base font-semibold text-foreground">
          Trạng thái tính năng
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Chỉ xem. Bật hoặc tắt bằng biến môi trường trên máy chủ, không đổi được ở đây.</p>
        <ul className="mt-3 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {tinhNang.map((t) => (
            <li key={t.bien} className="bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{t.ten}</span>
                <Badge variant="outline" className={t.bat ? "border-transparent bg-state-success-soft text-state-success-ink" : "text-muted-foreground"}>
                  {t.bat ? "Đang bật" : "Đang tắt"}
                </Badge>
              </div>
              <code className="mt-1 block break-all text-xs text-muted-foreground">{t.bien}</code>
            </li>
          ))}
        </ul>
      </section>

      <BaoCaoChuyenDoi
        baoCao={dong ? tinhBaoCao(dong) : null}
        tu={tu}
        den={den}
        trangLamBaiDiscTatGa4={laDuongRiengTu("/disc/bat-dau")}
      />

      {baoCaoTheoQua !== undefined && <BaoCaoTheoQuaView baoCao={baoCaoTheoQua} heThong={baoCaoPheu ?? null} />}

      {baoCaoPheu !== undefined && <BaoCaoPheuView baoCao={baoCaoPheu} />}

      {baoCaoAff !== undefined && <BaoCaoAffGocGiaDinhView baoCao={baoCaoAff} />}

      {baoCaoDungQua !== undefined && <BaoCaoDungQuaView baoCao={baoCaoDungQua} />}

      <FormCauHinhQua bo={bo} banDau={banDau} duocSua={duocSua} />
    </div>
  );
}
