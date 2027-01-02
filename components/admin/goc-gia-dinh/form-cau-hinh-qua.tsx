"use client";

// Bộ quà: quản trị TẮT từng món / tắt cả lời mời, sửa chữ lời mời và chữ nút. Không có thao tác BẬT món mà mã chưa bật.
// Hai lệnh tắt có tầm khác nhau và màn PHẢI nói đúng: tắt lời mời chỉ ngừng mời + cấp mới; tắt món ẩn với cả gia đình đã nhận.
// Một nút Lưu cho cả ba bộ ⇒ một lượt ghi, một dòng nhật ký có đủ giá trị cũ và mới.
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { DUONG_DAN_MON_QUA, type BoQua, type LoaiMonQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { TRAN_MO_TA_LOI_MOI, TRAN_NUT, TRAN_TIEU_DE, apCauHinhDeMoiVaCapMoi, type CauHinhMotBo } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import { luuCauHinhQuaAction } from "@/app/(admin)/admin/marketing/goc-gia-dinh/_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export type BoQuaChoForm = {
  nguon: NguonQua;
  tinhNangDangBat: boolean;
  /** Bộ đầy đủ trong mã, gồm cả món `bat: false`. */
  catalog: BoQua;
  dangBatTrongMa: BoQua | null;
};

type BanNhap = Record<string, CauHinhMotBo>;

const NHAN_LOAI: Record<LoaiMonQua, string> = { xem: "Đọc trên web", in: "Trang in A4", anh: "Tải ảnh", choi: "Trò chơi trên web" };

/** Câu nói đúng điều phụ huynh sẽ thấy với lựa chọn đang có trên màn. */
function cauLoiMoi(b: BoQuaChoForm, c: CauHinhMotBo): { hien: boolean; cau: string } {
  if (!b.tinhNangDangBat) return { hien: false, cau: "Tính năng đang tắt trên máy chủ" };
  if (!b.dangBatTrongMa) return { hien: false, cau: "Không mời: chưa có món nào bật trong mã" };
  if (c.tat) return { hien: false, cau: "Không mời: lời mời đã tắt" };
  const sau = apCauHinhDeMoiVaCapMoi(b.dangBatTrongMa, { [b.nguon]: c });
  return sau ? { hien: true, cau: `Có mời, ${sau.mon.length} món` } : { hien: false, cau: "Không mời: mọi món đang bật đều bị tắt" };
}

export function FormCauHinhQua({
  bo,
  banDau,
  duocSua,
}: {
  bo: BoQuaChoForm[];
  /** `null` = đọc cấu hình lỗi ⇒ không vẽ ô sửa. */
  banDau: BanNhap | null;
  duocSua: boolean;
}) {
  const [daLuu, setDaLuu] = useState<BanNhap>(banDau ?? {});
  const [nhap, setNhap] = useState<BanNhap>(banDau ?? {});
  const [lyDo, setLyDo] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangLuu, batDauLuu] = useTransition();

  const tieuDe = (
    <>
      <h2 id="ggd-bo-qua" className="text-base font-semibold text-foreground">
        Bộ quà và lời mời
      </h2>
      <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">
        Ở đây chỉ tắt bớt được. Món chưa bật trong mã phải do bên kỹ thuật bật. Cách chấm DISC và công thức sức khỏe không sửa được ở đây.
      </p>
    </>
  );

  if (banDau === null) {
    return (
      <section aria-labelledby="ggd-bo-qua">
        {tieuDe}
        <p role="alert" className="mt-3 rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Không đọc được cấu hình đang lưu nên chưa cho sửa, để tránh ghi đè lên các lệnh tắt đang có. Tải lại trang.
        </p>
      </section>
    );
  }

  const khoa = !duocSua || dangLuu;
  const coDoi = JSON.stringify(nhap) !== JSON.stringify(daLuu);
  const dat = (nguon: NguonQua, them: Partial<CauHinhMotBo>) => setNhap((cu) => ({ ...cu, [nguon]: { ...cu[nguon]!, ...them } }));

  function luu() {
    setLoi(null);
    const guiDi = nhap;
    batDauLuu(async () => {
      const kq = await luuCauHinhQuaAction({ cauHinh: guiDi, lyDo });
      if (!kq.ok) {
        setLoi(kq.error);
        return;
      }
      setDaLuu(guiDi);
      setLyDo("");
      toast.success("Đã lưu bộ quà");
    });
  }

  return (
    <section aria-labelledby="ggd-bo-qua">
      {tieuDe}
      {!duocSua && (
        <p role="status" className="mt-3 rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground">
          Bạn chỉ xem được. Sửa bộ quà cần quyền «Sửa Góc gia đình» (Marketing Hội sở hoặc quản trị tối cao).
        </p>
      )}

      <div className="mt-4 space-y-4">
        {bo.map((b) => {
          const c = nhap[b.nguon]!;
          const loiMoi = cauLoiMoi(b, c);
          const id = (s: string) => `ggd-${b.nguon}-${s}`;
          return (
            <fieldset key={b.nguon} disabled={khoa} className="min-w-0 rounded-lg border border-border bg-card" data-bo-qua={b.nguon}>
              <legend className="sr-only">Bộ quà {NHAN_NGUON_QUA[b.nguon]}</legend>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">
                    {NHAN_NGUON_QUA[b.nguon]} · {b.catalog.ten}
                  </h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{b.catalog.moTa}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Phiên bản {b.catalog.phienBan}</p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    loiMoi.hien
                      ? "h-auto border-transparent bg-state-success-soft whitespace-normal text-state-success-ink"
                      : "h-auto whitespace-normal text-muted-foreground"
                  }
                >
                  {loiMoi.cau}
                </Badge>
              </div>

              <div className="space-y-4 p-4">
                <div>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
                    <Switch checked={!c.tat} disabled={khoa} onCheckedChange={(v) => dat(b.nguon, { tat: !v })} aria-label={`Mời nhận quà ${NHAN_NGUON_QUA[b.nguon]}`} />
                    Mời phụ huynh nhận bộ quà này
                  </label>
                  <p className="text-xs text-muted-foreground">Tắt thì ngừng mời và ngừng cấp mới. Gia đình đã nhận bộ quà vẫn mở được.</p>
                </div>

                {b.catalog.mon.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">Bộ này chưa có món nào trong mã.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {b.catalog.mon.map((m) => {
                      const bi = c.monTat.includes(m.id);
                      return (
                        <li key={m.id} className="flex items-start gap-3 p-3" data-mon={m.id}>
                          <span className="flex min-h-11 min-w-11 items-center justify-center">
                            <Switch
                              checked={m.bat && !bi}
                              disabled={khoa || !m.bat}
                              onCheckedChange={(v) => dat(b.nguon, { monTat: v ? c.monTat.filter((x) => x !== m.id) : [...c.monTat, m.id] })}
                              aria-label={`Hiện món ${m.ten}`}
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">{m.ten}</p>
                            <p className="text-sm text-muted-foreground">{m.moTa}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {NHAN_LOAI[m.loai]} · {m.quyMo} · {m.bat ? "Đã bật trong mã" : "Chưa bật trong mã"}
                            </p>
                            {m.bat ? (
                              <a
                                href={DUONG_DAN_MON_QUA(b.nguon, m.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-block text-xs font-medium text-primary underline underline-offset-4"
                              >
                                Mở trang quà
                              </a>
                            ) : (
                              <p className="mt-1 text-xs text-muted-foreground">Chưa xem thử được: đường dẫn của món chưa bật không mở.</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {b.catalog.mon.some((m) => m.bat) && (
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p>
                      Tắt một món thì món đó ẩn với mọi người, kể cả gia đình đã nhận — dùng khi cần thu hồi tài liệu sai. Ai mở đường dẫn
                      của món đó (hoặc trang bộ quà khi đã tắt hết món) sẽ thấy câu «đang tạm gỡ».
                    </p>
                    <p>
                      Trang quà chỉ mở trên trình duyệt đã nhận quà. Trình duyệt chưa nhận sẽ được đưa tới phiếu nhận quà (gửi phiếu đó là tạo
                      lead thật); khi lời mời đang tắt thì trang báo không tìm thấy.
                    </p>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor={id("tieu-de")}>Tiêu đề lời mời</Label>
                    <Input id={id("tieu-de")} className="mt-1" maxLength={TRAN_TIEU_DE} value={c.tieuDe} placeholder="Để trống: dùng chữ mặc định" onChange={(e) => dat(b.nguon, { tieuDe: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor={id("nut")}>Chữ trên nút nhận quà</Label>
                    <Input id={id("nut")} className="mt-1" maxLength={TRAN_NUT} value={c.nutNhan} placeholder="Để trống: dùng chữ mặc định" onChange={(e) => dat(b.nguon, { nutNhan: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={id("mo-ta")}>Câu mời</Label>
                    <Textarea id={id("mo-ta")} className="mt-1" rows={2} maxLength={TRAN_MO_TA_LOI_MOI} value={c.moTa} placeholder="Để trống: dùng chữ mặc định" onChange={(e) => dat(b.nguon, { moTa: e.target.value })} />
                  </div>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      {duocSua && (
        <div className="mt-4 rounded-lg border border-border bg-card p-4">
          <Label htmlFor="ggd-ly-do">Lý do thay đổi</Label>
          <Input id="ggd-ly-do" className="mt-1" value={lyDo} maxLength={500} disabled={dangLuu} onChange={(e) => setLyDo(e.target.value)} placeholder="Ghi vào nhật ký hệ thống, tối thiểu 5 ký tự" />
          {loi && (
            <p role="alert" className="mt-2 text-sm text-state-danger-ink">
              {loi}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button type="button" onClick={luu} disabled={dangLuu || !coDoi || lyDo.trim().length < 5}>
              {dangLuu ? "Đang lưu…" : "Lưu bộ quà"}
            </Button>
            <p className="text-sm text-muted-foreground">
              {!coDoi ? "Chưa có thay đổi nào." : lyDo.trim().length < 5 ? "Có thay đổi chưa lưu — nhập lý do để lưu." : "Có thay đổi chưa lưu."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
