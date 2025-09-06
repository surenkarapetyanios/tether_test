import { Contract, JsonRpcProvider, Wallet } from 'ethers';
import { RPC_URL, PRIVATE_KEY, ADDRESSES_PROVIDER } from './config.js';
import { IProvider, IPool, IOracle } from './abis.js';

export const provider = new JsonRpcProvider(RPC_URL);
export const wallet = new Wallet(PRIVATE_KEY, provider);

export async function resolvePool() {
  const reg = new Contract(ADDRESSES_PROVIDER, IProvider, provider);
  return reg.getPool();
}

export async function resolveOracle() {
  const reg = new Contract(ADDRESSES_PROVIDER, IProvider, provider);
  return reg.getPriceOracle();
}

export async function getUserAccountData(poolAddr, user) {
  const pool = new Contract(poolAddr, IPool, provider);
  const d = await pool.getUserAccountData(user);
  return {
    totalCollateralBase: d.totalCollateralBase,
    totalDebtBase: d.totalDebtBase,
    availableBorrowsBase: d.availableBorrowsBase,
    currentLiquidationThreshold: d.currentLiquidationThreshold, // bps
    ltv: d.ltv,                                                 // bps
    healthFactor: d.healthFactor                                // 1e18 fixed
  };
}

export async function getAssetPriceBase(assetAddr) {
  const oracleAddr = await resolveOracle();
  const oracle = new Contract(oracleAddr, IOracle, provider);
  return oracle.getAssetPrice(assetAddr); 
}
