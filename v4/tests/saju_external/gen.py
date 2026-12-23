import random,json,datetime as D
from korean_lunar_calendar import KoreanLunarCalendar as K
random.seed(20261223);S=[];d=D.date(1950,1,2)
def add(t):S.append([t.year,t.month,t.day,t.hour,t.minute,random.choice([126.98,129.08,126.53,128.59]),random.choice('MF')])
while d<=D.date(2020,12,30):           # 받는 날 하루도 빠짐없이, 시각은 무작위
    add(D.datetime(d.year,d.month,d.day,random.randrange(24),random.randrange(60)));d+=D.timedelta(days=1)
for i in range(8000):                  # 어려운 때: 밤 11시·자정 언저리, 절입 언저리
    y=random.randrange(1950,2021);m=random.randrange(1,13)
    add(D.datetime(y,m,random.randrange(2,28),random.choice([22,23,0,1]),random.randrange(60)) if i%2 else D.datetime(y,m,random.randrange(3,10),random.randrange(24),random.randrange(60)))
Lp=[];d=D.date(1950,1,1)
while d<=D.date(2020,12,31):
    k=K();k.setSolarDate(d.year,d.month,d.day);Lp.append([k.lunarYear,k.lunarMonth,k.lunarDay,bool(k.isIntercalation),d.isoformat()]);d+=D.timedelta(days=1)
json.dump({'s':S,'l':Lp},open('b.json','w'));print(len(S),len(Lp))
