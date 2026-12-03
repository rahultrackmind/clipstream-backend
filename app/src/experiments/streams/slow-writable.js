const { Writable } = require('node:stream');

module.exports = function slowWritable(msPerChunk = 10) {
  return new Writable({
    write(chunk, _encoding, callback) {
      setTimeout(callback, msPerChunk); // "finished writing" after a delay
    },
  });
};