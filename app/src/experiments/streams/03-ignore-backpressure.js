const fs = require('node:fs');
const slowWritable = require('./slow-writable');
require('./memory-watch')('ignore');

const source = fs.createReadStream(__dirname + '/big.bin');
const dest = slowWritable();

source.on('data', (chunk) => {
  dest.write(chunk); // return value ignored!
});
source.on('end', () => dest.end());