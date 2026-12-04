"""Evaluate binary GaussianNB on the original Pima data with an exported holdout.

Run from any directory: python AI/train_model.py
Original Excel workbooks are not used or modified.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import tempfile
import unicodedata

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.metrics import accuracy_score, balanced_accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.naive_bayes import GaussianNB

BASE = Path(__file__).resolve().parent
FEATURES = ["glucose", "bmi"]
LABELS = [0, 1]


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", str(value)).casefold().split())


def read_dataset(path):
    is_csv = Path(path).suffix.lower() == ".csv"
    if is_csv:
        raw = pd.read_csv(path, header=None)
        if raw.shape[1] != 9:
            raise ValueError("CSV Pima gốc phải có 9 cột và không có hàng tiêu đề.")
        raw.columns = ["pregnancies", "glucose", "diastolic", "skin_thickness", "insulin", "bmi", "pedigree", "age", "label"]
    else:
        raw = pd.read_excel(path, sheet_name=0)
    aliases = {"glucose máu": "glucose", "glucozo máu": "glucose", "glucose": "glucose", "bmi": "bmi", "nhãn": "label", "disease": "label", "label": "label", "outcome": "label"}
    columns = {}
    for column in raw.columns:
        key = aliases.get(normalize(column))
        if key:
            if key in columns:
                raise ValueError(f"{Path(path).name}: trùng cột {key}.")
            columns[key] = column
    if set(columns) != {"glucose", "bmi", "label"}:
        raise ValueError(f"{Path(path).name}: cần cột glucose máu, BMI và Nhãn.")
    values = pd.DataFrame({key: pd.to_numeric(raw[col].astype(str).str.strip().str.replace(",", ".", regex=False), errors="coerce") for key, col in columns.items()})
    if not values.label.dropna().isin(LABELS).all():
        raise ValueError("Bài toán hiện tại chỉ có nhãn 0/1 của Pima; không ghép bộ ba nhãn cũ.")
    offset = 1 if is_csv else 2
    values["source_row"] = np.arange(offset, len(raw) + offset)
    valid = np.isfinite(values[FEATURES + ["label"]]).all(axis=1) & (values.glucose > 0) & (values.bmi > 0) & values.label.isin(LABELS)
    rejected = values.loc[~valid, "source_row"].astype(int).tolist()
    values = values.loc[valid].copy()
    values["label"] = values.label.astype(int)
    if values.empty:
        raise ValueError(f"{Path(path).name}: không có dòng hợp lệ.")
    # Names are used in memory only to exclude repeated patients. Never train
    # on identities or export them in reports/model metadata.
    identity_cols = [col for col in raw.columns if normalize(col) in {"tên bệnh nhân", "năm sinh", "giới tính"}]
    def patient_key(i):
        if len(identity_cols) != 3 or raw.loc[i, identity_cols].isna().any():
            return ""
        return hashlib.sha256("|".join(normalize(raw.at[i, col]) for col in identity_cols).encode("utf-8")).hexdigest()
    values["patient_key"] = [patient_key(i) for i in values.index]
    values["feature_key"] = [f"{g:.12g}|{b:.12g}" for g, b in values[FEATURES].itertuples(index=False, name=None)]
    return values.reset_index(drop=True), {"file": Path(path).name, "sha256": digest(path), "sheet": None if is_csv else str(pd.ExcelFile(path).sheet_names[0]), "source_rows": len(raw), "valid_rows": len(values), "rejected_source_rows": rejected, "rows_without_patient_key": int((values.patient_key == "").sum()), "row_numbering": "CSV không có tiêu đề, đếm từ 1" if is_csv else "Excel đếm từ 2 sau hàng tiêu đề"}


def separate_holdout(data, test):
    held_patients = set(test.loc[test.patient_key != "", "patient_key"])
    overlap = data.feature_key.isin(test.feature_key) | data.patient_key.isin(held_patients)
    train = data.loc[~overlap].reset_index(drop=True)
    if set(train.label) != set(LABELS):
        raise ValueError("Tập huấn luyện sau tách phải có đủ nhãn 0, 1.")
    return train, {"removed_from_data_to_keep_test_separate": int(overlap.sum()), "removed_source_rows": data.loc[overlap, "source_row"].astype(int).tolist(), "remaining_feature_overlap": int(train.feature_key.isin(test.feature_key).sum()), "remaining_patient_overlap": int(train.loc[train.patient_key != "", "patient_key"].isin(held_patients).sum())}


def cv_groups(frame):
    """Keep repeated patients OR identical feature pairs in the same fold."""
    parents = list(range(len(frame)))
    def find(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i
    seen = {}
    for i, row in frame.iterrows():
        for key in ["feature:" + row.feature_key] + (["patient:" + row.patient_key] if row.patient_key else []):
            if key in seen:
                parents[find(i)] = find(seen[key])
            else:
                seen[key] = i
    return np.array([find(i) for i in range(len(frame))])


def evaluate(y, pred):
    return {"accuracy": float(accuracy_score(y, pred)), "balanced_accuracy": float(balanced_accuracy_score(y, pred)), "correct": int(np.sum(np.asarray(y) == pred)), "count": len(y), "labels": LABELS, "confusion_matrix": confusion_matrix(y, pred, labels=LABELS).tolist(), "classification_report": classification_report(y, pred, labels=LABELS, output_dict=True, zero_division=0)}


def atomic_dump(value, path):
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=".model-", suffix=".tmp", dir=path.parent)
    os.close(fd)
    try:
        joblib.dump(value, name)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def run(data_path, test_path, output_dir, config_path, model_path, evaluate_only=False):
    config = json.loads(Path(config_path).read_text(encoding="utf-8"))
    unit = config.get("dataset_glucose_unit")
    if unit not in (None, "mg/dL", "mmol/L"):
        raise ValueError("dataset_glucose_unit chỉ nhận mg/dL, mmol/L hoặc null khi chưa xác nhận.")
    if config.get("source_sha256") and digest(data_path) != config["source_sha256"]:
        raise ValueError("Dữ liệu không khớp SHA-256 nguồn đã chốt; cần đối chiếu nguồn trước khi chạy.")
    data, data_info = read_dataset(data_path)
    if test_path:
        test, test_info = read_dataset(test_path)
        train, separation = separate_holdout(data, test)
        split_method = "explicit holdout; remove matching patients or feature pairs"
    else:
        # Freeze the first seeded fold; do not select a different fold after
        # seeing its accuracy. Equal feature pairs stay together.
        groups = cv_groups(data)
        fit_indices, test_indices = next(StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42).split(data[FEATURES], data.label, groups))
        train, test = data.iloc[fit_indices].reset_index(drop=True), data.iloc[test_indices].reset_index(drop=True)
        test_info = {"file": data_info["file"], "sha256": data_info["sha256"], "subset": "held-out first fold", "source_rows": len(test)}
        split_method = "first fold of StratifiedGroupKFold(5, shuffle=True, random_state=42), approximately 80/20"
        separation = {"remaining_feature_overlap": int(train.feature_key.isin(test.feature_key).sum()), "remaining_patient_overlap": None if data_info["rows_without_patient_key"] else 0, "removed_from_data_to_keep_test_separate": 0}
    if set(train.label) != set(LABELS) or set(test.label) != set(LABELS):
        raise ValueError("Cần đủ nhãn 0/1 ở cả tập học và tập kiểm tra.")
    model = GaussianNB()
    # The estimator saved below is exactly the evaluated estimator: never
    # refit on the test rows after evaluation or tune parameters using TestData.
    model.fit(train[FEATURES], train.label)
    prediction = model.predict(test[FEATURES])
    metrics = evaluate(test.label, prediction)
    groups = cv_groups(train)
    folds = min(5, min(len(np.unique(groups[train.label.to_numpy() == label])) for label in LABELS))
    cv_results = []
    if folds >= 2:
        for fit_indices, validation_indices in StratifiedGroupKFold(n_splits=folds, shuffle=True, random_state=42).split(train[FEATURES], train.label, groups):
            estimator = GaussianNB().fit(train.iloc[fit_indices][FEATURES], train.iloc[fit_indices].label)
            cv_results.append(float(accuracy_score(train.iloc[validation_indices].label, estimator.predict(train.iloc[validation_indices][FEATURES]))))
    created = datetime.now(timezone.utc).isoformat()
    label_names = config.get("label_names", {})
    definitions_confirmed = config.get("label_definitions_confirmed") is True and all(str(label_names.get(str(i), "")).strip() for i in LABELS)
    recipe_sha = digest(__file__)
    version = "gnb-" + hashlib.sha256(json.dumps({"data": data_info["sha256"], "test_rows": test.source_row.astype(int).tolist(), "config": config, "sklearn": sklearn.__version__, "recipe_sha256": recipe_sha}, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
    metadata = {"schema_version": 1, "model_version": version, "algorithm": "GaussianNB", "features": FEATURES, "dataset_glucose_unit": unit, "api_glucose_unit": "mg/dL", "bmi_unit": "kg/m²", "label_names": {str(i): str(label_names.get(str(i)) or f"Nhãn {i}") for i in LABELS}, "label_definitions_confirmed": definitions_confirmed, "trained_at": created, "sklearn_version": sklearn.__version__, "numpy_version": np.__version__, "training_rows": len(train), "test_rows": len(test), "training_ranges": {feature: {"min": float(train[feature].min()), "max": float(train[feature].max())} for feature in FEATURES}, "dataset_source": config.get("dataset_source", "Chưa xác nhận"), "clinical_validation": False}
    metadata.update({"task": "binary-diabetes-research", "required_glucose_context": config.get("required_glucose_context"), "source_population": config.get("source_population"), "recipe_sha256": recipe_sha, "source_sha256": data_info["sha256"]})
    activated = bool(unit and definitions_confirmed and config.get("required_glucose_context") and not evaluate_only)
    report = {"metadata": metadata, "sources": [data_info, test_info], "split": {"method": split_method, "train_rows": len(train), "test_rows": len(test), **separation}, "class_counts": {"train": {str(k): int(v) for k,v in train.label.value_counts().sort_index().items()}, "test": {str(k): int(v) for k,v in test.label.value_counts().sort_index().items()}}, "holdout": metrics, "cross_validation_on_training_only": {"method": "StratifiedGroupKFold", "random_state": 42, "folds": folds, "accuracy_by_fold": cv_results, "mean_accuracy": float(np.mean(cv_results)) if cv_results else None}, "target_accuracy": 0.9, "target_met_on_this_holdout": metrics["accuracy"] >= .9, "active_model_written": activated, "limitations": ["Pima gồm phụ nữ từ 21 tuổi; chưa xác nhận trên quần thể người dùng Việt Nam.", "Glucose nguồn là 2 giờ sau nghiệm pháp dung nạp, không thay bằng số đo bất kỳ.", "Hai đặc trưng và nhãn nhị phân không đánh giá giai đoạn, loại bệnh hoặc phác đồ điều trị."]}
    output_dir = Path(output_dir); output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "evaluation.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    train[["source_row", *FEATURES, "label"]].to_csv(output_dir / "train_rows.csv", index=False, encoding="utf-8-sig")
    predictions = test[["source_row", *FEATURES, "label"]].rename(columns={"label": "actual_label"}).copy()
    predictions["predicted_label"] = prediction; predictions["correct"] = prediction == test.label.to_numpy()
    predictions.to_csv(output_dir / "test_predictions.csv", index=False, encoding="utf-8-sig")
    bundle = {"schema_version": 1, "model": model, "metadata": metadata}
    atomic_dump(bundle, output_dir / "candidate_model.pkl")
    if activated:
        model_path=Path(model_path)
        if model_path.exists() and not (output_dir / "previous_health_model.pkl").exists():
            (output_dir / "previous_health_model.pkl").write_bytes(model_path.read_bytes())
        atomic_dump(bundle, model_path)
    matrix_lines = ["| Thực tế / Dự đoán | " + " | ".join(map(str, LABELS)) + " |", "| " + " | ".join(["---"] * (len(LABELS)+1)) + " |"] + ["| " + " | ".join(map(str, [label, *row])) + " |" for label, row in zip(LABELS, metrics["confusion_matrix"])]
    per_class = ["| Nhãn | Precision | Recall | F1 | Số mẫu |", "| --- | --- | --- | --- | --- |"]
    for i in LABELS:
        r=metrics["classification_report"][str(i)]
        per_class.append(f"| {i} | {r['precision']:.2%} | {r['recall']:.2%} | {r['f1-score']:.2%} | {int(r['support'])} |")
    cv_text = f"{np.mean(cv_results):.2%}" if cv_results else "Chưa đủ nhóm để đánh giá"
    summary = f"""# Đánh giá Gaussian Naive Bayes của DOCTIS

Ngày chạy UTC: {created}
Phiên bản mô hình: `{version}`

## Dữ liệu và cách tách

- Nguồn: {data_info['file']}, {data_info['source_rows']} dòng gốc; {data_info['valid_rows']} dòng hợp lệ cho glucose, BMI và nhãn. Chỉ kiểm tra thiếu dữ liệu ở cột cần dùng.
- Tập huấn luyện: {len(train)} dòng. Tập kiểm tra giữ riêng: {len(test)} dòng.
- Cách chia: {split_method}. Mã nhóm theo bệnh nhân (nếu có) và cặp glucose/BMI; không để cặp đặc trưng trùng giữa hai tập.
- Nguồn Pima không cung cấp mã bệnh nhân. Có thể đối chiếu dòng nguồn và cặp đặc trưng, nhưng không xác minh độc lập danh tính bệnh nhân giữa các dòng.
- Đơn vị glucose trong dữ liệu: {unit or 'CHƯA XÁC NHẬN'}. Định nghĩa nhãn đã xác nhận: {definitions_confirmed}.
- Các tệp Excel cũ không bị thay đổi và không được ghép vào nguồn Pima. train_rows.csv và test_predictions.csv ghi số dòng dữ liệu nguồn, không xuất tên, năm sinh hoặc giới tính. {data_info['row_numbering']}. Glucose giữ nguyên đơn vị nguồn.

## Kết quả trên tập kiểm tra giữ riêng

- Đúng {metrics['correct']}/{metrics['count']} mẫu: accuracy **{metrics['accuracy']:.2%}**.
- Balanced accuracy: {metrics['balanced_accuracy']:.2%}.
- Recall nhãn dương tính: {metrics['classification_report']['1']['recall']:.2%}; bỏ sót {metrics['confusion_matrix'][1][0]} trên {int(metrics['classification_report']['1']['support'])} mẫu dương tính ở bộ kiểm tra này. Cần xem chỉ số này cùng accuracy.
- Mục tiêu 90% trên bộ kiểm tra này: {'Đạt' if metrics['accuracy'] >= .9 else 'Chưa đạt'}.
- Trung bình accuracy kiểm tra chéo {folds} phần chỉ trên dữ liệu huấn luyện: {cv_text}.

### Ma trận nhầm lẫn

{chr(10).join(matrix_lines)}

### Chỉ số từng nhãn

{chr(10).join(per_class)}

## Sử dụng kết quả

Mô hình được lưu đúng trạng thái đã đánh giá; không học lại bằng tập kiểm tra và không chỉnh tham số dựa trên điểm của tập này. Kiểm tra chéo chỉ chạy trong tập học, giữ các bệnh nhân/cặp đặc trưng lặp ở cùng nhóm.

Đã thay mô hình chạy API: **{activated}**. Cần xác nhận đơn vị glucose và định nghĩa nhãn trước khi kích hoạt; --evaluate-only luôn giữ nguyên mô hình đang dùng. Bản sao mô hình cũ được giữ trong evaluation trước lần thay đầu tiên.

Nhãn 0 = âm tính, nhãn 1 = dương tính với đái tháo đường theo quy ước Pima; không có lớp tiền đái tháo đường. Phân loại này không xác định giai đoạn hay phân biệt loại 1/loại 2.

Glucose nguồn là nồng độ huyết tương sau 2 giờ nghiệm pháp dung nạp glucose đường uống. Không thay bằng glucose lúc đói, sau bữa ăn hoặc số đo bất kỳ. Quần thể nguồn: phụ nữ người Pima từ 21 tuổi, không đại diện trực tiếp cho mọi người dùng DOCTIS tại Việt Nam. Accuracy này không phải chứng nhận độ chính xác chẩn đoán ngoài thực tế. Nguồn và quy trình gán nhãn: {metadata['dataset_source']}.
"""
    (output_dir / "evaluation.md").write_text(summary, encoding="utf-8")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=BASE / "data" / "pima-indians-diabetes.csv")
    parser.add_argument("--test-data", type=Path, default=None, help="Optional explicit holdout; never use old three-label TestData.xlsx for Pima.")
    parser.add_argument("--output-dir", type=Path, default=BASE / "evaluation" / "pima")
    parser.add_argument("--config", type=Path, default=BASE / "dataset_config.json")
    parser.add_argument("--model", type=Path, default=BASE / "health_model.pkl")
    parser.add_argument("--evaluate-only", action="store_true")
    args = parser.parse_args()
    try:
        report=run(args.data,args.test_data,args.output_dir,args.config,args.model,args.evaluate_only)
    except (ValueError, OSError, KeyError) as error:
        parser.exit(1, f"Không thể huấn luyện: {error}\n")
    score=report['holdout']
    print(f"Train: {report['split']['train_rows']} | Test: {score['count']} | Đúng: {score['correct']} | Accuracy: {score['accuracy']:.2%}")
    print(f"Báo cáo: {args.output_dir / 'evaluation.md'}")
    print("Đã lưu mô hình nghiên cứu có metadata." if report['active_model_written'] else "Chỉ đánh giá (--evaluate-only), không thay mô hình đang dùng." if args.evaluate_only else "Mô hình hiện tại được giữ nguyên; cần xác nhận metadata trong dataset_config.json.")


if __name__ == "__main__":
    main()
