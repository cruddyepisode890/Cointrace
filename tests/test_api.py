from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health_and_overview_use_sample_dataset():
    assert client.get("/api/health").json()["status"] == "ok"
    response = client.get("/api/overview")
    assert response.status_code == 200
    result = response.json()
    assert result["synthetic"] is True
    assert result["transactions_processed"] > 0
    assert result["wallets_analyzed"] > 0
    assert result["clusters_discovered"] >= 2
    assert len(result["daily_activity"]) > 0


def test_models_wallet_intelligence_and_exports():
    for algorithm in ("kmeans", "dbscan", "agglomerative"):
        response = client.get("/api/clusters", params={"algorithm": algorithm})
        assert response.status_code == 200
        assert response.json()["points"]

    wallet = client.get("/api/wallets", params={"limit": 1}).json()["wallets"][0]["wallet"]
    detail = client.get(f"/api/wallets/{wallet}")
    assert detail.status_code == 200
    assert detail.json()["intelligence"]["anomaly_contributors"]
    assert "not evidence" in detail.json()["intelligence"]["caveat"]
    assert client.get("/api/anomalies").status_code == 200
    network = client.get("/api/network", params={"search": "bc1qisolated003", "limit": 5})
    assert network.status_code == 200
    assert [node["id"] for node in network.json()["nodes"]] == ["bc1qisolated003"]

    for output_format in ("csv", "json", "pdf"):
        response = client.get("/api/reports/export", params={"format": output_format})
        assert response.status_code == 200
        assert len(response.content) > 20
        if output_format == "pdf":
            assert response.content.startswith(b"%PDF")


def test_upload_validates_schema_and_deduplicates_ids():
    csv = b"tx_id,timestamp,sender,receiver,btc_amount,fee_btc\nx,2026-01-01,a,b,1,0.1\nx,2026-01-01,a,b,1,0.1\n"
    response = client.post("/api/dataset/upload", files={"file": ("sample.csv", csv, "text/csv")})
    assert response.status_code == 200
    assert response.json()["rows"] == 1
    assert response.json()["duplicate_rows_removed"] == 1
    assert client.get("/api/overview").json()["transactions_processed"] == 1

    invalid = client.post("/api/dataset/upload", files={"file": ("wrong.csv", b"a,b\n1,2\n", "text/csv")})
    assert invalid.status_code == 422
    client.post("/api/dataset/reset")
