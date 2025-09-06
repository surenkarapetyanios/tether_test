import { IPool } from './abis.js';
import { wallet, resolvePool } from './aave.js';

function selector(data) {
  return data.slice(0, 10); // 0x + 8 hex chars
}

// Supply
export async function buildSupplyTx(asset, amount, onBehalf = wallet.address, referralCode = 0) {
  const to = await resolvePool();
  const data = IPool.encodeFunctionData('supply', [asset, amount, onBehalf, referralCode]);
  return {
    to,
    functionSignature: 'supply(address,uint256,address,uint16)',
    selector: selector(data),
    data,
    value: 0n
  };
}

// Withdraw
export async function buildWithdrawTx(asset, amount, toAddr = wallet.address) {
  const to = await resolvePool();
  const data = IPool.encodeFunctionData('withdraw', [asset, amount, toAddr]);
  return {
    to,
    functionSignature: 'withdraw(address,uint256,address)',
    selector: selector(data),
    data,
    value: 0n
  };
}

// Borrow
export async function buildBorrowTx(asset, amount, rateMode = 2, referralCode = 0, onBehalf = wallet.address) {
  const to = await resolvePool();
  const data = IPool.encodeFunctionData('borrow', [asset, amount, rateMode, referralCode, onBehalf]);
  return {
    to,
    functionSignature: 'borrow(address,uint256,uint256,uint16,address)',
    selector: selector(data),
    data,
    value: 0n
  };
}

// Repay
export async function buildRepayTx(asset, amount, rateMode = 2, onBehalf = wallet.address) {
  const to = await resolvePool();
  const data = IPool.encodeFunctionData('repay', [asset, amount, rateMode, onBehalf]);
  return {
    to,
    functionSignature: 'repay(address,uint256,uint256,address)',
    selector: selector(data),
    data,
    value: 0n
  };
}
