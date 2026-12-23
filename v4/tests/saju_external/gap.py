import json,datetime as D
from zoneinfo import ZoneInfo
from lunar_python import Solar
Z=ZoneInfo('Asia/Seoul');U=D.timezone.utc;B=json.load(open('b.json'));E=json.load(open('e.json'))
yr=mx=n=0;big=[]
for b,e in zip(B['s'],E):
    u=D.datetime(*b[:5],tzinfo=Z).astimezone(U)
    if not e or u.astimezone(Z).replace(tzinfo=None)!=D.datetime(*b[:5]): continue
    t=(u+D.timedelta(hours=8)).replace(tzinfo=None);y=Solar.fromYmdHms(t.year,t.month,t.day,t.hour,t.minute,0).getLunar().getEightChar().getYun(1 if b[6]=='M' else 0,2)
    a=D.date.fromisoformat(y.getStartSolar().toYmd());c=D.date.fromisoformat(e['start']);g=(c-a).days;n+=1
    yr+=a.year!=c.year;mx=max(mx,abs(g))
    if abs(g)>=4: big.append((b,y.getStartYear(),y.getStartMonth(),y.getStartDay(),str(a),str(c),g))
print('건',n,'최대 차이',mx,'시작 해가 다른 것',yr);[print(x) for x in big]
