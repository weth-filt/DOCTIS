"""Flask entry point. An unconfirmed model returns 503 instead of guessing."""
from pathlib import Path
from flask import Flask, request, jsonify
from model_inference import ModelInference
from monitoring_rules import assess, RULES


def create_app(model_path=None, inference=None):
    app = Flask(__name__)
    unavailable = None
    if inference is None:
        try:
            inference = ModelInference.load(model_path or Path(__file__).with_name("health_model.pkl"))
        except Exception as error:
            unavailable = str(error) if isinstance(error, ValueError) else "MODEL_NOT_READY"
            app.logger.warning("Prediction model is not ready; retrain with confirmed dataset metadata.")
    app.config["MODEL_INFERENCE"] = inference

    @app.get("/health")
    def health():
        if inference is None:
            return jsonify({"ready": False, "code": unavailable, "message": "Chạy train_model.py sau khi xác nhận đơn vị và định nghĩa nhãn."}), 503
        return jsonify({"ready": True, "algorithm": "GaussianNB", "modelVersion": inference.metadata["model_version"], "inputGlucoseUnit": "mg/dL", "modelGlucoseUnit": inference.metadata["dataset_glucose_unit"], "requiredGlucoseContext": inference.metadata["required_glucose_context"], "researchOnly": True})

    @app.post("/predict")
    def predict():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"error": "Cần đối tượng JSON chứa glucose, bmi và glucoseUnit."}), 400
        if inference is None:
            return jsonify({"error": "Mô hình chưa sẵn sàng; chưa có kết quả dự đoán.", "code": "MODEL_NOT_READY"}), 503
        try:
            result, monitoring = inference.predict(data)
            recommendation = "Mô hình nghiên cứu phân loại nhãn theo dữ liệu Pima; bác sĩ cần đánh giá thêm để kết luận chẩn đoán." if result["predictionStatus"] == "available" else "Đã ghi nhận chỉ số; loại phép đo chưa phù hợp với mô hình Pima nên không đưa ra dự đoán."
            return jsonify({**result, "riskLevel": assess(monitoring), "riskSource": "monitoring-rule", "monitoringRuleVersion": RULES["version"], "recommendation": recommendation})
        except ValueError as error:
            return jsonify({"error": str(error)}), 400
        except Exception:
            app.logger.error("Prediction failed without exposing medical inputs.")
            return jsonify({"error": "Không thể chạy mô hình dự đoán."}), 503

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False)
