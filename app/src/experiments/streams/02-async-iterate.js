// experiments/streams/02-async-iterate.js
const fs = require('node:fs');

(async () => {
  let bytes = 0;
  for await (const chunk of fs.createReadStream(__dirname + '/big.bin')) {
    bytes += chunk.length; // each chunk is a Buffer of up to 64 KB
  }
  console.log(`Read ${bytes} bytes`);
})();