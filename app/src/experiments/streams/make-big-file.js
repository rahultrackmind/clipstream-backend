const fs = require('node:fs');
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises');
const { randomBytes } = require('node:crypto')

const MB = 1024 * 1024;
let written = 0;

const source = new Readable({
  read() {
    if (written >= 1024 * MB) return this.push(null); // null = "no more data"
    written += MB;
    this.push(randomBytes(MB));
  },
});

pipeline(source, fs.createWriteStream(__dirname + '/big.bin'))
  .then(() => console.log('Created big.bin (1 GB)'));