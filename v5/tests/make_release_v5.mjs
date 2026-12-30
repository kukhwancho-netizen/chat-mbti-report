import {cpSync,existsSync,mkdirSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),src=join(root,'v5/app');
const i=process.argv.indexOf('--out');if(i<0||!process.argv[i+1])throw Error('--out required');const out=resolve(process.argv[i+1]);
if(out===root||root.startsWith(out+'/')||out===src||out.startsWith(src+'/'))throw Error('unsafe output');
if(existsSync(out)&&readdirSync(out).length)throw Error('output must be empty');mkdirSync(out,{recursive:true});
const files=readdirSync(src);for(const f of files){if(!statSync(join(src,f)).isFile())throw Error('unexpected directory');cpSync(join(src,f),join(out,f))}
const bytes=files.reduce((n,f)=>n+statSync(join(out,f)).size,0);if(bytes>=50000)throw Error('root exceeds limit');
const html=readFileSync(join(out,'index.html'),'utf8'),js=readFileSync(join(out,'app.js'),'utf8');for(const s of ['Content-Security-Policy',"script-src 'self' https://www.googletagmanager.com",'https://*.google-analytics.com','strict-origin-when-cross-origin','noindex, nofollow'])if(!html.includes(s))throw Error('missing '+s);if(!js.includes('G-C3FYVLWQK4'))throw Error('missing GA4');
execFileSync(process.execPath,[join(root,'v4/tests/make_release.mjs'),'--out',join(out,'story'),'--base','https://na-yeohaeng.pages.dev/story/','--search','deny'],{stdio:'inherit'});if(!existsSync(join(out,'story/index.html')))throw Error('missing story');console.log(`V5 root: ${bytes} bytes`);
