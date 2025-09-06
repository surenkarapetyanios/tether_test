import { JsonRpcProvider, Contract, Interface } from "ethers";
import "dotenv/config";

const RPC_URL = process.env.RPC_URL;
const ADDRESSES_PROVIDER = process.env.ADDRESSES_PROVIDER;

const IProvider = new Interface([
  "function getPool() view returns (address)",
  "function getPriceOracle() view returns (address)"
]);

const IPoolMinimal = new Interface([
  "function getUserAccountData(address) view returns (uint256,uint256,uint256,uint256,uint256,uint256)"
]);

(async () => {
  const provider = new JsonRpcProvider(RPC_URL);

  const net = await provider.getNetwork();
  console.log("chainId:", Number(net.chainId));
  if (Number(net.chainId) !== 11155111) throw new Error("Not Sepolia RPC");

  const codeProvider = await provider.getCode(ADDRESSES_PROVIDER);
  if (codeProvider === "0x") throw new Error("ADDRESSES_PROVIDER has no code on Sepolia");
  console.log("Provider bytecode size:", (codeProvider.length - 2) / 2, "bytes");

  const providerReg = new Contract(ADDRESSES_PROVIDER, IProvider, provider);
  const poolAddr = await providerReg.getPool();
  console.log("Pool resolved from provider:", poolAddr);

  const codePool = await provider.getCode(poolAddr);
  if (codePool === "0x") throw new Error("Resolved Pool has no code");
  console.log("Pool bytecode size:", (codePool.length - 2) / 2, "bytes");

  const pool = new Contract(poolAddr, IPoolMinimal, provider);
  const me = "0xC48B8A22F72cCa47FA327bd89e891483b027d20A";
  const u = await pool.getUserAccountData(me);
  console.log("getUserAccountData ok. HF:", u[5].toString());
})();
