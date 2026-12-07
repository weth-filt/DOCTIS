import { fireEvent, render, screen } from "@testing-library/react";
import { MonthCard } from "./ClinicalShell";
import { ClinicalDonut } from "./ClinicalCharts";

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
