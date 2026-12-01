import { run } from './cli/run.js';

run(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (e) => {
    process.stderr.write(`handlehaul: ${(e as Error)?.stack ?? e}\n`);
    process.exitCode = 1;
  },
);
