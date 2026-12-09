import {spawnSync} from 'node:child_process';
export function run(args){const result=spawnSync(process.execPath,[process.env.npm_execpath||'node_modules/npm/bin/npm-cli.js',...args],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}
