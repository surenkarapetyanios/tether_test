import { Contract } from 'ethers';
import { IERC20 } from './abis.js';
import { provider, wallet } from './aave.js';

export async function erc20Decimals(token) {
  const erc = new Contract(token, IERC20, provider);
  return erc.decimals();
}

export async function erc20Allowance(token, owner, spender) {
  const erc = new Contract(token, IERC20, provider);
  return erc.allowance(owner, spender);
}

export function buildApproveTx(token, spender, amount) {
  const data = IERC20.encodeFunctionData('approve', [spender, amount]);
  return {
    to: token,
    functionSignature: 'approve(address,uint256)',
    selector: data.slice(0, 10),
    data,
    value: 0n
  };
}
