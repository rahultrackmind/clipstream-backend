const fs = require('node:fs');
const { pipeline } = require('node:stream/promises');
require('./memory-watch')('pipeline');

(async () => {
  try {
    await pipeline(
      fs.createReadStream(__dirname + '/big.bin'),
      fs.createWriteStream(__dirname + '/copy.bin'),
    );
    console.log('done');
  } catch (err) {
    console.error('Copy failed and everything was cleaned up:', err.message);
  }
})();