"use client";
/**
 * Trình đọc ebook bản V2 — chỉ VẼ; mọi hành vi (đọc thử 1/4, cổng tải, phóng to, toàn màn hình) vẫn do `useTuSachVm` của bản đang chạy.
 * Chỉ hiện sau khi phụ huynh bấm «Đọc thử», để trang không dài sẵn.
 */
import type { TuSachVm } from "../vm";

export function TrinhDocV2({ vm, onDong }: { vm: TuSachVm; onDong: () => void }) {
  const { sachMo, trang } = vm;
  return (
    <section id="trinh-doc" className={vm.rsecCls.replace("sec gridbg ", "tsv-doc ")} aria-label={vm.readerAria}>
      <div className={vm.readerCls}>
        <div className="rd-bar">
          <button
            type="button"
            className="rd-btn rd-txt"
            onClick={() => {
              if (vm.full) vm.toanManHinh();
              onDong();
            }}
          >
            Đóng sách
          </button>
          <div className="rd-title">
            <b>{sachMo.ten}</b>
            <span>
              {sachMo.loai} · {sachMo.lop}
            </span>
          </div>
          <div className="rd-tools">
            <div className="rd-pager">
              <button type="button" className="rd-btn" onClick={vm.trangTruoc} aria-label="Trang trước">
                ‹
              </button>
              <span className="rd-num">
                Trang <b>{trang}</b>/{sachMo.soTrang}
              </span>
              <button type="button" className="rd-btn" onClick={vm.trangSau} aria-label="Trang sau">
                ›
              </button>
            </div>
            <div className="rd-zoom">
              <button type="button" className="rd-btn" onClick={vm.thuNho} aria-label="Thu nhỏ">
                −
              </button>
              <span className="rd-pct" aria-live="polite">
                {vm.zoom}%
              </span>
              <button type="button" className="rd-btn" onClick={vm.phongTo} aria-label="Phóng to">
                +
              </button>
            </div>
            <button type="button" className={vm.vuaKhungCls} onClick={vm.vuaKhung}>
              Vừa khung
            </button>
            <button type="button" className="rd-btn rd-txt" onClick={vm.toanManHinh} aria-pressed={vm.full}>
              {vm.nhanToanManHinh}
            </button>
            <button type="button" className="rd-btn rd-txt rd-dl" onClick={vm.taiToanBo}>
              Tải toàn bộ
            </button>
          </div>
        </div>
        <div className="rd-body">
          <div className="rd-stage" onDoubleClick={vm.nhapDup} title="Nhấp đúp để phóng to hoặc trở về vừa khung">
            <div className="rd-page" style={{ "--z": vm.zoomScale, "--c": sachMo.mau } as React.CSSProperties}>
              {vm.coBia ? (
                <img className="rd-cover" src={sachMo.cover} alt="Trang bìa" />
              ) : (
                <>
                  <p className="tsv-doc-cho">
                    Trang {trang}: đang tải ảnh trang. Nếu không hiện, ba mẹ kiểm tra mạng rồi lật lại.
                  </p>
                  <img key={sachMo.anhTrang} className="rd-cover" src={sachMo.anhTrang} alt={`Trang ${trang} — ${sachMo.ten}`} onError={(e) => (e.currentTarget.style.display = "none")} />
                </>
              )}
            </div>
          </div>
          <aside className={vm.panelCls} aria-label="Các phần của sách">
            <div className="rd-ph">
              <b>Tải theo từng phần</b>
              <button type="button" className="rd-btn rd-close" onClick={vm.dongPanel}>
                Đóng
              </button>
            </div>
            <p className="rd-pnote">
              {sachMo.soTrang} trang, chia thành {vm.soPhan} phần.
            </p>
            <ol className="rd-parts">
              {vm.phan.map((p) => (
                <li key={p.ten} className={p.cls}>
                  <button type="button" className="rd-pt" onClick={p.toggle} aria-expanded={p.open}>
                    <span>
                      <b>{p.ten}</b>
                      <small>
                        Trang {p.tu}–{p.den}
                      </small>
                    </span>
                  </button>
                  {p.open ? (
                    <div className="rd-pbody">
                      <div className="rd-thumbs">
                        {p.thumbs.map((t) => (
                          <button key={t.so} type="button" className={t.cls} onClick={t.go} aria-label={t.aria}>
                            <i />
                            <i />
                            <i />
                            <span>{t.so}</span>
                          </button>
                        ))}
                      </div>
                      <button type="button" className="btn btn-line ts-sm" onClick={p.tai}>
                        Tải phần này
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </aside>
        </div>
        <div className="rd-foot">
          <span>
            Đang ở mức <b>{vm.zoom}%</b>
          </span>
          <button type="button" className="rd-btn rd-txt rd-parts-btn" onClick={vm.moPanel}>
            Các phần của sách
          </button>
        </div>
      </div>
    </section>
  );
}
