import {render, screen, waitFor, fireEvent, within} from "@testing-library/react";
import OperationsPreview from "./OperationsPreview";
import {RoutingTimeline, ThemeChoice} from "./PremiumPrimitives";
import {StudioPreferencesProvider, STUDIO_PREFERENCES_KEY} from "../studio/StudioPreferences";
import API from "../../services/api";
jest.mock("../../services/api",()=>({__esModule:true,default:{get:jest.fn()}}));
beforeEach(()=>{localStorage.clear();jest.clearAllMocks();});

test("patient overview displays only actual address, hospital and assigned doctor",async()=>{
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"user",intake:{routingStatus:"assigned",acceptedAt:"2026-12-06"}}:{address:{ward:"Hải Châu",address:"Nhà mẫu GIẢ LẬP"},hospital:{name:"MÔ PHỎNG · Cơ sở"},doctor:{fullName:"Bác sĩ GIẢ LẬP"}}}));
  render(<OperationsPreview patient/>);
  expect(await screen.findByText("Phường Hải Châu")).toBeTruthy();
  expect(screen.getByText("Nhà mẫu GIẢ LẬP")).toBeTruthy();
  expect(screen.getByText("Bác sĩ GIẢ LẬP")).toBeTruthy();
  expect(API.get.mock.calls.map(([p])=>p)).toEqual(["/v2/routing/me","/care-team"]);
  expect(screen.getByRole("list",{name:"Các bước điều phối"}).querySelector('[aria-current="step"]').textContent).toContain("Theo dõi");
});

test("doctor reads own queue instead of admin metrics and labels page-limited totals",async()=>{
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"doctor",profile:{dailyNewLimit:10}}:{rows:[{routingStatus:"assigned"}],nextCursor:"next"}}));
  render(<OperationsPreview/>);
  expect(await screen.findByText(/Còn hồ sơ ở trang tiếp theo/)).toBeTruthy();
  expect(API.get.mock.calls.map(([p])=>p)).toEqual(["/v2/routing/me","/v2/routing/queue"]);
  expect(screen.getByText(/không phải công suất còn trống/)).toBeTruthy();
});

test("read error shows retry and does not invent healthy worker status",async()=>{
  API.get.mockRejectedValue(new Error("offline"));
  render(<OperationsPreview/>);
  expect(await screen.findByRole("alert")).toBeTruthy();
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"admin"}:{statuses:[]}}));
  fireEvent.click(screen.getByRole("button",{name:"Thử lại"}));
  await waitFor(()=>expect(screen.queryByRole("alert")).toBeNull());
  expect(await screen.findByText(/Chưa có hồ sơ trong phạm vi/)).toBeTruthy();
});

test.each([undefined,"exception","urgent_review","reconciliation"])("timeline does not mark a running step for %s",status=>{
  render(<RoutingTimeline status={status} accepted/>);
  expect(screen.getByRole("list").querySelector('[aria-current="step"]')).toBeNull();
});

test("theme choice saves system mode independently of resolved light/dark",()=>{
  render(<StudioPreferencesProvider><ThemeChoice/></StudioPreferencesProvider>);
  fireEvent.click(screen.getByRole("button",{name:"Giao diện hệ thống"}));
  expect(JSON.parse(localStorage.getItem(STUDIO_PREFERENCES_KEY)).theme).toBe("system");
  expect(screen.getByRole("button",{name:"Giao diện hệ thống"}).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(within(screen.getByRole("group")).getByRole("button",{name:"Giao diện tối"}));
  expect(document.documentElement.dataset.doctisTheme).toBe("dark");
});
