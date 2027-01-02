import { NHAN_KHUNG_GIO } from "@/lib/dau-tu/thuan";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { formatPhoneVN, phoneVariants } from "@/lib/phone";
import { nguoiCoQuyen } from "@/lib/ai-lead/dich-vu/thong-bao";
import { khoDoiTacDaCauHinh } from "@/lib/doi-tac-nhuong-quyen/kho-tep";
import { NHAN_GIAI_DOAN, NHAN_NHAT_KY, giaiDoanKeTiep, laGiaiDoanMo, type LoaiNhatKy } from "@/lib/doi-tac-nhuong-quyen/thuan";
import { HoSoDoiTacClient } from "./client";

export const metadata = { title: "Hồ sơ đối tác nhượng quyền | Admin" };
export const dynamic = "force-dynamic";

/**
 * Chi tiết hồ sơ đối tác (Owner 10/12/2026 mục C): thông tin, giai đoạn, người phụ trách, ghi chú, dòng thời gian, giấy tờ.
 * Lead tuyển sinh CÙNG SĐT chỉ hiện dạng LIÊN KẾT «trùng SĐT» (Owner chốt: không gộp), và chỉ khi người xem có quyền xem lead — tra qua `scopedDb`
 * nên chỉ thấy lead trong tầm nhìn của mình.
 */
export default async function HoSoDoiTacPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/doi-tac-nhuong-quyen"]))) redirect("/dashboard");
  const { id } = await params;

  const sdb = scopedDb(await resolveActor(session.user.id));
  const hs = await sdb.franchiseProspect.findFirst({
    where: { id, deletedAt: null },
    include: { nhatKy: { orderBy: { createdAt: "desc" }, take: 200 } },
  });
  if (!hs) notFound();

  const [coQuyenSua, coQuyenDocs, coQuyenLead] = await Promise.all([
    checkPermission("franchise:edit"),
    checkPermission("franchise:docs"),
    checkAnyPermission(["leads:view-all", "leads:view-own"]),
  ]);
  // CHỈ `franchise:docs` — người được giao KHÔNG còn ngoại lệ (hotfix 17/12/2026, cùng cổng với action + route tải).
  const coQuyenTep = coQuyenDocs;
  // Giấy tờ (kể cả TÊN tệp) chỉ đọc khi có quyền giấy tờ — không gửi xuống trình duyệt của người không được phép.
  const giayTo = coQuyenTep
    ? await sdb.franchiseDocument.findMany({
        where: { prospectId: hs.id, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, tenTep: true, kichThuoc: true, uploadedByName: true, createdAt: true },
      })
    : [];
  const LOAI_TEP = new Set(["TAI_LEN_TEP", "TAI_XUONG_TEP", "XOA_TEP"]);

  const [ungVien, leadTrung] = await Promise.all([
    coQuyenSua
      ? nguoiCoQuyen("franchise:edit", new Date()).then((ids) =>
          ids.length ? sdb.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }) : [],
        )
      : Promise.resolve([]),
    coQuyenLead
      ? sdb.lead.findMany({ where: { phone: { in: phoneVariants(hs.phone) }, deletedAt: null }, select: { id: true, parentName: true }, take: 5 })
      : Promise.resolve([]),
  ]);

  const nguon = hs.nguonChiTiet && typeof hs.nguonChiTiet === "object" && !Array.isArray(hs.nguonChiTiet) ? (hs.nguonChiTiet as Record<string, unknown>) : null;
  const gio = (d: Date) => d.toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="max-w-5xl">
      <div className="mb-4 text-sm">
        <Link href="/doi-tac-nhuong-quyen" className="text-primary hover:underline">
          ← Đối tác nhượng quyền
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-foreground">{hs.hoTen}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Giai đoạn: <b>{NHAN_GIAI_DOAN[hs.stage]}</b> (từ {gio(hs.stageChangedAt)}){hs.lyDoTuChoi ? ` — lý do từ chối: ${hs.lyDoTuChoi}` : ""}
      </p>

      <section aria-label="Thông tin" className="mt-4 grid gap-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2">
        <Dong nhan="Số điện thoại" giaTri={<span className="tabular-nums">{formatPhoneVN(hs.phone)}</span>} />
        <Dong nhan="Tỉnh/thành quan tâm" giaTri={hs.tinh ?? "—"} />
        <Dong nhan="Lịch hẹn khách chọn" giaTri={hs.ngayGap ? `${hs.ngayGap.toLocaleDateString("vi-VN", { timeZone: "UTC" })}${hs.khungGio ? ` · ${NHAN_KHUNG_GIO[hs.khungGio as keyof typeof NHAN_KHUNG_GIO] ?? hs.khungGio}` : ""}` : "—"} />
        <Dong nhan="Nguồn" giaTri={hs.nguon === "nhuong-quyen" ? "Form /nhuong-quyen" : hs.nguon} />
        <Dong nhan="Số lần gửi form" giaTri={`${hs.soLanGui} (gần nhất ${gio(hs.lanGuiCuoi)})`} />
        <Dong nhan="Đồng ý chính sách bảo mật" giaTri={hs.dongYLuc ? `${gio(hs.dongYLuc)} · bản ${hs.dongYPhienBan ?? "?"}` : "—"} />
        <Dong nhan="Người phụ trách" giaTri={hs.assignedToName ?? "Chưa giao"} />
        {hs.ghiChu ? <Dong nhan="Lời nhắn khi gửi" giaTri={hs.ghiChu} /> : null}
        {nguon ? (
          <Dong
            nhan="Chi tiết nguồn"
            giaTri={Object.entries(nguon)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(" · ")}
          />
        ) : null}
        {leadTrung.length ? (
          <Dong
            nhan="Trùng SĐT với lead tuyển sinh"
            giaTri={
              <span className="flex flex-wrap gap-2">
                {leadTrung.map((l) => (
                  <Link key={l.id} href={`/leads/${l.id}`} className="text-primary hover:underline">
                    {l.parentName || "Lead"} (trùng SĐT)
                  </Link>
                ))}
              </span>
            }
          />
        ) : null}
      </section>

      <HoSoDoiTacClient
        id={hs.id}
        giaiDoan={hs.stage}
        dich={giaiDoanKeTiep(hs.stage)}
        dangMo={laGiaiDoanMo(hs.stage)}
        nguoiPhuTrachId={hs.assignedToId}
        ungVien={ungVien.map((u) => ({ id: u.id, ten: u.name ?? u.email ?? u.id }))}
        coQuyenSua={coQuyenSua}
        coQuyenTep={coQuyenTep}
        khoDaCauHinh={khoDoiTacDaCauHinh()}
        giayTo={giayTo.map((t) => ({ id: t.id, ten: t.tenTep, kichThuoc: t.kichThuoc, boi: t.uploadedByName ?? "—", luc: t.createdAt.toISOString() }))}
      />

      <section aria-label="Dòng thời gian" className="mt-4 rounded-xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold">Dòng thời gian</h2>
        <ol className="mt-2 space-y-2">
          {hs.nhatKy.map((n) => (
            <li key={n.id} className="border-l-2 border-border pl-3">
              <div className="text-xs text-muted-foreground">
                {gio(n.createdAt)} · {n.actorName ?? "Khách (form công khai)"}
              </div>
              <div>
                <b>{NHAN_NHAT_KY[n.loai as LoaiNhatKy] ?? n.loai}</b>
                {n.tuGiaiDoan && n.denGiaiDoan ? `: ${NHAN_GIAI_DOAN[n.tuGiaiDoan]} → ${NHAN_GIAI_DOAN[n.denGiaiDoan]}` : ""}
                {n.noiDung && (coQuyenTep || !LOAI_TEP.has(n.loai)) ? <span className="whitespace-pre-wrap"> — {n.noiDung}</span> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Dong({ nhan, giaTri }: { nhan: string; giaTri: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{nhan}</div>
      <div className="break-words">{giaTri}</div>
    </div>
  );
}
