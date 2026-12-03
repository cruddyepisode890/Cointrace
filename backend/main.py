from __future__ import annotations

import io
import json
import time
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sklearn.cluster import AgglomerativeClustering, DBSCAN, KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_PATH = ROOT / "datasets" / "sample_transactions.csv"
REQUIRED = {"tx_id", "timestamp", "sender", "receiver", "btc_amount", "fee_btc"}
FEATURES = [
    "total_transactions", "btc_received", "btc_sent", "avg_tx_value",
    "tx_frequency_per_day", "avg_fee", "unique_counterparties",
    "in_out_ratio", "value_variation",
]

app = FastAPI(title="CoinTrace Intelligence API", version="1.0.0", description="Explainable Bitcoin transaction pattern analysis.")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
transactions: pd.DataFrame | None = None
last_upload_name = "Synthetic demonstration dataset"
preprocessing_stats: dict[str, int] = {}


def load_transactions(content: bytes | None = None) -> pd.DataFrame:
    global preprocessing_stats
    try:
        frame = pd.read_csv(io.BytesIO(content)) if content is not None else pd.read_csv(SAMPLE_PATH)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read transaction CSV: {exc}") from exc
    missing = REQUIRED - set(frame.columns)
    if missing:
        raise HTTPException(status_code=422, detail=f"Missing required columns: {', '.join(sorted(missing))}")
    input_rows = len(frame)
    frame = frame.copy()
    frame["timestamp"] = pd.to_datetime(frame["timestamp"], errors="coerce", utc=True)
    for column in ("btc_amount", "fee_btc"):
        frame[column] = pd.to_numeric(frame[column], errors="coerce")
    frame = frame.dropna(subset=["tx_id", "timestamp", "sender", "receiver", "btc_amount"])
    frame = frame[(frame["btc_amount"] >= 0) & (frame["fee_btc"].fillna(0) >= 0)]
    frame["fee_btc"] = frame["fee_btc"].fillna(0)
    frame["sender"] = frame["sender"].astype(str)
    frame["receiver"] = frame["receiver"].astype(str)
    invalid_rows = input_rows - len(frame)
    duplicate_rows = int(frame["tx_id"].duplicated().sum())
    frame = frame.drop_duplicates(subset=["tx_id"], keep="first")
    preprocessing_stats = {
        "input_rows": input_rows,
        "invalid_rows_removed": invalid_rows,
        "duplicate_rows_removed": duplicate_rows,
    }
    if frame.empty:
        raise HTTPException(status_code=422, detail="No valid transactions remain after preprocessing.")
    return frame.sort_values("timestamp").reset_index(drop=True)


def get_data() -> pd.DataFrame:
    global transactions
    if transactions is None:
        transactions = load_transactions()
    return transactions


def wallet_features(frame: pd.DataFrame) -> pd.DataFrame:
    sent = frame.groupby("sender").agg(
        btc_sent=("btc_amount", "sum"), sent_count=("tx_id", "count"),
        sent_fee=("fee_btc", "sum"),
        first_seen=("timestamp", "min"), last_seen=("timestamp", "max"),
    )
    received = frame.groupby("receiver").agg(
        btc_received=("btc_amount", "sum"), received_count=("tx_id", "count"),
        received_first=("timestamp", "min"), received_last=("timestamp", "max"),
    )
    all_wallets = sorted(set(frame.sender) | set(frame.receiver))
    result = pd.DataFrame(index=all_wallets).join(sent).join(received).fillna(0)
    result["total_transactions"] = result.sent_count + result.received_count
    result["total_volume"] = result.btc_sent + result.btc_received
    result["avg_tx_value"] = result.total_volume / result.total_transactions.clip(lower=1)
    start = frame.timestamp.min()
    days = max((frame.timestamp.max() - start).total_seconds() / 86400, 1)
    result["tx_frequency_per_day"] = result.total_transactions / days
    result["avg_fee"] = result.sent_fee / result.sent_count.replace(0, np.nan)
    result["avg_fee"] = result.avg_fee.fillna(frame.fee_btc.mean())
    counterparts: dict[str, set[str]] = {wallet: set() for wallet in all_wallets}
    for row in frame[["sender", "receiver"]].itertuples(index=False):
        counterparts[row.sender].add(row.receiver)
        counterparts[row.receiver].add(row.sender)
    result["unique_counterparties"] = [len(counterparts[w]) for w in result.index]
    result["in_out_ratio"] = result.btc_received / result.btc_sent.replace(0, np.nan)
    result["in_out_ratio"] = result.in_out_ratio.replace([np.inf], np.nan).fillna(result.btc_received + 1)
    values_by_wallet: dict[str, list[float]] = {wallet: [] for wallet in all_wallets}
    for row in frame[["sender", "receiver", "btc_amount"]].itertuples(index=False):
        values_by_wallet[row.sender].append(float(row.btc_amount))
        values_by_wallet[row.receiver].append(float(row.btc_amount))
    result["value_variation"] = [float(np.std(values_by_wallet[w])) for w in result.index]
    result["first_seen"] = pd.concat([sent.first_seen, received.received_first]).groupby(level=0).min().reindex(result.index)
    result["last_seen"] = pd.concat([sent.last_seen, received.received_last]).groupby(level=0).max().reindex(result.index)
    result["cluster"] = -1
    result["anomaly_score"] = 0.0
    result["is_anomaly"] = False
    result["pca_x"] = 0.0
    result["pca_y"] = 0.0
    return result


def scaled_features(wallets: pd.DataFrame) -> np.ndarray:
    return StandardScaler().fit_transform(np.log1p(wallets[FEATURES].clip(lower=0)))


def model_result(algorithm: str = "kmeans", clusters: int = 4, eps: float = 1.15, min_samples: int = 3) -> tuple[pd.DataFrame, dict[str, Any]]:
    wallets = wallet_features(get_data())
    matrix = scaled_features(wallets)
    count = len(wallets)
    started = time.perf_counter()
    try:
        if algorithm == "kmeans":
            labels = KMeans(n_clusters=min(max(2, clusters), count), random_state=42, n_init=10).fit_predict(matrix)
        elif algorithm == "dbscan":
            labels = DBSCAN(eps=max(0.05, eps), min_samples=max(2, min_samples)).fit_predict(matrix)
        elif algorithm == "agglomerative":
            labels = AgglomerativeClustering(n_clusters=min(max(2, clusters), count)).fit_predict(matrix)
        else:
            raise HTTPException(status_code=400, detail="Algorithm must be kmeans, dbscan, or agglomerative.")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Clustering failed: {exc}") from exc
    elapsed = (time.perf_counter() - started) * 1000
    wallets["cluster"] = labels.astype(int)
    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(matrix)
    wallets["pca_x"], wallets["pca_y"] = coords[:, 0], coords[:, 1]
    unique = set(labels)
    valid = len(unique) > 1 and len(unique) < count
    score = float(silhouette_score(matrix, labels)) if valid and algorithm != "dbscan" or valid and len(unique - {-1}) > 1 else None
    metadata = {
        "algorithm": algorithm, "clusters": len(unique - {-1}), "noise_points": int(np.sum(labels == -1)),
        "silhouette_score": round(score, 4) if score is not None else None,
        "execution_ms": round(elapsed, 2), "explained_variance": [round(float(x), 4) for x in pca.explained_variance_ratio_],
    }
    return wallets, metadata


def add_anomalies(wallets: pd.DataFrame) -> pd.DataFrame:
    matrix = scaled_features(wallets)
    detector = IsolationForest(contamination="auto", random_state=42, n_estimators=150)
    detector.fit(matrix)
    decision = detector.decision_function(matrix)
    wallets["anomaly_score"] = -decision
    threshold = float(np.quantile(wallets.anomaly_score, 0.9)) if len(wallets) > 2 else float(wallets.anomaly_score.max())
    wallets["is_anomaly"] = wallets.anomaly_score >= threshold
    return wallets


def records(frame: pd.DataFrame, limit: int | None = None) -> list[dict[str, Any]]:
    data = frame.head(limit) if limit else frame
    if "wallet" not in data.columns:
        data = data.reset_index(names="wallet")
    return json.loads(data.replace({np.nan: None}).to_json(orient="records", date_format="iso"))


def explain(wallet: pd.Series) -> dict[str, Any]:
    traits = []
    if wallet.total_transactions >= wallet_features(get_data()).total_transactions.quantile(0.75):
        traits.append("high transaction activity")
    if wallet.in_out_ratio > 1.5:
        traits.append("net receiver")
    elif wallet.in_out_ratio < 0.67:
        traits.append("net sender")
    if wallet.unique_counterparties >= 5:
        traits.append("broad counterparty network")
    if wallet.value_variation > wallet_features(get_data()).value_variation.median():
        traits.append("variable transfer sizes")
    if not traits:
        traits.append("low-volume, consistent activity")
    contributions = sorted(
        [{"feature": feature.replace("_", " "), "value": round(float(wallet[feature]), 6),
          "relative_level": "above typical" if wallet[feature] > wallet_features(get_data())[feature].median() else "at or below typical"}
         for feature in FEATURES],
        key=lambda item: abs(item["value"]), reverse=True,
    )[:3]
    return {
        "cluster": int(wallet.cluster), "behavior": ", ".join(traits),
        "transaction_frequency_per_day": round(float(wallet.tx_frequency_per_day), 3),
        "average_transaction_volume_btc": round(float(wallet.avg_tx_value), 6),
        "unique_counterparties": int(wallet.unique_counterparties),
        "unusual": bool(wallet.is_anomaly), "anomaly_score": round(float(wallet.anomaly_score), 5),
        "anomaly_contributors": contributions,
        "caveat": "Behavioral similarity is not evidence of common ownership or wrongdoing.",
    }


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "CoinTrace Intelligence API"}


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    frame = get_data()
    wallets, meta = model_result()
    wallets = add_anomalies(wallets)
    by_day = frame.assign(day=frame.timestamp.dt.strftime("%Y-%m-%d")).groupby("day").agg(
        transactions=("tx_id", "count"), volume_btc=("btc_amount", "sum")
    ).reset_index().tail(14)
    distribution = wallets.groupby("cluster").size().reset_index(name="wallets")
    distribution["name"] = distribution.cluster.map(lambda n: "Noise" if n == -1 else f"Cluster {n + 1}")
    recent = frame.sort_values("timestamp", ascending=False).head(6)
    return {
        "wallets_analyzed": len(wallets), "transactions_processed": len(frame),
        "clusters_discovered": meta["clusters"], "unusual_wallets": int(wallets.is_anomaly.sum()),
        "total_volume_btc": round(float(frame.btc_amount.sum()), 6),
        "daily_activity": json.loads(by_day.to_json(orient="records")),
        "cluster_distribution": json.loads(distribution.to_json(orient="records")),
        "recent_activity": json.loads(recent.to_json(orient="records", date_format="iso")),
        "dataset_name": last_upload_name, "synthetic": last_upload_name == "Synthetic demonstration dataset",
    }


@app.get("/api/wallets")
def list_wallets(search: str = "", unusual_only: bool = False, limit: int = Query(100, ge=1, le=500)) -> dict[str, Any]:
    wallets, _ = model_result()
    wallets = add_anomalies(wallets)
    result = wallets.reset_index(names="wallet")
    if search:
        result = result[result.wallet.str.contains(search, case=False, na=False)]
    if unusual_only:
        result = result[result.is_anomaly]
    result = result.sort_values(["is_anomaly", "total_transactions"], ascending=[False, False])
    return {"wallets": records(result, limit), "total": len(result)}


@app.get("/api/wallets/{address}")
def wallet_detail(address: str) -> dict[str, Any]:
    wallets, _ = model_result()
    wallets = add_anomalies(wallets)
    if address not in wallets.index:
        raise HTTPException(status_code=404, detail="Wallet address is not present in the loaded dataset.")
    frame = get_data()
    activity = frame[(frame.sender == address) | (frame.receiver == address)].copy()
    activity["direction"] = np.where(activity.sender == address, "outgoing", "incoming")
    others = np.where(activity.sender == address, activity.receiver, activity.sender)
    activity["counterparty"] = others
    row = wallets.loc[address]
    wallet_data = json.loads(wallets.loc[[address]].reset_index(names="wallet").to_json(orient="records", date_format="iso"))[0]
    return {"wallet": {"address": address, **wallet_data},
            "transactions": json.loads(activity.sort_values("timestamp", ascending=False).to_json(orient="records", date_format="iso")),
            "intelligence": explain(row)}


@app.get("/api/network")
def network(search: str = "", limit: int = Query(60, ge=5, le=250)) -> dict[str, Any]:
    wallets, _ = model_result()
    frame = get_data()
    degree = pd.concat([frame.sender, frame.receiver]).value_counts()
    if search:
        ranked = [wallet for wallet in degree.index if search.lower() in wallet.lower()]
    else:
        ranked = list(degree.index)
    picked = ranked[:limit]
    wallet_set = set(picked)
    nodes = [{"id": w, "label": w, "cluster": int(wallets.loc[w].cluster),
              "size": int(min(28, 12 + np.log1p(wallets.loc[w].total_transactions) * 4))}
             for w in picked]
    edges = frame[frame.sender.isin(wallet_set) & frame.receiver.isin(wallet_set)].groupby(
        ["sender", "receiver"], as_index=False).agg(weight=("btc_amount", "sum"), count=("tx_id", "count"))
    return {"nodes": nodes, "edges": json.loads(edges.to_json(orient="records"))}


@app.get("/api/clusters")
def clusters(algorithm: str = "kmeans", n_clusters: int = Query(4, ge=2, le=12),
             eps: float = Query(1.15, gt=0, le=10), min_samples: int = Query(3, ge=2, le=20)) -> dict[str, Any]:
    wallets, meta = model_result(algorithm, n_clusters, eps, min_samples)
    summary = wallets.groupby("cluster").agg(
        wallets=("total_transactions", "size"), avg_transactions=("total_transactions", "mean"),
        avg_volume_btc=("total_volume", "mean"), avg_counterparties=("unique_counterparties", "mean"),
    ).reset_index()
    summary["name"] = summary.cluster.map(lambda n: "Noise" if n == -1 else f"Cluster {n + 1}")
    summary = summary.round(4)
    return {"metadata": meta, "distribution": json.loads(summary.to_json(orient="records")),
            "points": records(wallets.reset_index(names="wallet")), "features": FEATURES}


@app.get("/api/anomalies")
def anomalies(limit: int = Query(100, ge=1, le=500)) -> dict[str, Any]:
    wallets, _ = model_result()
    wallets = add_anomalies(wallets)
    result = wallets[wallets.is_anomaly].sort_values("anomaly_score", ascending=False).reset_index(names="wallet")
    result["intelligence"] = result.apply(lambda row: json.dumps(explain(row)), axis=1)
    return {"wallets": records(result, limit), "threshold_method": "Top 10% of Isolation Forest decision scores",
            "model": "Isolation Forest"}


@app.get("/api/models/compare")
def compare(n_clusters: int = Query(4, ge=2, le=12), eps: float = Query(1.15, gt=0, le=10),
            min_samples: int = Query(3, ge=2, le=20)) -> dict[str, Any]:
    results = []
    for algorithm in ("kmeans", "dbscan", "agglomerative"):
        _, meta = model_result(algorithm, n_clusters, eps, min_samples)
        results.append(meta)
    return {"models": results, "anomaly_model": "Isolation Forest"}


@app.post("/api/dataset/upload")
async def upload_dataset(file: UploadFile = File(...)) -> dict[str, Any]:
    global transactions, last_upload_name
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Upload a .csv transaction file.")
    content = await file.read()
    if len(content) > 20_000_000:
        raise HTTPException(status_code=413, detail="CSV exceeds the 20 MB upload limit.")
    transactions = load_transactions(content)
    last_upload_name = file.filename
    return {"filename": file.filename, "rows": len(transactions), "wallets": len(set(transactions.sender) | set(transactions.receiver)),
            **preprocessing_stats}


@app.post("/api/dataset/reset")
def reset_dataset() -> dict[str, str]:
    global transactions, last_upload_name
    transactions = load_transactions()
    last_upload_name = "Synthetic demonstration dataset"
    return {"dataset_name": last_upload_name, "status": "reset"}


@app.get("/api/dataset/preview")
def preview() -> dict[str, Any]:
    frame = get_data()
    return {"columns": list(frame.columns), "rows": json.loads(frame.head(20).to_json(orient="records", date_format="iso")),
            "total_rows": len(frame), "wallets": len(set(frame.sender) | set(frame.receiver)),
            "missing_values": int(frame.isna().sum().sum()), **preprocessing_stats, "dataset_name": last_upload_name,
            "synthetic": last_upload_name == "Synthetic demonstration dataset"}


@app.get("/api/reports/export")
def export_report(format: str = Query("json", pattern="^(json|csv|pdf)$")) -> StreamingResponse:
    frame = get_data()
    wallets, meta = model_result()
    wallets = add_anomalies(wallets)
    if format == "csv":
        payload = wallets.reset_index(names="wallet").to_csv(index=False).encode()
        return StreamingResponse(io.BytesIO(payload), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="cointrace-wallets.csv"'})
    report = {"generated_at": pd.Timestamp.now(tz="UTC").isoformat(), "dataset": last_upload_name, "synthetic": last_upload_name == "Synthetic demonstration dataset",
              "summary": {"transactions": len(frame), "wallets": len(wallets), "volume_btc": float(frame.btc_amount.sum())},
              "clustering": meta, "wallets": records(wallets.reset_index(names="wallet"))}
    if format == "json":
        return StreamingResponse(io.BytesIO(json.dumps(report, indent=2).encode()), media_type="application/json",
                                 headers={"Content-Disposition": 'attachment; filename="cointrace-report.json"'})
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=letter)
        pdf.setTitle("CoinTrace Intelligence Report")
        pdf.setFont("Helvetica-Bold", 20); pdf.drawString(55, 745, "CoinTrace Intelligence Report")
        pdf.setFont("Helvetica", 10); pdf.drawString(55, 720, f"Dataset: {last_upload_name}")
        pdf.drawString(55, 704, f"Wallets: {len(wallets)}  |  Transactions: {len(frame)}  |  Volume: {frame.btc_amount.sum():.4f} BTC")
        pdf.drawString(55, 688, f"K-Means clusters: {meta['clusters']}  |  Silhouette: {meta['silhouette_score']}")
        pdf.drawString(55, 660, "Wallet behaviour analysis is exploratory and is not evidence of ownership or wrongdoing.")
        pdf.save(); buffer.seek(0)
        return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": 'attachment; filename="cointrace-report.pdf"'})
    except ImportError as exc:
        raise HTTPException(status_code=503, detail="PDF export requires reportlab. Install backend requirements.") from exc


app.frontend("/", directory="dist", fallback="index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
