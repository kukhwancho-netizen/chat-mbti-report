import fs from 'fs';import * as S from '../../engine/saju.js';
const B=JSON.parse(fs.readFileSync('b.json')),K=['year','month','day','hour'];
const out=B.s.map(([year,month,day,hour,minute,lon,g])=>{const r=S.computeSaju({calendar:'solar',leapMonth:false,year,month,day,hour,minute,gender:g,longitude:lon,timeZone:'Asia/Seoul',options:{dayBoundary:'23'}});if(!r.ok)return null;const P=o=>K.map(k=>{const q={...r.pillars,...o}[k];return q.stem+q.branch}).join(' ');return {p:P({}),a:r.alternatives.map(a=>P(a.pillars)),dir:r.luck.direction,start:r.luck.startDate,c:r.luck.cycles.slice(0,8).map(c=>c.stem+c.branch)}});
fs.writeFileSync('e.json',JSON.stringify(out));
let bad=[],skip=0,leap=0;for(const [y,m,d,l,iso] of B.l){const r=S.computeSaju({calendar:'lunar',leapMonth:l,year:y,month:m,day:d,hour:12,minute:0,gender:'F',longitude:null,timeZone:'Asia/Seoul'});if(!r.ok&&y<1950){skip++;continue}if(l)leap++;if((r.ok?r.solarDate.iso:r.code)!==iso)bad.push([y,m,d,l,iso,r.ok?r.solarDate.iso:r.code])}
console.log('음력→양력 전부',B.l.length-skip,'윤달',leap,'어긋남',bad.length,JSON.stringify(bad.slice(0,5)),'받지 않는 날',skip);
