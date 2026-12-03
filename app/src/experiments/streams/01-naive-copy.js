const fs = require('node:fs/promises');
require('./memory-watch')('naive');

(async () => {
  const data = await fs.readFile(__dirname + '/big.bin');
  await fs.writeFile(__dirname + '/copy.bin', data);
  console.log('done');
})();