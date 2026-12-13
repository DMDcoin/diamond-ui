import BigNumber from 'bignumber.js';
import type Web3 from 'web3';
import type { DiamondDao } from '@/contracts/types';

const WINDOW_SECONDS = 30 * 24 * 60 * 60;
const BLOCK_BATCH_SIZE = 100000;
const OPEN_LOW_MAJORITY_TYPE = '0';
const WEI_PER_DMD = new BigNumber(10).pow(18);

export interface GovernancePotFlows {
  rewards: BigNumber | null;
  proposals: BigNumber;
}

interface CallTrace {
  type?: string;
  error?: string;
  transactionHash?: string | null;
  action?: {
    callType?: string;
    to?: string;
    value?: string;
    input?: string;
  };
}

const isEmptyCalldata = (calldata?: string | null) => !calldata || calldata === '0x';

const toHexBlock = (blockNumber: number) => `0x${blockNumber.toString(16)}`;

const sendRpc = <T>(web3: Web3, method: string, params: unknown[]) =>
  new Promise<T>((resolve, reject) => {
    const provider = web3.currentProvider as {
      send?: (payload: object, callback: (error: Error | null, response?: { result?: T; error?: { message?: string } }) => void) => void;
    } | null;
    if (!provider?.send) {
      reject(new Error(`${method} is not supported by the current provider`));
      return;
    }
    provider.send({ jsonrpc: '2.0', id: Date.now(), method, params }, (error, response) => {
      if (error) reject(error);
      else if (response?.error) reject(new Error(response.error.message || `${method} failed`));
      else resolve(response?.result as T);
    });
  });

const findFirstBlockAtOrAfter = async (web3: Web3, timestamp: number, latestNumber: number) => {
  let low = 0;
  let high = latestNumber + 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const block = await web3.eth.getBlock(mid);
    if (Number(block.timestamp) < timestamp) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
};

const readGovernancePot = async (web3: Web3, daoContract: DiamondDao, blockNumber: number) => {
  if (blockNumber < 0) return new BigNumber(0);
  try {
    return new BigNumber(await daoContract.methods.governancePot().call({}, blockNumber));
  } catch (error) {
    const code = await web3.eth.getCode(daoContract.options.address, blockNumber);
    if (!code || code === '0x') return new BigNumber(0);
    throw error;
  }
};

const getExecutedProposalIds = async (daoContract: DiamondDao, fromBlock: number, toBlock: number) => {
  const ids = new Set<string>();
  for (let start = fromBlock; start <= toBlock; start += BLOCK_BATCH_SIZE) {
    const end = Math.min(start + BLOCK_BATCH_SIZE - 1, toBlock);
    const events = await daoContract.getPastEvents('ProposalExecuted', { fromBlock: start, toBlock: end });
    events.forEach((event) => ids.add(String(event.returnValues.proposalId)));
  }
  return Array.from(ids);
};

const getPlainTransfersInto = async (web3: Web3, address: string, fromBlock: number, toBlock: number) => {
  const transfers: { value: BigNumber; transactionHash: string }[] = [];
  for (let start = fromBlock; start <= toBlock; start += BLOCK_BATCH_SIZE) {
    const end = Math.min(start + BLOCK_BATCH_SIZE - 1, toBlock);
    const traces = await sendRpc<CallTrace[]>(web3, 'trace_filter', [
      { toAddress: [address], fromBlock: toHexBlock(start), toBlock: toHexBlock(end) },
    ]);
    (traces || []).forEach((trace) => {
      const action = trace.action;
      if (trace.type !== 'call' || trace.error || !action || action.callType !== 'call') return;
      if (String(action.to).toLowerCase() !== address || !isEmptyCalldata(action.input)) return;
      const value = new BigNumber(action.value || 0);
      if (!value.isFinite() || !value.isGreaterThan(0) || !trace.transactionHash) return;
      transfers.push({ value, transactionHash: trace.transactionHash });
    });
  }

  const hashes = Array.from(new Set(transfers.map((transfer) => transfer.transactionHash)));
  const receipts = await Promise.all(hashes.map((hash) => web3.eth.getTransactionReceipt(hash)));
  const succeeded = new Set(hashes.filter((_, index) => receipts[index]?.status));

  return transfers
    .filter((transfer) => succeeded.has(transfer.transactionHash))
    .reduce((total, transfer) => total.plus(transfer.value), new BigNumber(0));
};

export const getGovernancePotFlows = async (
  web3: Web3,
  daoContract: DiamondDao,
  fallbackLowMajorityAddress = '',
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<GovernancePotFlows> => {
  const dao = new web3.eth.Contract(
    daoContract.options.jsonInterface,
    daoContract.options.address
  ) as unknown as DiamondDao;
  const daoAddress = String(dao.options.address).toLowerCase();
  const lowMajorityAddress = String(
    await dao.methods.lowMajorityDao().call().catch(() => fallbackLowMajorityAddress)
  ).toLowerCase();
  const internalAddresses = new Set([daoAddress, lowMajorityAddress].filter(Boolean));

  const latestNumber = Number(await web3.eth.getBlockNumber());
  const startBlock = await findFirstBlockAtOrAfter(web3, nowSeconds - WINDOW_SECONDS, latestNumber);
  if (startBlock > latestNumber) {
    return { rewards: new BigNumber(0), proposals: new BigNumber(0) };
  }

  const executedIds = await getExecutedProposalIds(dao, startBlock, latestNumber);
  const executedProposals = await Promise.all(
    executedIds.map((id) => dao.methods.getProposal(id).call())
  );

  let mainPotOutflow = new BigNumber(0);
  let paidOut = new BigNumber(0);

  executedProposals.forEach((proposal) => {
    const targets = proposal[3] || [];
    const values = proposal[4] || [];
    const calldatas = proposal[5] || [];
    const fromLowMajorityPot = String(proposal[11]) === OPEN_LOW_MAJORITY_TYPE;

    targets.forEach((target, index) => {
      const value = new BigNumber(values[index] || 0);
      if (!value.isFinite() || !value.isGreaterThan(0)) return;
      if (!fromLowMajorityPot) {
        if (!isEmptyCalldata(calldatas[index])) return;
        mainPotOutflow = mainPotOutflow.plus(value);
      }
      if (!internalAddresses.has(String(target).toLowerCase())) paidOut = paidOut.plus(value);
    });
  });

  let rewards: BigNumber | null = null;
  try {
    const [potBefore, potNow, plainTransfersIn] = await Promise.all([
      readGovernancePot(web3, dao, startBlock - 1),
      readGovernancePot(web3, dao, latestNumber),
      getPlainTransfersInto(web3, daoAddress, startBlock, latestNumber),
    ]);
    const rewardsWei = potNow.minus(potBefore).plus(mainPotOutflow).minus(plainTransfersIn);
    rewards = rewardsWei.isNegative() ? null : rewardsWei.dividedBy(WEI_PER_DMD);
  } catch {
    rewards = null;
  }

  return {
    rewards,
    proposals: paidOut.dividedBy(WEI_PER_DMD),
  };
};
