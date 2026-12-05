import * as fs from 'node:fs';

// Remove previously built installer output so `release/` only ever contains the latest artifacts.
fs.rmSync('release', { recursive: true, force: true });
