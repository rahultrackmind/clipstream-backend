const fs = require('node:fs');
const slowWritable = require('./slow-writable');
require('./memory-watch')('manual');

const source = fs.createReadStream(__dirname + '/big.bin');
const dest = slowWritable();

source.on('data', (chunk) => {
  const ok = dest.write(chunk);
  if (!ok) {
    source.pause();                           // tap off
    dest.once('drain', () => source.resume()); // tap on when drained
  }
});
source.on('end', () => dest.end());