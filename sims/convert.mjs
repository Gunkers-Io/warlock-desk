// first pass: only the heads, so the log format can be read
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , from, , to] = process.argv; mkdirSync(to, { recursive: true }); writeFileSync(to + '/heads.json', JSON.stringify(readdirSync(from).map(d => JSON.parse(readFileSync(`${from}/${d}/head.json`, 'utf8'))), null, 1));
