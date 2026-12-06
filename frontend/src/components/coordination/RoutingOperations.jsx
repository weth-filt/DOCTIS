const labels = { registration: "Đăng ký", login: "Đăng nhập", notification: "Thông báo", routing_api: "API điều phối", transaction_retry: "Transaction chạy lại" };
export default function RoutingOperations({ operations, assignmentLatency }) {
  if (!operations) return <p role="status">Chưa có số liệu vận hành.</p>;
  const { reconciliation: report, reconciliationStale, requests = [] } = operations;
  return <section aria-label="Đối soát và vận hành"><h3>Đối soát công suất</h3>
    {assignmentLatency && <p>Phân vị phân công tính từ lúc tạo hồ sơ đến lần phân công đầu tiên, trên {assignmentLatency.samples} hồ sơ{assignmentLatency.truncated ? " gần nhất; đã giới hạn ở 10.000 mẫu" : ""}.</p>}
    {reconciliationStale && <p role="alert" className="coord-warning">Chưa có kết quả đối soát trong 3 phút gần nhất. Kiểm tra worker.</p>}
    {report && <><p>Kiểm tra lúc {new Date(report.checkedAt).toLocaleString("vi-VN")} · {report.scanned} counter · {report.issueCount ?? report.issues.length} sai lệch.</p>
      {report.truncated && <p role="alert">Kết quả bị giới hạn; chưa thể kết luận toàn bộ dữ liệu cân bằng.</p>}
      {!!report.issues.length && <><p role="alert">Cần đối chiếu nguồn trước khi sửa dữ liệu. Hệ thống chỉ báo cáo sai lệch.</p><div className="routing-table"><table><thead><tr><th>Counter</th><th>Trường</th><th>Đang lưu</th><th>Đối chiếu</th></tr></thead><tbody>{report.issues.map((row, i) => <tr key={i}><td>{row.model} · {String(row.entityId).slice(-8)}</td><td>{row.field}</td><td>{row.actual}</td><td>{row.expected}</td></tr>)}</tbody></table></div></>}
    </>}
    <h3>Yêu cầu trong 60 phút</h3><p>Số liệu được gom theo phút, cập nhật sau khoảng 5 giây. p95 là cận trên của nhóm thời gian, không phải giá trị đo chính xác.</p>
    {!requests.length ? <p>Chưa có mẫu đã lưu.</p> : <div className="routing-table"><table><thead><tr><th>Luồng</th><th>Số lần</th><th>Lỗi</th><th>p95 (cận trên)</th></tr></thead><tbody>{requests.map(row => <tr key={row.category}><td>{labels[row.category] || row.category}</td><td>{row.count}</td><td>{row.errors}</td><td>{row.category === "transaction_retry" ? "Không áp dụng" : row.p95UpperBoundMs == null ? "> 300 giây" : `${row.p95UpperBoundMs} ms`}</td></tr>)}</tbody></table></div>}
  </section>;
}
