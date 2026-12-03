# API notes

FastAPI publishes an OpenAPI schema and interactive request console at `/docs`.

All routes are prefixed with `/api`. JSON errors include a `detail` field. CSV upload is `multipart/form-data` with a `file` field. `GET /api/reports/export` streams the requested `pdf`, `csv`, or `json` file.

Clustering query parameters: `algorithm` (`kmeans`, `dbscan`, `agglomerative`), `n_clusters` (2–12), `eps` (>0–10), and `min_samples` (2–20). DBSCAN may return a noise class (`-1`) and a null silhouette score when it cannot produce a meaningful non-noise partition.

The service is a single-process demo: dataset state is not persisted and is not shared across worker processes.

The frontend profile sign-in/sign-out controls are browser-only demo state and do not call an authentication API. No endpoint is protected by user identity; signing out does not prevent access to the shared dataset or API.
