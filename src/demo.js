import { wallet, resolvePool } from './aave.js';
import { erc20Decimals, buildApproveTx } from './erc20.js';
import { simulateSupply, simulateWithdraw, simulateBorrow, simulateRepay } from './simulate.js';
import { buildSupplyTx, buildWithdrawTx, buildBorrowTx, buildRepayTx } from './txdata.js';

const ASSET = '0xC558DBdd856501FCd9aaF1E62eae57A9F0629a3c';
const AMOUNT_SUPPLY = '0.05'; 
const AMOUNT_BORROW = '0.01';
const AMOUNT_WITHDRAW = '0.01';
const AMOUNT_REPAY = '0.005';

(async () => {
  console.log('User:', wallet.address);
  const poolAddr = await resolvePool();
  console.log('Pool (resolved):', poolAddr);

  const decimals = await erc20Decimals(ASSET);

  // --- Simulations ---
  console.log('\nSIMULATE SUPPLY');
  console.log(await simulateSupply({ user: wallet.address, asset: ASSET, amount: AMOUNT_SUPPLY, decimals }));

  console.log('\nSIMULATE BORROW');
  console.log(await simulateBorrow({ user: wallet.address, asset: ASSET, amount: AMOUNT_BORROW, decimals, mode: 2 }));

  console.log('\nSIMULATE WITHDRAW');
  console.log(await simulateWithdraw({ user: wallet.address, asset: ASSET, amount: AMOUNT_WITHDRAW, decimals }));

  console.log('\nSIMULATE REPAY');
  console.log(await simulateRepay({ user: wallet.address, asset: ASSET, amount: AMOUNT_REPAY, decimals, mode: 2 }));

  // --- Calldata builders ---
  console.log('\nTXDATA: APPROVE (for supply/repay)');
  console.log(buildApproveTx(ASSET, poolAddr, 2n ** 256n - 1n));

  console.log('\nTXDATA: SUPPLY');
  console.log(await buildSupplyTx(ASSET, 50_000000000000000n /* 0.05 */));

  console.log('\nTXDATA: BORROW');
  console.log(await buildBorrowTx(ASSET, 10_00000000000000n /* 0.01 */, 2));

  console.log('\nTXDATA: WITHDRAW');
  console.log(await buildWithdrawTx(ASSET, 10_00000000000000n /* 0.01 */));

  console.log('\nTXDATA: REPAY');
  console.log(await buildRepayTx(ASSET, 5_000000000000000n /* 0.005 */, 2));
})();
