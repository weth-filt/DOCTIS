"""Verify the saved real model through Flask against the frozen holdout export."""
import json
from pathlib import Path
import pandas as pd
from ai_model import create_app

BASE=Path(__file__).resolve().parent


def verify():
    folder=BASE / "evaluation" / "pima"
    report=json.loads((folder / "evaluation.json").read_text(encoding="utf-8"))
    rows=pd.read_csv(folder / "test_predictions.csv")
    client=create_app().test_client()
    ready=client.get("/health")
    assert ready.status_code == 200, "Mô hình chưa sẵn sàng."
    assert ready.get_json()["modelVersion"] == report["metadata"]["model_version"]
    correct=0
    for row in rows.itertuples(index=False):
        result=client.post("/predict",json={"glucose":row.glucose,"bmi":row.bmi,"glucoseUnit":"mg/dL","glucoseContext":"ogtt_2h"})
        assert result.status_code == 200
        value=result.get_json()
        assert value["predictionStatus"] == "available"
        assert value["predictionSource"] == "gaussian-naive-bayes"
        assert value["modelVersion"] == report["metadata"]["model_version"]
        assert int(value["predictionClass"]) == row.predicted_label
        correct += int(value["predictionClass"]) == row.actual_label
    assert correct == report["holdout"]["correct"]
    for context in ["unknown","fasting","post_meal_2h","random"]:
        result=client.post("/predict",json={"glucose":110,"bmi":22,"glucoseContext":context}).get_json()
        assert result["predictionStatus"] == "unsupported_context"
        assert "predictionClass" not in result
    mg=client.post("/predict",json={"glucose":90,"bmi":22,"glucoseUnit":"mg/dL","glucoseContext":"ogtt_2h"}).get_json()
    mmol=client.post("/predict",json={"glucose":5,"bmi":22,"glucoseUnit":"mmol/L","glucoseContext":"ogtt_2h"}).get_json()
    assert mg["predictionClass"] == mmol["predictionClass"]
    result={"saved_model_version":report["metadata"]["model_version"],"http_holdout_rows":len(rows),"correct":int(correct),"matches_evaluation":True,"other_contexts_not_classified":True,"unit_equivalence_checked":True,"database_used":False}
    (folder / "verification.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(result,ensure_ascii=False,indent=2))


if __name__ == "__main__":
    verify()
