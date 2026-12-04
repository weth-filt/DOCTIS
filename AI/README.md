# Mô hình phân loại nhãn đái tháo đường của DOCTIS

## Phạm vi đã chốt

Gaussian Naive Bayes sử dụng hai đặc trưng `glucose`, `bmi` để dự đoán **hai nhãn** của Pima Indians Diabetes Database:

- `0`: tested negative for diabetes, âm tính theo nhãn nguồn.
- `1`: tested positive for diabetes, dương tính theo nhãn nguồn.

Không có nhãn tiền đái tháo đường, giai đoạn bệnh hoặc phân biệt loại 1/loại 2. Không đổi nhãn của bộ dữ liệu bằng một bộ ngưỡng tự viết. Kết quả mô hình được hiển thị riêng với cảnh báo `Ổn định/Cao/Nguy hiểm` của `monitoring_rules.json`.

Đây là **mô hình nghiên cứu**, chưa được xác nhận lâm sàng trên người dùng DOCTIS tại Việt Nam. Việc chuyển sang dữ liệu có nguồn rõ ràng không có nghĩa mô hình đạt mục tiêu 90%; đọc kết quả thực trong báo cáo sinh ra sau khi chạy.

## Nguồn dữ liệu

- Nguồn ban đầu: National Institute of Diabetes and Digestive and Kidney Diseases, tài liệu UCI do Vincent Sigillito cung cấp.
- Tài liệu quy ước: https://raw.githubusercontent.com/jbrownlee/Datasets/master/pima-indians-diabetes.names
- Bản CSV được lưu lại: https://raw.githubusercontent.com/jbrownlee/Datasets/master/pima-indians-diabetes.data.csv
- Bài báo được trích trong tài liệu nguồn: Smith, Everhart, Dickson, Knowler và Johannes (1988), *Using the ADAP learning algorithm to forecast the onset of diabetes mellitus*, tr. 261–265.
- Bản nguồn có 768 dòng và 9 cột, không có tiêu đề. SHA-256 đã chốt trong `dataset_config.json`; tải lại khác SHA thì dừng để kiểm tra, không tự chấp nhận nguồn đổi nội dung.
- Quần thể nguồn: phụ nữ người Pima từ 21 tuổi. Glucose là **plasma glucose sau 2 giờ nghiệm pháp dung nạp đường uống**, đơn vị mg/dL. Đây không phải glucose lúc đói, số đo bất kỳ hoặc sau bữa ăn 2 giờ.

`Data.xlsx`, `TestData.xlsx` (ba nhãn) và `D:/DataPL.xlsx` không được ghép vào bộ Pima. Các file cũ được giữ nguyên. Dữ liệu 4.000 dòng chưa có tài liệu mở rộng và định nghĩa nhãn được lưu để đối chiếu, không dùng để suy ra một bộ nhãn mới.

## Cài đặt và chạy

Dùng cùng môi trường Python để huấn luyện và phục vụ. Phiên bản thư viện đang dùng được chốt trong `requirements.txt`. Các lệnh dưới chạy từ thư mục gốc dự án:

```powershell
python -m pip install -r AI/requirements.txt
python AI/fetch_dataset.py
python AI/train_model.py
python AI/ai_model.py
```

Trên máy hiện tại, các thư viện cần thiết đã có. Không cần cài lại nếu môi trường khớp. Khi dùng Python khác, nên tạo môi trường ảo rồi cài theo requirements. Không nạp `.pkl` từ nguồn không tin cậy; joblib/pickle có thể thực thi mã khi đọc.

`train_model.py` xác định đường dẫn từ chính thư mục AI, nên chạy từ thư mục gốc hoặc trong AI đều được. `--evaluate-only` sinh báo cáo và mô hình ứng viên nhưng giữ nguyên `health_model.pkl`. Khi lưu mô hình mới, bản cũ được sao lưu tại `evaluation/pima/previous_health_model.pkl` trước lần thay đầu tiên. Khởi động lại dịch vụ sau khi huấn luyện lại để nạp phiên bản mới.

API kiểm tra sẵn sàng: `http://127.0.0.1:8000/health`.

## Tập kiểm tra nằm ở đâu

Quy trình mặc định không dùng `TestData.xlsx` cũ. Nó đọc bộ Pima gốc, kiểm tra hai đặc trưng cần dùng rồi giữ riêng khoảng 20% dữ liệu bằng phần đầu của `StratifiedGroupKFold(5, shuffle=True, random_state=42)`. Các cặp glucose/BMI trùng nhau được giữ cùng nhóm, không xuất hiện ở hai phía. Phần được chọn cố định từ đầu; không đổi seed hay chọn phần có điểm cao nhất.

Glucose hoặc BMI bằng 0 được xem là thiếu giá trị cho hai đặc trưng này và không dùng trong mô hình hai biến. Những cột khác như insulin có số 0 không làm mất mẫu nếu glucose, BMI và nhãn vẫn hợp lệ. Không điền giá trị từ thống kê của tập kiểm tra vào tập huấn luyện.

Các tệp kết quả:

- `evaluation/pima/evaluation.md`: mô tả nguồn, cách chia, accuracy, balanced accuracy, precision/recall/F1 và ma trận nhầm lẫn.
- `evaluation/pima/evaluation.json`: kết quả có cấu trúc, SHA nguồn và phiên bản mô hình.
- `evaluation/pima/train_rows.csv`: số dòng nguồn, glucose, BMI và nhãn của tập học.
- `evaluation/pima/test_predictions.csv`: số dòng nguồn, nhãn thật, nhãn dự đoán và đúng/sai của từng mẫu kiểm tra.
- `evaluation/pima/candidate_model.pkl`: mô hình đúng trạng thái đã đánh giá.

CSV nguồn không có tiêu đề nên `source_row = 1` tương ứng dòng đầu. Các tệp xuất chứa số đo và nhãn; thư mục evaluation được gitignore và không cần đưa lên giao diện công khai. Mô hình được lưu sau khi học trên phần huấn luyện, **không học lại bằng tập kiểm tra sau đánh giá**. Kiểm tra chéo chỉ chạy trong phần huấn luyện để cung cấp thêm thông tin về độ dao động kết quả.

## Gọi dự đoán

```json
{
  "glucose": 148,
  "bmi": 33.6,
  "glucoseUnit": "mg/dL",
  "glucoseContext": "ogtt_2h"
}
```

Gửi JSON này tới `POST http://127.0.0.1:8000/predict`. Đây là ví dụ đầu vào nghiên cứu, không phải hướng dẫn lấy mẫu xét nghiệm.

- Hợp lệ và đúng ngữ cảnh: `predictionStatus = available`, có tên nhãn, mã nhãn và phiên bản mô hình.
- Loại đo khác/không biết: `predictionStatus = unsupported_context`, **không trả nhãn dự đoán**. Web/mobile vẫn lưu số đo và cảnh báo theo ngưỡng.
- Thiếu mô hình, metadata không hợp lệ hoặc sai phiên bản sklearn: HTTP 503. Không trả dự đoán thay thế.
- Glucose/BMI không dương, không hữu hạn hoặc JSON không đúng: HTTP 400.
- `mmol/L` được dịch vụ hỗ trợ quy đổi về mg/dL theo hệ số gần đúng 18; backend và các biểu mẫu hiện nhận/lưu mg/dL. Không tự suy đoán đơn vị từ độ lớn số nhập.

Trong backend, `AI_SERVICE_URL` trỏ tới dịch vụ Python. Backend gửi đơn vị tường minh và lưu dự đoán tách biệt với `riskSource = monitoring-rule`. Backend không gửi phép đo lúc đói/sau ăn/bất kỳ tới mô hình Pima. Bản ghi cũ không bị sửa lại hoặc tự tính lại nhãn.

Vercel đang chạy API Node không tự khởi chạy Flask trên máy cá nhân. Muốn dùng trên production, phải có dịch vụ Python truy cập được từ API và cấu hình `AI_SERVICE_URL` ở backend. Không đặt địa chỉ localhost của máy cá nhân vào cấu hình cloud. Không coi máy chủ phát triển Flask là cấu hình triển khai production.

## Kiểm tra

```powershell
python -m unittest discover -s AI -p test_model_pipeline.py -v
node --test backend/tests/modelPrediction.test.js backend/tests/healthPrediction.test.js backend/tests/monitoringRules.test.js
```

Các bài tự động dùng dữ liệu giả lập, không đọc/ghi Atlas. Chạy `train_model.py` là bước đánh giá dữ liệu nguồn thật. Hai việc này cần được phân biệt trong báo cáo.

`python AI/verify_model.py` nạp lại mô hình đã lưu và chạy toàn bộ các dòng kiểm tra qua API Flask trong bộ kiểm tra Python; kết quả phải khớp `test_predictions.csv`. Kết quả được ghi vào `evaluation/pima/verification.json`, không kết nối database.

Để kiểm tra thêm backend gọi dịch vụ thật qua HTTP, khởi động Python như trên, rồi chạy trong một terminal khác:

```powershell
$env:DOCTIS_ML_HTTP_TEST='1'
node --test backend/tests/realModel.http.test.js
```

Kiểm tra HTTP dùng số đo giả lập và thay thao tác lưu database bằng fixture; không phải kiểm tra toàn bộ Atlas production.

Khi ghi NFR5, mô tả bài toán phân loại nhị phân theo nhãn nguồn. Mục tiêu 90% chỉ là mục tiêu; không ghi thành độ chính xác đã đạt khi kết quả thực thấp hơn. Đặc biệt cần đọc recall của nhãn dương tính và số âm tính giả, không chỉ accuracy tổng thể.
