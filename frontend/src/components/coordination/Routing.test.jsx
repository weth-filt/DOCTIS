import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import API from "../../services/api";
import PatientRoutingPanel from "./PatientRoutingPanel";
import RoutingConsent, { defaultConsent } from "./RoutingConsent";
jest.mock("../../services/api", () => ({ get: jest.fn(), post: jest.fn() }));
const intake = { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", revision: 3, routingStatus: "needs_information", routingReason: "CONSENT_AND_CARE_NEED_REQUIRED", status: "waiting_hospital", acceptedAt: null };
beforeEach(() => { jest.clearAllMocks(); API.get.mockResolvedValue({ data: { enabled: true, hospitals: [], intake } }); API.post.mockResolvedValue({ data: {} }); });
test("routing never preselects consent or creates a request while reading status", async () => {
  render(<PatientRoutingPanel />);
  await screen.findByText("Cần bổ sung lựa chọn");
  expect(screen.getAllByRole("checkbox").every(box => !box.checked)).toBe(true);
  expect(API.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/Tôi đang có nhu cầu/));
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý chia sẻ/));
  fireEvent.click(screen.getByRole("button", { name: "Gửi lựa chọn chăm sóc" }));
  await waitFor(() => expect(API.post).toHaveBeenCalledTimes(1));
  expect(API.post.mock.calls[0][0]).toBe("/v2/routing/request");
  expect(API.post.mock.calls[0][1]).toMatchObject({ revision: 3, consent: { sharing: true, careNeedConfirmed: true, geocoding: false, allowAlternate: false } });
  expect(API.post.mock.calls[0][1].requestId).toBeTruthy();
});
test("network retry reuses idempotency key and an assigned patient can only request review", async () => {
  API.get.mockResolvedValue({ data: { enabled: true, hospitals: [], intake: { ...intake, status: "assigned", routingStatus: "assigned", acceptedAt: "2026-12-01" } } });
  API.post.mockRejectedValueOnce(new Error("network"));
  render(<PatientRoutingPanel />);
  const reason = await screen.findByLabelText("Lý do đề nghị đổi bác sĩ");
  expect(screen.queryByRole("button", { name: "Gửi lựa chọn chăm sóc" })).toBeNull();
  fireEvent.change(reason, { target: { value: "Muốn cơ sở xem xét lịch theo dõi" } });
  fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu xem xét" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu xem xét" }));
  await waitFor(() => expect(API.post).toHaveBeenCalledTimes(2));
  expect(API.post.mock.calls[0][1].requestId).toBe(API.post.mock.calls[1][1].requestId);
  expect(API.post.mock.calls[1][0]).toContain("/change-request");
});
test("unknown distance permission is independent from alternate hospital permission", () => {
  const onChange = jest.fn(); render(<RoutingConsent value={defaultConsent()} onChange={onChange} />);
  fireEvent.click(screen.getByLabelText(/chưa xác định được khoảng cách/));
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ allowUnknownDistance: true, allowAlternate: false, sharing: false }));
});
