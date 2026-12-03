# CoinTrace architecture

```mermaid
flowchart LR
  Analyst[Analyst] --> UI[React + TypeScript<br/>Vite dashboard]
  UI -->|REST / JSON + CSV upload| API[FastAPI]
  UI -->|Download PDF / CSV / JSON| Reports[Report endpoints]
  API --> Validate[CSV validation<br/>normalization + deduplication]
  Demo[(Synthetic sample CSV)] --> Validate
  Upload[(Uploaded CSV<br/>in-memory only)] --> Validate
  Validate --> Features[Pandas wallet features]
  Features --> Scale[log1p + StandardScaler]
  Scale --> Cluster[K-Means / DBSCAN / Agglomerative]
  Scale --> PCA[PCA 2D projection]
  Scale --> IF[Isolation Forest]
  Cluster --> API
  PCA --> API
  IF --> API
  Features --> Network[Transaction graph aggregation]
  Network --> API
```

The Vite development server proxies API requests to FastAPI on port 8000. The backend loads the bundled CSV on first request and swaps it for validated uploaded content in process memory until reset/restart.

The profile menu is a frontend-only demo session for display name and optional email. It does not authenticate REST calls or isolate users. A public Cloudflare tunnel exposes the same shared workspace to anyone holding its URL.
