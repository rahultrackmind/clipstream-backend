import { Worker } from "node:worker_threads";
import os from 'node:os'

export class WorkerPool {
  constructor(file, size = Math.max(1, os.availableParallelism() - 1)) {
    this.file = file;
    this.idle = [];
    this.queue = [];
    for (let i = 0; i < size; i++) this.addWorker();

} 
  addWorker() {
    const worker = new Worker(this.file);
    worker.on('message', (result) => {
      const job = worker.job;
      worker.job = null;
      this.idle.push(worker);
      this.dispatch();
      job.resolve(result);
    });
    worker.on('error', (err) => {
      worker.job?.reject(err);
      this.addWorker(); // replace the dead worker
      this.dispatch();
    });
    this.idle.push(worker);
  }
    run(data) {
    return new Promise((resolve, reject) => {
      this.queue.push({ data, resolve, reject });
      this.dispatch();
    });
  }

  dispatch() {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop();
      const job = this.queue.shift();
      worker.job = job;
      worker.postMessage(job.data);
    }
  }
}

