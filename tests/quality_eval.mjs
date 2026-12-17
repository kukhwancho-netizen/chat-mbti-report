import assert from 'node:assert/strict';
import { evaluate, print } from '../scripts/quality_eval.mjs';
const rows=evaluate(), summary=print(rows);
// v3 기준 실측: 결정된 축 19/20, 보류 4/24, 유형 3/6.
const baseline=['ESTJ','INF-','ENTP','--FJ','ISTP','I-FJ'];
assert(summary.correct/summary.decided >= 19/20);
assert(summary.matches >= 3);
for (let i=0;i<rows.length;i++) for(let j=0;j<4;j++) {
  const previous=baseline[i][j], axis=rows[i].axes[j];
  if(previous===rows[i].intended[j]) assert(axis.isLack || axis.dominant===previous, `${rows[i].file}: previously correct axis flipped`);
}
