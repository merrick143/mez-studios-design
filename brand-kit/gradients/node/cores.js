// How many CPU cores the gradient tools may use at once. Kept low on purpose:
// other work, such as browser tests, often runs on the same computer.
import { availableParallelism } from 'node:os';

export const CORES = Math.min(4, availableParallelism());
