# Task 2 — Real‑time Incoming Transaction Notifications
**Chains:** EVM, TON, Solana, Tron  
**Goal:** Mobile wallet receives low‑latency, reliable notifications for **incoming** native/token/NFT transfers and relevant contract interactions to watched addresses.

---

## 1) Scope & Goals
- **What:** Detect and notify when a **watched address** receives value or is the target of a relevant contract action.
- **States:** `pending → confirmed → finalized` (+ `replaced` on reorg).
- **Targets:** p50 < **1s** from block produce to *confirmed* push on testnets; configurable **finality** per chain.
- **Constraints:** Battery‑light client; correctness under reorgs; scalable to ≥100k watched addresses.

Non‑goals: historical analytics, full portfolio indexing, on‑device blockchain parsing.

---

## 2) System Architecture (high level)
```mermaid
flowchart LR
  A[Chain Indexers (per chain)] -->|Normalized events| B[NATS/Kafka Bus]
  B --> C[Deduper & Ordering]
  C --> D[Notifier (APNs/FCM)]
  E[Watchlist Service] --> A
  E --> C
  D --> F[Mobile App]
```
**Components**
- **Watchlist Service:** CRUD for `{userId, chain, address}`. Exposes compact address sets/Bloom filters per chain shard.
- **Indexers (per chain):** Ingest mempool/blocks/logs; emit chain‑agnostic events.
- **Bus:** NATS/Kafka; topic `tx.events.v1` (partitioned).
- **Deduper/Ordering:** Idempotency (`{chain}:{txId}:{logIdx|-1}`), reordering within block height.
- **Notifier:** Maps `{chain,address} → device tokens`, sends APNs/FCM payloads, rate limits & batches.
- **Mobile App:** Displays state transitions; deep‑links to tx details (in‑app view).

---

## 3) Normalized Event Schema
```json
{
  "version": 1,
  "chain": "evm|ton|solana|tron",
  "network": "ethereum-sepolia|ton-mainnet|...",
  "state": "pending|confirmed|finalized|replaced",
  "txId": "0xHASH|BASE64SIG|TRONTXID",
  "from": "string",
  "to": "string",
  "token": { "standard": "native|erc20|erc721|erc1155|spl|jetton|trc20|trc721", "contract": "string|null", "id": "string|null", "decimals": 0 },
  "amount": "string",     // decimal string (UI safe)
  "block": { "height": 0, "hash": "string|null", "slot": 0 },
  "ts": 0,
  "meta": { "method": "string|null" }
}
```

**Idempotency key:** `{chain}:{txId}:{logIdx|-1}` (use `-1` for value transfers without logs).

---

## 4) Chain‑specific Implementation

### 4.1 EVM (Ethereum & EVM‑like)
**Infra:** Self‑host Geth/Nethermind with WS; archive not required for tip monitoring.
- **Pending:** `eth_subscribe:newPendingTransactions` → fetch tx; mark `pending` if:
  - native: `tx.to == watchedAddr`  
  - ERC‑20/721/1155 intent: `tx.to == tokenContract && selector in {transfer, safeTransferFrom,...} && toArg == watchedAddr`
- **Confirmed:** `eth_subscribe:newHeads` → for each block:
  - receipts/logs: detect native transfers (`tx.to == watchedAddr` or internal transfers if tracing enabled) and ERC token `Transfer` events to watchedAddr.
  - emit `confirmed`.
- **Finalized:** Use `finalized` tag if available; else **N confirmations** (mainnet 12; testnets 5).

### 4.2 TON
**Infra:** Lite‑server or reliable provider.
- **Pending:** No public mempool → mark `pending` on local submit or “ingress accepted” of external message.
- **Confirmed:** When a tx for the **watched account** includes an **inbound message**:
  - TON: value > 0 to watchedAddr.
  - Jettons: derive **jetton wallet** for owner; parse transfer op codes in message cells.
  - NFTs: track item contracts; parse ownership transfer ops.
- **Finalized:** After anchoring in a **masterchain** block beyond finality window.

### 4.3 Solana
**Infra:** RPC with WebSocket.
- **Pending:** Not reliably observable; mark `pending` on submit or when `getSignatureStatuses` reports `processed`.
- **Confirmed:** WS `signatureSubscribe` for tx; additionally `logsSubscribe` & `accountSubscribe` to detect incoming lamports and SPL transfers to watched accounts (derive ATA mapping).
- **Finalized:** When `confirmationStatus == "finalized"`.

### 4.4 Tron
**Infra:** FullNode + SolidityNode or TronGrid.
- **Pending:** Limited mempool; mark `pending` on submit or once tx appears via polling.
- **Confirmed:** Event server for TRC‑20/721 logs; TRX via `gettransactioninfobyid` + balance delta.
- **Finalized:** When visible on **SolidityNode** (solidified block).

---

## 5) Reorg & Finality Policy
| Chain  | Pending source                          | Confirmed source                              | Finalized rule                     |
|--------|-----------------------------------------|-----------------------------------------------|------------------------------------|
| EVM    | `newPendingTransactions` + intent parse | `newHeads` + receipts/logs (+ optional trace) | `finalized` tag or N confs         |
| TON    | local submit / ingress accepted         | account inbound message (parse cells)         | masterchain‑anchored beyond window |
| Solana | submit or `processed`                   | `signatureSubscribe` / logs/account changes   | `confirmationStatus=finalized`     |
| Tron   | submit / FullNode mempool/poll          | event server + tx info                        | visible on SolidityNode            |

**Reorg handling:** Maintain sliding window of recent blocks/slots. On canonical head change, diff receipts/signatures:
- mark orphaned events as `replaced`,
- re‑emit new `confirmed` for replacements,
- only emit `finalized` once beyond configured finality window.

---

## 6) Mobile App Behavior
- Show per‑tx state: **pending → confirmed → finalized** (handle `replaced` gracefully).
- Tap opens **Tx Detail** (fetches live state via HTTPS).
- Batch notifications per block and per address; collapse duplicates; quiet‑hours support.

---

## 7) Ops, Scale, and Metrics
- **Throughput:** Shard indexers by address Bloom filter; parallelize by partition keys.
- **Idempotency & retries:** Use idempotency key; notifier is at‑least‑once with dedupe at client.
- **Metrics:** p50/p95 latency (block→push), drops, reorg rate, RPC lag; alerts on threshold breaches.

---

## 8) Security & Privacy
- Encrypt watchlists at rest; restrict workers to **Bloom filters** (no raw address lists).
- Minimize PII in events/push; never include balances. All lookups over authenticated HTTPS.

---

## 9) Config Summary (per environment)
- `evm.confirmations`: 12 (mainnet), 5 (testnets)
- `solana.commitment`: processed/confirmed/finalized (use finalized for push)
- `ton.finalityDepth`: masterchain distance (e.g., 2–3)
- `tron.solidDepth`: solidified threshold
- `notifier.batchWindowMs`: 250–500
- `push.maxPerBlockPerAddr`: e.g., 3

---

