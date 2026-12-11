import { parentPort, workerData } from "node:worker_threads";
import { compare } from "./diff-kernel.mjs";
parentPort.postMessage(await compare(...workerData));
