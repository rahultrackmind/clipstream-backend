const MB = 1024 * 1024;

module.exports = function watchMemory(label) {
  const t = setInterval(() => {
    const m = process.memoryUsage();
    console.log(
      `[${label}] rss=${(m.rss / MB).toFixed(0)}MB ` +
      `heap=${(m.heapUsed / MB).toFixed(0)}MB ` +
      `buffers=${(m.arrayBuffers / MB).toFixed(0)}MB`,
    );
  }, 500);
  t.unref(); // don't keep the process alive just for this timer
};