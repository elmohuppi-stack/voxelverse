import { ChunkWorkerCore } from './chunkWorkerCore';
import { transferablesOf, type ChunkRequest } from './chunkProtocol';

const core = new ChunkWorkerCore();

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<ChunkRequest>) => void) | null;
  postMessage(msg: unknown, transfer: Transferable[]): void;
};

ctx.onmessage = (e) => {
  const res = core.handle(e.data);
  if (res) ctx.postMessage(res, transferablesOf(res.mesh));
};
