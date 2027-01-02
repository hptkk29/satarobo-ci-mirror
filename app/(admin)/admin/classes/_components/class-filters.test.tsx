// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseClassListFilters } from "@/lib/classes/list-filter";
import { CLASS_FILTER_STORAGE_KEY, ClassFilters } from "./class-filters";

const replace = vi.fn();
let duong = "/btvn";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => duong,
}));

const KHOA_BTVN = "satarobo:btvn:loc";
function ve(storageKey?: string) {
  render(
    <ClassFilters
      initial={parseClassListFilters({})}
      statusCounts={{ ACTIVE: 2 }}
      centers={[{ value: "cs1", label: "Cơ sở 1" }]}
      courses={[]}
      teachers={[]}
      showTeacher
      storageKey={storageKey}
    />,
  );
}

describe("[CF] bộ lọc lớp dùng chung cho /classes và /btvn", () => {
  beforeEach(() => {
    replace.mockClear();
    window.sessionStorage.clear();
  });
  afterEach(cleanup);

  it("[CF-01] ở /btvn: lọc xong vẫn ở /btvn, nhớ vào khoá riêng, không đè bộ lọc màn Lớp học", () => {
    duong = "/btvn";
    window.sessionStorage.setItem(CLASS_FILTER_STORAGE_KEY, "status=ACTIVE");
    ve(KHOA_BTVN);
    expect(replace).not.toHaveBeenCalled(); // không khôi phục nhầm bộ lọc của /classes
    fireEvent.change(screen.getByLabelText("Lọc theo cơ sở"), { target: { value: "cs1" } });
    expect(replace).toHaveBeenLastCalledWith("/btvn?centerId=cs1", { scroll: false });
    expect(window.sessionStorage.getItem(KHOA_BTVN)).toBe("centerId=cs1");
    expect(window.sessionStorage.getItem(CLASS_FILTER_STORAGE_KEY)).toBe("status=ACTIVE");
  });

  it("[CF-02] ở /classes: không truyền khoá thì vẫn nhớ và khôi phục như cũ", () => {
    duong = "/classes";
    window.sessionStorage.setItem(CLASS_FILTER_STORAGE_KEY, "status=ACTIVE");
    ve();
    expect(replace).toHaveBeenCalledWith("/classes?status=ACTIVE", { scroll: false });
  });
});
