# aave-sim-js — Aave v3 (Sepolia) Simulation & Tx Data (JavaScript)

A minimal JavaScript module that:

1. **Simulates** Aave v3 lending actions (no on-chain execution).
2. **Generates transaction data** (`to`, `functionSignature`, `selector`, `data`, `value`) ready for `wallet.sendTransaction(...)`.

Target network: **Sepolia**. Stack: **Node.js (ESM)**, **ethers v6**.

---

## 0) Spec mapping (what this repo satisfies)

**Transaction Simulation**  
- Queries on-chain state: resolves **Pool** via **PoolAddressesProvider**, reads `getUserAccountData(...)` and the **Price Oracle**.  
- Applies protocol math: converts `amount → base`, approximates **Health Factor (HF)** before/after, checks **availableBorrowsBase**.  
- Slippage/fees: Lending actions (supply/withdraw/borrow/repay) are **not AMM-priced** → no slippage model. We note **index/oracle drift** and gas cost.  
- Returns detailed JSON (inputs, price, HF, totals, pass/fail reason).

**Transaction Data Generation**  
- Returns **ready-to-send** envelopes:
  ```js
  { to, functionSignature, selector, data, value }
  ```
  for `supply`, `withdraw`, `borrow`, `repay` (+ `approve` helper for ERC-20 flows).

---

## 1) Requirements

- Node.js **≥ 18** (tested with Node 22)
- NPM or PNPM
- A **Sepolia** JSON-RPC endpoint (Infura/Alchemy/etc.)
- (Optional) A funded **Sepolia** test private key to inspect signed tx behavior locally (not required to submit this task)

---

## 2) Install

```bash
npm i
```

---

## 3) Configure

Create a `.env` file (or copy from `.env.example`):

```ini
# ---- Chain ----
RPC_URL=https://sepolia.infura.io/v3/<YOUR_KEY>
PRIVATE_KEY=0x<YOUR_TEST_PRIVATE_KEY>

# ---- Aave V3 Sepolia: PoolAddressesProvider (NOT the Pool) ----
# Example (verify with the official address book before use):
ADDRESSES_PROVIDER=0x012bAC54348C0E635dCAc9D5FB99f06F24136C9A
```

Pick a listed **reserve asset** (ERC-20) from the Aave **Sepolia** market (e.g., WETH/USDC/DAI). Use its **full 42-char** address.

Edit `src/demo.js`:

```js
const ASSET = '0x<FULL_ERC20_ADDRESS_ON_AAVE_SEPOLIA>';
const DECIMALS = 18; // or 6/8/etc. for the chosen asset
```

---

## 4) Run (prints simulations + tx data)

```bash
npm run demo
```

You should see:
- Resolved **Pool** address (from the **Provider**).
- `SIMULATE` sections (Supply/Borrow/Withdraw/Repay) with HF before/after and reasons.
- `TXDATA` sections with `{ to, functionSignature, selector, data, value }`.

---

## 5) Project layout

```
src/
  abis.js           # Minimal ABIs (Provider/Pool/Oracle/ERC20)
  aave.js           # Provider/wallet; resolve Pool & Oracle; user data
  erc20.js          # approve/allowance/decimals helpers
  simulate.js       # SIMULATION: supply/withdraw/borrow/repay (no tx)
  txdata.js         # TX DATA: supply/withdraw/borrow/repay (ready envelopes)
  demo.js           # CLI: prints simulation + tx objects
```

---

## 6) API

### Simulation (read-only)

```js
await simulateSupply({ user, asset, amount: '0.05', decimals: 18 });
await simulateBorrow({ user, asset, amount: '0.01', decimals: 18, mode: 2 /* variable */ });
await simulateWithdraw({ user, asset, amount: '0.01', decimals: 18 });
await simulateRepay({ user, asset, amount: '0.005', decimals: 18, mode: 2 });
```

**Returns** (example shape):

```js
{
  action: 'SUPPLY',
  inputs: { asset, amount: '50000000000000000', decimals: 18 },
  priceBase: '400000000000',
  before: { healthFactor, totalCollateralBase, totalDebtBase },
  afterApprox: { healthFactor, totalCollateralBase, totalDebtBase },
  notes: '...'
}
```

### Tx data (ready for `wallet.sendTransaction`)

```js
await buildSupplyTx(asset, amountBigInt, onBehalf?, referralCode?);
await buildBorrowTx(asset, amountBigInt, rateMode /*1|2*/, referralCode?, onBehalf?);
await buildWithdrawTx(asset, amountBigInt, to?);
await buildRepayTx(asset, amountBigInt, rateMode /*1|2*/, onBehalf?);
```

**Envelope**:

```js
{
  to,                    // target Pool
  functionSignature,     // e.g. 'supply(address,uint256,address,uint16)'
  selector,              // first 4 bytes (0x...)
  data,                  // ABI calldata (0x...)
  value: 0n
}
```

`erc20.js` also exposes:

```js
buildApproveTx(token, spender, amountBigInt)
erc20Decimals(token) -> number
erc20Allowance(token, owner, spender) -> bigint
```

---

## 7) Notes & assumptions

- **No slippage for lending**: supply/withdraw/borrow/repay are not AMM-priced. We model **HF/borrowing power** and acknowledge **index/oracle drift** between simulate and execution.  
- **Why “HF after supply” may show 0**: `getUserAccountData()` returns the user’s **current** liquidation threshold (0 for new accounts). Our preview applies deltas using that, so post-supply HF can render as 0 in the JSON preview.  
  - This is presentational only; on-chain, post-deposit HF will use the **reserve LT**.  
  - *(Optional enhancement: read `getReserveData(asset).configuration` and use its LT bps for the “after” preview.)*
- **BigInt math**: amounts for tx builders are `bigint`. Simulation accepts amount as string + decimals.

---

## 8) Common pitfalls

- **Calling `getPool()` on the Pool** ⇒ revert. Call `getPool()` on the **PoolAddressesProvider** (env var).  
- **`.env` has the Pool, not the Provider** ⇒ revert. Ensure `ADDRESSES_PROVIDER` is the **Provider**.  
- **Truncated addresses** from UI tables ⇒ use **full 42-char** addresses.  
- **BigInt vs Number mix** ⇒ keep arithmetic in `bigint`; when building human amounts for simulation, pass `amount` as a **string** plus **decimals (number)**.

---

## 9) Commands

```bash
npm i
npm run demo
```

---

## 10) Security

- Test keys only; never commit real mnemonics/PKs.  
- Treat calldata as untrusted until signed; always show a human preview in UIs.
