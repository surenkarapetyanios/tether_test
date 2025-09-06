import { resolvePool, getUserAccountData, getAssetPriceBase } from './aave.js';

// utils
function toUnits(amountStr, decimalsIn) {
  const decimals = Number(decimalsIn);          // <-- force Number
  if (!Number.isFinite(decimals)) {
    throw new Error(`Invalid decimals: ${decimalsIn}`);
  }
  const [i, f = ''] = String(amountStr).split('.');
  const frac = (f + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(i) * (10n ** BigInt(decimals)) + BigInt(frac);
}


// health factor approximation after applying deltas in base currency
function hfAfter(totalCollateralBase, totalDebtBase, liquidationThresholdBps) {
  // HF ≈ (collateralBase * LQ_THR / 10000) / debtBase (scaled 1e18 by Aave)
  const numer = totalCollateralBase * liquidationThresholdBps;
  const denom = (totalDebtBase === 0n) ? 1n : totalDebtBase * 10000n;
  return numer / denom;
}

// --- SUPPLY ---
export async function simulateSupply({ user, asset, amount, decimals }) {
  const poolAddr = await resolvePool();
  const userData = await getUserAccountData(poolAddr, user);
  const price = await getAssetPriceBase(asset);
  const amt = typeof amount === 'bigint' ? amount : toUnits(amount, decimals);

  const deltaBase = (amt * price) / (10n ** BigInt(decimals));
  const newColl = userData.totalCollateralBase + deltaBase;
  const newDebt = userData.totalDebtBase;

  return {
    action: 'SUPPLY',
    inputs: { asset, amount: amt.toString(), decimals },
    priceBase: price.toString(),
    before: {
      healthFactor: userData.healthFactor.toString(),
      totalCollateralBase: userData.totalCollateralBase.toString(),
      totalDebtBase: userData.totalDebtBase.toString()
    },
    afterApprox: {
      healthFactor: hfAfter(newColl, newDebt, userData.currentLiquidationThreshold).toString(),
      totalCollateralBase: newColl.toString(),
      totalDebtBase: newDebt.toString()
    },
    notes: 'Supply mints aTokens 1:1 at tx time; interest accrues via index updates.'
  };
}

// --- WITHDRAW ---
export async function simulateWithdraw({ user, asset, amount, decimals }) {
  const poolAddr = await resolvePool();
  const userData = await getUserAccountData(poolAddr, user);
  const price = await getAssetPriceBase(asset);
  const amt = typeof amount === 'bigint' ? amount : toUnits(amount, decimals);

  const deltaBase = (amt * price) / (10n ** BigInt(decimals));
  const newColl = userData.totalCollateralBase > deltaBase ? userData.totalCollateralBase - deltaBase : 0n;
  const newDebt = userData.totalDebtBase;

  const hfNew = hfAfter(newColl, newDebt, userData.currentLiquidationThreshold);

  return {
    action: 'WITHDRAW',
    inputs: { asset, amount: amt.toString(), decimals },
    priceBase: price.toString(),
    beforeHF: userData.healthFactor.toString(),
    afterHFApprox: hfNew.toString(),
    willRemainHealthy: (newDebt === 0n) ? true : hfNew > 1_000000000000000000n // > 1.0
  };
}

// --- BORROW ---
export async function simulateBorrow({ user, asset, amount, decimals, mode = 2 /*2=variable, 1=stable*/ }) {
  const poolAddr = await resolvePool();
  const userData = await getUserAccountData(poolAddr, user);
  const price = await getAssetPriceBase(asset);
  const amt = typeof amount === 'bigint' ? amount : toUnits(amount, decimals);

  const deltaBase = (amt * price) / (10n ** BigInt(decimals));

  if (deltaBase > userData.availableBorrowsBase) {
    return {
      action: 'BORROW',
      inputs: { asset, amount: amt.toString(), decimals, mode },
      priceBase: price.toString(),
      willPass: false,
      reason: 'Exceeds availableBorrowsBase'
    };
  }

  const newDebt = userData.totalDebtBase + deltaBase;
  const hfNew = hfAfter(userData.totalCollateralBase, newDebt, userData.currentLiquidationThreshold);

  return {
    action: 'BORROW',
    inputs: { asset, amount: amt.toString(), decimals, mode },
    priceBase: price.toString(),
    willPass: hfNew > 1_050000000000000000n, // safety margin > 1.05
    afterHFApprox: hfNew.toString(),
    interestRateMode: mode === 1 ? 'STABLE' : 'VARIABLE'
  };
}

// --- REPAY ---
export async function simulateRepay({ user, asset, amount, decimals, mode = 2 }) {
  const poolAddr = await resolvePool();
  const userData = await getUserAccountData(poolAddr, user);
  const price = await getAssetPriceBase(asset);
  const amt = typeof amount === 'bigint' ? amount : toUnits(amount, decimals);

  const deltaBase = (amt * price) / (10n ** BigInt(decimals));
  const repayBase = deltaBase > userData.totalDebtBase ? userData.totalDebtBase : deltaBase;

  const newDebt = userData.totalDebtBase - repayBase;
  const hfNew = hfAfter(userData.totalCollateralBase, newDebt, userData.currentLiquidationThreshold);

  return {
    action: 'REPAY',
    inputs: { asset, amount: amt.toString(), decimals, mode },
    priceBase: price.toString(),
    afterHFApprox: hfNew.toString()
  };
}
