"use client";
/**
 * Phần phụ dưới báo cáo: dấu hiệu nên đi khám (luôn thấy), và gợi ý CHUNG theo nhóm tuổi + thử thách tuần (gập lại). Một báo cáo duy nhất là `BaoCaoView`;
 * phần gập này chỉ giữ lại thứ đang có, và nói rõ là chưa tính dị ứng hay điều cần tránh.
 */
import type { SucKhoeCongVm } from "./vm";

export function DauHieu({ ds }: { ds: readonly string[] }) {
  if (ds.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2 rounded-[22px] bg-[var(--sr-tint-orange,#ffe3c4)] p-4 text-[15px] font-semibold leading-[23px] text-foreground" data-testid="dau-hieu-di-kham">
      {ds.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

export function GoiYChung({ ten, vm }: { ten: string; vm: SucKhoeCongVm }) {
  const { nhom, loi, tuan, tuanGhi, thu, thuXong, xongHet } = vm;
  return (
    <details className="rounded-[22px] border border-border bg-card px-4 py-2 text-foreground sm:px-5" data-testid="goi-y-chung">
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">Thử thách tuần và gợi ý chung theo nhóm tuổi</summary>
      <div className="flex flex-col gap-4 pb-3">
        <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Phần này chỉ theo nhóm tuổi và số đo, chưa tính dị ứng hay điều cần tránh. Khác với báo cáo thì ba mẹ theo báo cáo.</p>
        <p className="text-[15px] leading-[23px]">{vm.ct.chao}</p>
        <div role="group" aria-label={`Thử thách tuần này của ${ten}`} className="flex flex-col gap-2 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-4">
          <div className="flex items-baseline justify-between gap-2">
            <b>Thử thách tuần này</b>
            <span className="text-[13px] text-[var(--sr-ink-muted)]">{thuXong}/3</span>
          </div>
          {thu.map((c) => (
            <label key={c.t} className="flex min-h-11 items-center gap-3 rounded-xl bg-card px-3 py-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 flex-none accent-[#1d7a46]" checked={c.on} onChange={c.bam} />
              {c.t}
            </label>
          ))}
          {xongHet && <p className="text-sm font-bold text-[var(--sr-success,#1d7a46)]">Xong cả ba. Cả nhà giỏi quá!</p>}
        </div>
        <div role="tablist" aria-label="Nhóm gợi ý" className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-1">
          {nhom.map((g) => (
            <button key={g.ten} type="button" role="tab" aria-selected={g.on} onClick={g.bam} className={`min-h-11 rounded-xl px-1 text-sm ${g.on ? "bg-card font-bold" : "font-semibold text-[var(--sr-ink-muted)]"}`}>
              {g.ten}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <b className="text-lg leading-6">{loi.tieuDe}</b>
          <span className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{loi.tomTat}</span>
          <ul className="flex flex-col gap-2">
            {loi.muc.map((m) => (
              <li key={m.t} className="rounded-2xl border border-border px-3 py-2 text-[15px] leading-[23px]">
                {m.t}
                {m.tag && <span className="mt-1 block text-[13px] font-bold text-[var(--sr-purple-text,#620c8b)]">{m.tag}</span>}
              </li>
            ))}
          </ul>
          {loi.luuY && <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{loi.luuY}</p>}
        </div>
        {tuan.length > 0 && (
          <div>
            <b>Gợi ý một tuần</b>
            <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{tuanGhi}</p>
            <ul className="mt-1 text-sm leading-[22px]">
              {tuan.map((t) => (
                <li key={t.thu} className={`flex gap-3 border-t border-border py-1.5 ${t.nay ? "font-bold" : ""}`}>
                  <span className="w-8 flex-none">{t.thu}</span>
                  {t.viec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

/** Lời nhắc y tế cuối trang: một dòng luôn thấy, phần đủ mở ra đọc. */
export function LoiNhan({ toiDaNguoi, toiDaBan }: { toiDaNguoi: number; toiDaBan: number }) {
  return (
    <footer className="text-sm leading-[22px] text-[var(--sr-ink-muted)]">
      <p>Thông tin tham khảo, không thay lời khuyên của bác sĩ.</p>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-bold text-[var(--sr-purple-text,#620c8b)]">Khi nào nên gặp bác sĩ, và điều cần biết</summary>
        <p>
          <b>Hãy gặp bác sĩ</b> khi bé tăng hay giảm cân bất thường, chậm lớn, sụt cân không rõ lý do; khi có bệnh nền, đang dùng thuốc, mang thai hoặc cho con bú; hoặc bất cứ khi nào ba mẹ thấy lo. Trường hợp khẩn cấp, hãy đến cơ sở y tế gần nhất.
        </p>
        <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            <b>Để tham khảo và học hỏi.</b> Nội dung giúp gia đình có thêm kiến thức chăm sóc sức khỏe. Đây không phải dịch vụ y tế.
          </li>
          <li>
            <b>Không thay thế bác sĩ.</b> Không chẩn đoán, không điều trị, không kê đơn, không đưa ra chỉ định y khoa.
          </li>
          <li>
            <b>Kết quả là ước tính.</b> Tính từ số đo ba mẹ nhập và các mốc tham chiếu chung, như của Tổ chức Y tế Thế giới. Con số không phải điểm số của ai.
          </li>
          <li>
            <b>Với trẻ em.</b> Xin đừng tự cho trẻ ăn kiêng hay giảm cân. Thay đổi lớn về ăn uống, vận động của bé nên có ý kiến bác sĩ nhi hoặc chuyên gia dinh dưỡng.
          </li>
          <li>
            <b>Thông tin thuộc về gia đình.</b> Sổ lưu tối đa {toiDaNguoi} người, mỗi người {toiDaBan} lần đo.
          </li>
          <li>
            <b>Trách nhiệm sử dụng.</b> Ba mẹ tự cân nhắc khi áp dụng. Trong phạm vi pháp luật cho phép, SATA ROBO không chịu trách nhiệm đối với các quyết định chỉ dựa trên thông tin ở đây.
          </li>
        </ol>
      </details>
    </footer>
  );
}
