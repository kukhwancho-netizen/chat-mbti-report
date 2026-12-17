import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
export function loadApp() {
  const html=fs.readFileSync('index.html','utf8');
  const element=()=>({value:'',textContent:'',innerHTML:'',style:{},classList:{add(){},remove(){}},addEventListener(){},appendChild(){},removeChild(){},getContext(){return null}});
  const els=new Map(); const s={console,document:{getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},createElement:element,body:element()},localStorage:{getItem(){return null},setItem(){},removeItem(){}},alert(){},setTimeout(){}};
  vm.createContext(s);
  const source=html.match(/<script>([\s\S]*?)<\/script>/)[1].replace('algorithmVersion: "mbti-score-', 'qualityQuotes: quotesByPole, algorithmVersion: "mbti-score-');
  vm.runInContext(source,s); return s;
}
export function evaluate() {
  const app=loadApp();
  return fs.readFileSync('tests/fixtures/quality_eval/targets.txt','utf8').trim().split(/\r?\n/).map(line=>{
    const [file,speaker,intended]=line.trim().split(/\s+/); const parsed=app.parseChatText(fs.readFileSync(`tests/fixtures/quality_eval/${file}.txt`,'utf8'),speaker);
    const result=app.scoreMBTI(parsed.messages.filter(m=>m.isTarget),app.calculateMetrics(parsed.messages));
    const axes=['axisEI','axisSN','axisTF','axisJP'].map(k=>result[k]);
    return {file,intended,result,axes};
  });
}
export function print(rows) {
  let correct=0, decided=0, holds=0, matches=0;
  for(const {file,intended,result,axes} of rows){
    console.log(`${file}: ${intended} → ${result.mbtiType}`);
    axes.forEach((a,i)=>{if(a.isLack)holds++;else {decided++;if(a.dominant===intended[i])correct++;} console.log(`  ${a.leftKey}/${a.rightKey}: ${a.isLack?'hold':a.dominant} (${a.confidence}%)`); for(const p of [a.leftKey,a.rightKey]) console.log(`    ${p}: ${result.qualityQuotes[p].map(q=>q.sentence).join(' | ') || '—'}`);});
    if(result.mbtiType===intended)matches++;
  }
  console.log(`agreement ${correct}/${decided}; holds ${holds}/24; type ${matches}/6`);
  return {correct,decided,holds,matches};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) print(evaluate());
