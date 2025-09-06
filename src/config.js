import 'dotenv/config';

export const RPC_URL = process.env.RPC_URL;
export const PRIVATE_KEY = process.env.PRIVATE_KEY;
export const ADDRESSES_PROVIDER = process.env.ADDRESSES_PROVIDER;

if (!RPC_URL || !PRIVATE_KEY || !ADDRESSES_PROVIDER) {
  throw new Error('Missing RPC_URL or PRIVATE_KEY or ADDRESSES_PROVIDER in .env');
}
