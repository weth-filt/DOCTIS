import { render, screen } from "@testing-library/react";
import RoutingOperations from "./RoutingOperations";

test("missing or incomplete reconciliation never displays a healthy result", () => {
  render(<RoutingOperations operations={{ reconciliationStale: true, reconciliation: { checkedAt: "2026-12-05T00:00:00Z", scanned: 1, issueCount: 210, truncated: true, issues: [{ model: "DoctorCapacity", entityId: "synthetic", field: "reserved", actual: 2, expected: 1 }] }, requests: [] }} />);
  expect(screen.getByText(/210 sai lệch/)).toBeTruthy();
  expect(screen.getByText(/Kết quả bị giới hạn/)).toBeTruthy();
  expect(screen.getByText(/Kiểm tra worker/)).toBeTruthy();
  expect(screen.getByText(/chỉ báo cáo sai lệch/)).toBeTruthy();
});

test("histogram bound and absent samples are labelled honestly", () => {
  const { rerender } = render(<RoutingOperations />);
  expect(screen.getByRole("status").textContent).toContain("Chưa có số liệu");
  rerender(<RoutingOperations operations={{ requests: [{ category: "registration", count: 20, errors: 1, p95UpperBoundMs: 2000 }] }} />);
  expect(screen.getByText("2000 ms")).toBeTruthy();
  expect(screen.getByText(/không phải giá trị đo chính xác/)).toBeTruthy();
});
