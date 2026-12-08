import { exec, execFile } from "node:child_process";
const filename = 'video.mp4; echo HACKED';  // imagine this came from a user

exec(`ls ${filename}`, (_err, stdout) => {
  console.log('exec output:', stdout);     // prints HACKED
});

execFile('ls', [filename], (err) => {
  console.log('execFile error:', err?.message); // no such file, nothing else runs
});