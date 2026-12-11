import { fireEvent, render, screen } from "@testing-library/react";
import { ClinicalSparkline, MonthCard } from "./ClinicalShell";
import { ClinicalBars, ClinicalCapacityChart, ClinicalDonut } from "./ClinicalCharts";

test("calendar counts saved appointments only and changes the displayed month",()=>{
  const date=new Date(), nextMonth=new Date(date.getFullYear(),date.getMonth()+1,12,10);
  render(<MonthCard appointments={[{appointmentDate:new Date(date.getFullYear(),date.getMonth(),10,10).toISOString()},{appointmentDate:nextMonth.toISOString()}]}/>);
  expect(screen.getByText("1 lịch hẹn đã lưu trong tháng.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Ngày 10, có lịch hẹn"}));
  expect(screen.getByText("1 lịch hẹn ngày 10.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Xem tháng sau"}));
  expect(screen.getByRole("heading",{name:nextMonth.toLocaleDateString("vi-VN",{month:"long",year:"numeric"})})).toBeTruthy();
  expect(screen.getByRole("button",{name:"Ngày 12, có lịch hẹn"})).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Ngày 13, chưa có lịch hẹn"}));
  expect(screen.getByText("0 lịch hẹn ngày 13.")).toBeTruthy();
});
test("empty operational data does not create a fake donut",()=>{
  render(<ClinicalDonut rows={[{name:"Không có",value:0},{name:"Không hợp lệ",value:NaN}]}/>);
  expect(screen.getByText("Chưa có số liệu")).toBeTruthy();
  expect(screen.queryByRole("img")).toBeNull();
});
test("capacity chart retains reservations and limits without inventing missing counter data",()=>{
  const {rerender}=render(<ClinicalCapacityChart counters={[{doctorId:"doctor-fixture",shiftKey:"shift-fixture",pendingWorkUnits:2,reservedWorkUnits:1,capacityUnits:4}]}/>);
  expect(screen.getByRole("img",{name:/3\/4 đơn vị/})).toBeTruthy();
  rerender(<ClinicalCapacityChart counters={[{doctorId:"unknown",shiftKey:"unknown",capacityUnits:4}]}/>);
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByText("Chưa có số liệu công suất theo ca")).toBeTruthy();
});
test("sparkline only renders when at least two real numeric readings exist",()=>{
  const {container,rerender}=render(<ClinicalSparkline values={[105]}/>);
  expect(container.querySelector("svg")).toBeNull();
  rerender(<ClinicalSparkline values={[98,105,101]}/>);
  expect(container.querySelector("svg.ci-sparkline path")).not.toBeNull();
});
test("bar chart switches to horizontal layout when doctor names are long and summarizes zero-count doctors",()=>{
  const {container}=render(<ClinicalBars rows={[{name:"doctor-family-a",value:3},{name:"doctor-hoanmy-a",value:2},{name:"doctor-idle",value:0}]}/>);
  expect(container.querySelector(".ci-bar-chart.is-horizontal")).not.toBeNull();
  expect(screen.getByText(/\+1 bác sĩ khác hiện có 0 bệnh nhân phân công/)).toBeTruthy();
});
