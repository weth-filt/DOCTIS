import {fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import RoutingWorkspace from "./RoutingWorkspace";
import API from "../services/api";
jest.mock("../services/api",()=>({__esModule:true,default:{get:jest.fn(),post:jest.fn()}}));
jest.mock("react-router-dom",()=>({Link:({to,children,...props})=><a href={to} {...props}>{children}</a>,Navigate:()=>null}),{virtual:true});
jest.mock("../components/coordination/PatientRoutingPanel",()=>()=> <section aria-label="Yêu cầu chăm sóc bệnh nhân"/>);

beforeEach(()=>{localStorage.clear();localStorage.setItem("token","test-token-only");jest.clearAllMocks();});

test("pending membership lookup does not label a manager as patient or expose a patient dashboard link",()=>{
  API.get.mockImplementation(()=>new Promise(()=>{}));
  render(<RoutingWorkspace/>);
  expect(screen.getByText("Đang xác minh quyền")).toBeTruthy();
  expect(screen.queryByRole("link",{name:"Về tổng quan"})).toBeNull();
  expect(screen.queryByText("Bệnh nhân",{exact:true})).toBeNull();
});
test("hospital manager role user receives hospital workspace without the patient form or dashboard link",async()=>{
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"user",managedHospitalIds:["hospital-fixture"],enabled:true}:path==="/v2/routing/hospitals"?{hospitals:[{_id:"hospital-fixture",name:"MÔ PHỎNG · Cơ sở",routingPolicy:{version:1}}]}:path.endsWith("/doctors")?{doctors:[],nextCursor:null}:{rows:[],nextCursor:null}}));
  render(<RoutingWorkspace/>);
  expect(await screen.findByRole("tab",{name:"Chính sách và công suất"})).toBeTruthy();
  await waitFor(()=>expect(screen.getByText("MÔ PHỎNG · Cơ sở")).toBeTruthy());
  expect(screen.queryByRole("region",{name:"Yêu cầu chăm sóc bệnh nhân"})).toBeNull();
  expect(screen.queryByRole("link",{name:"Về tổng quan"})).toBeNull();
  expect(API.get.mock.calls.some(([path])=>path==="/v2/routing/metrics")).toBe(false);
});
test("ordinary patient keeps own care request panel and cannot see staff tabs",async()=>{
  API.get.mockResolvedValue({data:{role:"user",managedHospitalIds:[],enabled:true}});
  render(<RoutingWorkspace/>);
  expect(await screen.findByRole("region",{name:"Yêu cầu chăm sóc bệnh nhân"})).toBeTruthy();
  expect(screen.queryByRole("tab",{name:"Chính sách và công suất"})).toBeNull();
  expect(API.get.mock.calls.map(([path])=>path)).toEqual(["/v2/routing/me"]);
});
test("ending care requires confirmation and keeps the selected revision and reason",async()=>{
  const row={_id:"intake-fixture",patientId:{fullName:"Bệnh nhân giả lập"},routingStatus:"assigned",status:"assigned",revision:7,createdAt:new Date().toISOString()};
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"user",managedHospitalIds:["hospital-fixture"],enabled:true}:path==="/v2/routing/hospitals"?{hospitals:[]}:path.endsWith("/doctors")?{doctors:[],nextCursor:null}:{rows:[row],nextCursor:null}}));
  API.post.mockResolvedValue({data:{}});
  render(<RoutingWorkspace/>);
  fireEvent.click(await screen.findByRole("button",{name:"Xem hồ sơ Bệnh nhân giả lập"}));
  fireEvent.change(screen.getByLabelText("Lý do / ghi nhận quyết định"),{target:{value:"Quyết định giả lập đã đối chiếu"}});
  fireEvent.click(screen.getByRole("button",{name:"Ghi nhận kết thúc theo dõi"}));
  const dialog=screen.getByRole("dialog",{name:"Kết thúc theo dõi hồ sơ?"});
  expect(API.post).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button",{name:"Quay lại"}));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(API.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Ghi nhận kết thúc theo dõi"}));
  fireEvent.click(screen.getByRole("button",{name:"Xác nhận quyết định"}));
  await waitFor(()=>expect(API.post).toHaveBeenCalledTimes(1));
  expect(API.post).toHaveBeenCalledWith("/v2/routing/intakes/intake-fixture/end-care",expect.objectContaining({revision:7,reason:"Quyết định giả lập đã đối chiếu",requestId:expect.any(String)}));
});
test("policy settings tab renders structured cards, warns when weights do not sum to 1, and toggles weekday chips",async()=>{
  const hospital={_id:"hospital-fixture",name:"MÔ PHỎNG · Cơ sở",routingPolicy:{version:2,enabled:true,serviceCodes:["diabetes_t2"],populations:["adult"],dailyNewLimit:20,shiftWorkUnits:40,reservationMinutes:30,maxDistanceKm:15,estimatedWaitMinutes:25,weights:{distance:0.45,load:0.35,wait:0.2},shifts:[{code:"s1",start:"08:00",end:"17:00",weekdays:[1,2]}]}};
  API.get.mockImplementation(path=>Promise.resolve({data:path==="/v2/routing/me"?{role:"admin",managedHospitalIds:[],enabled:true}:path==="/v2/routing/hospitals"?{hospitals:[hospital]}:path.endsWith("/doctors")?{doctors:[],nextCursor:null}:path==="/v2/routing/metrics"?{statuses:[],jobs:[],capacities:[],operations:{requests:[]},assignmentLatency:{},control:{revision:1,paused:false}}:{rows:[],nextCursor:null}}));
  render(<RoutingWorkspace/>);
  fireEvent.click(await screen.findByRole("tab",{name:"Chính sách và công suất"}));
  expect(await screen.findByText(/Tổng: 1\.00/)).toBeTruthy();
  const distInput=screen.getByLabelText("Khoảng cách");
  fireEvent.change(distInput,{target:{value:"0.6"}});
  expect(screen.getByText(/Tổng: 1\.15/)).toBeTruthy();
  const wedChip=screen.getByRole("button",{name:"Thứ Tư (T4)"});
  expect(wedChip.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(wedChip);
  expect(wedChip.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button",{name:/Hủy \/ Khôi phục/}));
  expect(screen.getByText(/Tổng: 1\.00/)).toBeTruthy();
});
