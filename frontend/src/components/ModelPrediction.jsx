import '../CSS/model-prediction.css';

export default function ModelPrediction({ health }) {
  const available = health?.predictionStatus === 'available' && health?.predictionSource === 'gaussian-naive-bayes' && Boolean(health?.predictionModelVersion);
  const missing = !health || health.predictionStatus === 'insufficient_data' || health.glucose == null;
  const unsupported = health?.predictionStatus === 'unsupported_context';
  return <section className="model-prediction" aria-label="Kết quả mô hình phân loại">
    <div className="model-prediction-heading"><h3>Phân loại bằng Gaussian Naive Bayes</h3><span>Mô hình nghiên cứu Pima · glucose và BMI</span></div>
    {available ? <>
      <p className="model-prediction-result">{health.prediction}</p>
      <p className="model-prediction-description">Kết quả phân loại theo bộ dữ liệu đã huấn luyện. Bác sĩ cần đối chiếu thêm thông tin để kết luận chẩn đoán.</p>
      {Array.isArray(health.predictionWarnings) && health.predictionWarnings.length > 0 && <ul className="model-prediction-warnings">{health.predictionWarnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
    </> : <p className="model-prediction-description">{missing ? 'Cần lưu một lần đo có glucose, chiều cao, cân nặng và loại phép đo để kiểm tra khả năng áp dụng mô hình.' : unsupported ? 'Đã lưu chỉ số. Mô hình Pima dùng glucose sau 2 giờ nghiệm pháp dung nạp (OGTT); loại số đo hiện tại không phù hợp nên không đưa ra dự đoán.' : 'Lần đo này chưa có kết quả từ mô hình đã xác nhận dữ liệu. Các chỉ số đã lưu vẫn được giữ trong lịch sử.'}</p>}
  </section>;
}
