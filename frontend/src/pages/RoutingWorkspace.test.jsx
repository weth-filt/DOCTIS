import {render, screen, waitFor} from "@testing-library/react";
import RoutingWorkspace from "./RoutingWorkspace";
import API from "../services/api";
jest.mock("../services/api",()=>({__esModule:true,default:{get:jest.fn()}}));
jest.mock("react-router-dom",()=>({Link:({to,children,...props})=><a href={to} {...props}>{children}</a>,Navigate:()=>null}),{virtual:true});
jest.mock("../components/coordination/PatientRoutingPanel",()=>()=> <section aria-label="Yêu cầu chăm sóc bệnh nhân"/>);

beforeEach(()=>{localStorage.clear();localStorage.setItem("token","test-token-only");jest.clearAllMocks();});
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
