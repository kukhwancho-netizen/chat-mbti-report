import json,datetime as D,collections
from zoneinfo import ZoneInfo
from lunar_python import Solar
Z=ZoneInfo('Asia/Seoul');U=D.timezone.utc;B=json.load(open('b.json'));E=json.load(open('e.json'))
L=lambda t:Solar.fromYmdHms(t.year,t.month,t.day,t.hour,t.minute,t.second).getLunar()
bad=collections.Counter();ex=[];n=alt=0;sk=collections.Counter();ld=lc=ls=0;gap=collections.Counter()
for b,e in zip(B['s'],E):
    w=D.datetime(*b[:5],tzinfo=Z);u=w.astimezone(U)
    if e is None: sk['엔진이 받지 않음']+=1;continue
    if u.astimezone(Z).replace(tzinfo=None)!=D.datetime(*b[:5]) or w.replace(fold=1).utcoffset()!=w.utcoffset(): sk['시계가 바뀐 때']+=1;continue
    ym=L((u+D.timedelta(hours=8)).replace(tzinfo=None));c=L((u+D.timedelta(seconds=round(b[5]*240))).replace(tzinfo=None)).getEightChar();c.setSect(1)
    r=[ym.getYearInGanZhiExact(),ym.getMonthInGanZhiExact(),c.getDay(),c.getTime()];n+=1
    d=''.join(k for k,x,y in zip('년월일시',r,e['p'].split()) if x!=y)
    if d: bad[d]+=1;alt+=' '.join(r) in e['a'];ex.append((b,' '.join(r),e['p']));continue
    y=ym.getEightChar().getYun(1 if b[6]=='M' else 0,2)
    ld+=y.isForward()!=(e['dir']=='forward');lc+=[x.getGanZhi() for x in y.getDaYun()][1:9]!=e['c']
    g=abs((D.date.fromisoformat(y.getStartSolar().toYmd())-D.date.fromisoformat(e['start'])).days);gap[g if g<=3 else '4+']+=1
print('여덟 글자',n,'건너뜀',dict(sk),'다름',dict(bad),'그중 후보로 알린 것',alt)
print('대운 방향 다름',ld,'대운 여덟 단계 다름',lc,'시작일 차이(일)',dict(gap))
for x in ex[:10]:print(x)
