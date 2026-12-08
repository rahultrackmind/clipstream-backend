import express from 'express';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import  {countPrimes} from './primes.js';
import { WorkerPool } from './worker-pool.js';

const pool = new WorkerPool(path.join(__dirname, 'prime-worker.js'));
const delay = monitorEventLoopDelay({ resolution: 10 });
delay.enable();

const app = express();
const LIMIT = 20_000_000;

app.get('/fast', (_req, res) => res.json({ ok: true }));

app.get('/slow', (_req, res) => {
  res.json({ primes: countPrimes(LIMIT) });
});

app.get('/lag', (_req, res) => {
  const ms = (ns) => +(ns / 1e6).toFixed(1); // the histogram is in nanoseconds
  res.json({ p50: ms(delay.percentile(50)), p99: ms(delay.percentile(99)), max: ms(delay.max) });
  delay.reset();
});
app.get('/slow-worker', async (_req, res) => {
  res.json({ primes: await pool.run(LIMIT) });
});
app.listen(4000, () => console.log('Block server on 4000'));