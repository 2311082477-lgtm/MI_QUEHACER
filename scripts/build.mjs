import {mkdir,writeFile} from 'node:fs/promises';import {renderGuide} from '../server/render.mjs';
const dir=new URL('../ayuda/',import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),renderGuide());console.log('Vista pública generada con Node.js en ayuda/index.html');
