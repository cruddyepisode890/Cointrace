# CoinTrace — Bitcoin Transaction Pattern Clustering

> Live demo: [cointrace-tau.vercel.app](https://cointrace-tau.vercel.app)

CoinTrace is a full-stack, explainable behavioral analysis demo for Bitcoin transaction CSV data. It derives wallet-level features, groups addresses with unsupervised models, visualizes transaction relationships, detects statistical outliers, and exports reports. It does **not** resolve wallet identities or infer wrongdoing.

> **Dataset note:** the included `datasets/sample_transactions.csv` is synthetic demonstration data, not real Bitcoin blockchain activity. Uploaded data is processed in memory for the current backend process and is not persisted.

## Features

- Overview with live API-derived totals, transaction activity, cluster distribution, and recent dataset records.
- Wallet search, transaction history, cluster assignment, feature values, and explainable behavioral summary.
- Interactive transaction graph with draggable nodes, zoom, pan, filters, and selection.
- K-Means, DBSCAN, and Agglomerative clustering; tunable parameters, PCA projection, and silhouette score when defined.
- Isolation Forest scoring and feature-value context for the most unusual wallets.
- Model comparison with measured execution times, cluster/noise counts, and silhouette scores.
- CSV upload, schema validation, invalid-row removal, duplicate transaction-ID removal, dataset preview, and sample reset.
- JSON, CSV, and PDF downloadable reports.
- Responsive dark intelligence dashboard.
- Profile menu with sign-in and sign-out controls for a browser-only demo session.

The profile menu does not verify credentials or authenticate API requests. It keeps only a display name and optional email in the page state; signing out clears that local UI state but does not restrict access to the shared workspace.

## Requirements

- Python 3.10+ (Python 3.12 is a well-supported choice for scientific package compatibility)
- Node.js 20+
- npm

## Start locally

### Backend

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

The REST API runs at `http://127.0.0.1:8000`; interactive OpenAPI documentation is at `http://127.0.0.1:8000/docs`.

### Frontend

In another terminal:

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to the local FastAPI service.

### Share a temporary public link with Cloudflare Tunnel

With the backend and Vite frontend running, open a third terminal and run:

```powershell
cloudflared tunnel --url http://127.0.0.1:5173
```

Open the `https://…trycloudflare.com` address printed by `cloudflared`. The Vite configuration accepts Quick Tunnel hostnames and proxies `/api` requests to FastAPI on port 8000. The URL is temporary and changes when the tunnel restarts.

**Public demo warning:** the profile sign-in is a browser-only demo session, not authentication. It does not protect the API or uploaded dataset; anyone with the tunnel URL can access the shared workspace. Do not upload sensitive data or treat this setup as production security.

Production frontend build:

```powershell
npm run build
```

## Deploy to Vercel

The Vercel deployment serves the built frontend and FastAPI routes from one project:

```powershell
npx vercel
```

The API has no authentication, and dataset uploads are held in memory by the running backend instance. Treat a public deployment as a demo: do not upload sensitive data.

Run backend tests:

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## CSV schema

Required headers: `tx_id`, `timestamp`, `sender`, `receiver`, `btc_amount`, `fee_btc`.

- `timestamp` must parse as a date/time.
- `btc_amount` must be numeric and nonnegative.
- Missing/invalid timestamps, addresses, or amounts are removed. A missing/invalid fee is normalized to zero.
- Duplicate `tx_id` values are deduplicated, keeping the first row.
- CSVs larger than 20 MB are rejected.
- Upload replaces the active in-memory dataset; use **Restore sample dataset** to reset it.

## API reference

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health |
| GET | `/api/overview` | Summary, daily series, cluster counts, recent records |
| GET | `/api/wallets?search=&unusual_only=&limit=` | Wallet feature search |
| GET | `/api/wallets/{address}` | Wallet intelligence and observed transactions |
| GET | `/api/network?search=&limit=` | Graph nodes and aggregated transfer edges |
| GET | `/api/clusters?algorithm=&n_clusters=&eps=&min_samples=` | Cluster labels, PCA points, characteristics, metrics |
| GET | `/api/anomalies?limit=` | Isolation Forest outliers |
| GET | `/api/models/compare?n_clusters=&eps=&min_samples=` | Run clustering model comparison |
| GET | `/api/dataset/preview` | Active dataset schema, counts, and first 20 rows |
| POST | `/api/dataset/upload` | Validate and load a multipart CSV |
| POST | `/api/dataset/reset` | Restore bundled demonstration CSV |
| GET | `/api/reports/export?format=pdf\|csv\|json` | Download a report |

## Methodology

Wallet features are derived from send/receive records: total transaction count, BTC received and sent, average observed transfer value, transaction frequency over the dataset's observed time span, average sender fee, distinct counterparties, incoming/outgoing ratio, and transfer-value standard deviation. Features are log-transformed with `log1p`, then standardized before clustering and PCA.

- **K-Means:** deterministic `random_state=42`; `n_clusters` is capped at wallet count.
- **DBSCAN:** epsilon and minimum-sample parameters are exposed; noise is labeled `-1`.
- **Agglomerative:** deterministic hierarchical grouping with the requested cluster count.
- **Silhouette:** returned only when the produced labels contain a valid non-degenerate partition.
- **PCA:** two-dimensional visualization computed from the scaled feature matrix.
- **Isolation Forest:** deterministic 150-estimator model. The UI flags the upper 10% of decision scores in the loaded dataset. Contributor descriptions show high/low feature context, not causal attribution from the model internals.

## Limitations and responsible interpretation

- Wallet data is only as complete and reliable as the uploaded transaction extract. Missing history can materially change behavioral features and graph topology.
- The included data is synthetic and designed for a reproducible demonstration. It is not suitable for operational investigative conclusions.
- A cluster represents similarity under selected features and parameters; it does not demonstrate common ownership or identity.
- Anomaly detection identifies statistical rarity within this dataset. It does not determine intent, legal status, or criminal activity.
- Silhouette scores and runtime are dataset/model dependent and should not be treated as universal quality or performance guarantees.
- Upload processing is in-memory and not multi-user isolated. This project is a local educational/portfolio demo, not a production deployment.
- Profile sign-in/sign-out is a presentation-only demo flow. It does not provide account security or protect the API, so a public tunnel must not be treated as an authenticated service.

## Project layout

```text
backend/                 FastAPI endpoints and feature/model pipeline
datasets/                Bundled synthetic demonstration transactions
docs/                    Architecture, API, and ML workflow documentation
public/                  Downloadable frontend sample dataset
src/                     React + TypeScript frontend
tests/                   Backend API and ML tests
```
