"""Focused tests use anonymous fixtures; no clinical database or cloud calls."""
from pathlib import Path
import tempfile
import types
import unittest
from unittest.mock import patch
import numpy as np
import pandas as pd
import sklearn
from sklearn.naive_bayes import GaussianNB
import joblib

from train_model import read_dataset, separate_holdout, cv_groups
from model_inference import ModelInference
from ai_model import create_app


def fixture_bundle(unit="mg/dL"):
    values = np.array([[80, 20], [90, 24], [160, 30], [180, 33]], dtype=float)
    if unit == "mmol/L":
        values[:, 0] /= 18
    model = GaussianNB().fit(pd.DataFrame(values, columns=["glucose", "bmi"]), [0, 0, 1, 1])
    metadata = {"features": ["glucose", "bmi"], "sklearn_version": sklearn.__version__, "dataset_glucose_unit": unit, "label_definitions_confirmed": True, "label_names": {"0": "Fixture negative", "1": "Fixture positive"}, "model_version": "gnb-0123456789abcdef", "task": "binary-diabetes-research", "required_glucose_context": "ogtt_2h", "training_ranges": {"glucose": {"min": float(values[:, 0].min()), "max": float(values[:, 0].max())}, "bmi": {"min": 20, "max": 33}}}
    return {"schema_version": 1, "model": model, "metadata": metadata}


class DatasetTests(unittest.TestCase):
    def read_excel(self, frame):
        with patch("train_model.pd.read_excel", return_value=frame), patch("train_model.pd.ExcelFile", return_value=types.SimpleNamespace(sheet_names=["Sheet1"])), patch("train_model.digest", return_value="fixture"):
            return read_dataset("fixture.xlsx")

    def test_missing_optional_columns_do_not_drop_samples(self):
        frame = pd.DataFrame({"glucose máu": [90, 160], "BMI": ["22,5", "30.2"], "Nhãn": [0, 1], "Bệnh mắc kèm": [None, None]})
        values, info = self.read_excel(frame)
        self.assertEqual(len(values), 2)
        self.assertEqual(values.bmi.iloc[0], 22.5)
        self.assertEqual(info["rejected_source_rows"], [])

    def test_only_required_missing_nonpositive_values_are_excluded(self):
        frame = pd.DataFrame({"glucose": [90, 0, 160, 180], "bmi": [22, 24, np.nan, 33], "label": [0, 1, 1, 1]})
        values, info = self.read_excel(frame)
        self.assertEqual(values.source_row.tolist(), [2, 5])
        self.assertEqual(info["rejected_source_rows"], [3, 4])

    def test_three_class_labels_cannot_be_silently_mixed_with_pima(self):
        with self.assertRaisesRegex(ValueError, "0/1"):
            self.read_excel(pd.DataFrame({"glucose": [90, 160], "bmi": [22, 30], "label": [0, 2]}))

    def test_holdout_excludes_both_same_patient_and_equal_features(self):
        data = pd.DataFrame({"glucose": [90, 100, 130, 180], "bmi": [22, 23, 30, 32], "label": [0, 0, 1, 1], "source_row": [2, 3, 4, 5], "patient_key": ["a", "b", "a", "c"], "feature_key": ["90|22", "100|23", "130|30", "180|32"]})
        test = data.iloc[[0]].copy()
        train, audit = separate_holdout(data, test)
        self.assertEqual(train.source_row.tolist(), [3, 5])
        self.assertEqual(audit["remaining_feature_overlap"], 0)
        self.assertEqual(audit["remaining_patient_overlap"], 0)

    def test_cross_validation_keeps_transitive_groups_together(self):
        frame = pd.DataFrame({"patient_key": ["a", "a", "b", "c"], "feature_key": ["x", "y", "y", "z"]})
        groups = cv_groups(frame)
        self.assertEqual(groups[0], groups[1]);self.assertEqual(groups[1], groups[2]);self.assertNotEqual(groups[2], groups[3])


class InferenceTests(unittest.TestCase):
    def test_unit_conversion_matches_the_model_native_features(self):
        engine = ModelInference(fixture_bundle("mmol/L"))
        mg, _ = engine.predict({"glucose": 90, "bmi": 22, "glucoseUnit": "mg/dL", "glucoseContext": "ogtt_2h"})
        mmol, _ = engine.predict({"glucose": 5, "bmi": 22, "glucoseUnit": "mmol/L", "glucoseContext": "ogtt_2h"})
        self.assertEqual(mg["predictionClass"], mmol["predictionClass"])
        self.assertEqual(mg["modelGlucoseUnit"], "mmol/L")

    def test_unknown_unit_labels_or_legacy_artifact_are_not_served(self):
        with self.assertRaises(ValueError):ModelInference(fixture_bundle()["model"])
        for key, value in [("dataset_glucose_unit", None), ("label_definitions_confirmed", False), ("required_glucose_context", None), ("sklearn_version", "0.0")]:
            bundle = fixture_bundle();bundle["metadata"][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):ModelInference(bundle)

    def test_non_ogtt_never_yields_a_model_label(self):
        engine = ModelInference(fixture_bundle())
        for context in [None, "unknown", "fasting", "post_meal_2h", "random"]:
            result, _ = engine.predict({"glucose": 110, "bmi": 22, "glucoseContext": context})
            self.assertEqual(result["predictionStatus"], "unsupported_context")
            self.assertNotIn("predictionClass", result)

    def test_bad_numeric_values_are_rejected(self):
        engine = ModelInference(fixture_bundle())
        for value in [True, False, None, "", " ", "NaN", "Infinity", -1, 0, [], {}]:
            with self.subTest(value=repr(value)), self.assertRaises(ValueError):
                engine.predict({"glucose": value, "bmi": 22, "glucoseContext": "ogtt_2h"})

    def test_flask_success_exposes_model_and_monitoring_as_separate_results(self):
        client = create_app(inference=ModelInference(fixture_bundle())).test_client()
        self.assertEqual(client.get("/health").status_code, 200)
        response = client.post("/predict", json={"glucose": 160, "bmi": 30, "glucoseUnit": "mg/dL", "glucoseContext": "ogtt_2h"})
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertEqual(result["predictionSource"], "gaussian-naive-bayes")
        self.assertEqual(result["riskSource"], "monitoring-rule")
        self.assertEqual(result["predictionClass"], "1")

    def test_flask_rejects_invalid_json_and_reports_missing_model(self):
        client = create_app(inference=ModelInference(fixture_bundle())).test_client()
        self.assertEqual(client.post("/predict", json=[]).status_code, 400)
        self.assertEqual(client.post("/predict", json={"glucose": True, "bmi": 22}).status_code, 400)
        client = create_app(model_path=Path(__file__).with_name("missing-fixture-model.pkl")).test_client()
        self.assertEqual(client.get("/health").status_code, 503)
        self.assertEqual(client.post("/predict", json={"glucose": 110, "bmi": 22}).status_code, 503)

    def test_saved_model_bundle_keeps_version_and_prediction(self):
        root = Path(__file__).resolve().parents[1] / ".local-public-check" / "ml-test-temp"
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=root) as folder:
            self.assertTrue(Path(folder).resolve().is_relative_to(root.resolve()))
            path = Path(folder) / "model.pkl";joblib.dump(fixture_bundle(), path)
            result, _ = ModelInference.load(path).predict({"glucose": 90, "bmi": 22, "glucoseContext": "ogtt_2h"})
            self.assertEqual(result["modelVersion"], "gnb-0123456789abcdef")


if __name__ == "__main__":
    unittest.main()
