// Runs one tracing attempt on its own CPU core.
import { parentPort, workerData } from 'node:worker_threads';
import { trace } from '../engine/trace.js';

parentPort.postMessage(trace(workerData));
