# ML workflow and feature definitions

1. Validate expected transaction columns, parse UTC timestamps and numeric amounts.
2. Drop records with invalid required fields, reject negative amounts/fees, normalize missing fees to zero, and retain the first record per transaction ID.
3. Build a wallet universe from sender and receiver addresses.
4. Derive directed inbound/outbound totals and counts. Count each transaction as an observed activity for both involved addresses.
5. Compute counterparties from distinct connected addresses; compute transfer value variation as the standard deviation of observed amounts involving the wallet.
6. Apply `log1p` to nonnegative wallet features and standardize them before clustering/PCA/Isolation Forest.
7. Run selected clustering model, measure runtime, count clusters/noise, calculate silhouette only for a valid partition, and project feature vectors into two PCA dimensions.
8. Score wallets with Isolation Forest; mark the upper score decile for UI investigation. This percentile is a display rule and not an empirically validated risk threshold.

| Feature | Definition |
|---|---|
| Total transactions | Number of observed input rows involving the address |
| BTC received / sent | Sum of observed incoming / outgoing `btc_amount` |
| Average transaction value | (received + sent volume) / observed address transaction count |
| Frequency | Address transaction count / observed dataset span in days (minimum one day) |
| Average fee | Mean fee of outgoing rows; falls back to dataset-wide mean when no outgoing rows |
| Unique counterparties | Count of distinct connected sender/receiver addresses |
| In/out ratio | BTC received / BTC sent; a bounded fallback is used if sent volume is zero |
| Value variation | Standard deviation of transfer values associated with the address |

Explanations are generated from these values, calculated group medians, cluster assignment, and the Isolation Forest score. Feature contributor context is descriptive (above/below the dataset median), not a causal decomposition of Isolation Forest.
