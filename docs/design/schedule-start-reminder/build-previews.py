"""NoLate review-only SVG proposals. Reuses existing tokens and Ionicons font outlines.
No app source is modified. Run from any cwd with Python 3.
"""
from pathlib import Path
from html import escape
import json

OUT = Path(__file__).resolve().parent
ICONS = json.loads((OUT / 'ionicons-outline-paths.json').read_text())
THEMES = {
 'light': dict(page='#F2F2F7', card='#FFFFFF', ink='#000000', muted='#6E6E73', line='#E6E6EA', accent='#185ACC', cta='#246BFE', board='#F2F4F7'),
 'dark': dict(page='#101217', card='#242426', ink='#FFFFFF', muted='#AEAEB2', line='#3A3A3C', accent='#9FC8FF', cta='#246BFE', board='#282D34'),
}
class SVG:
 def __init__(self,w,h,theme='light',title='NoLate 일반 일정 알림 설계'):
  self.w,self.h,self.c=w,h,THEMES[theme]
  side=max(w,h)
  self.a=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{side}" height="{side}" viewBox="0 0 {side} {side}" role="img" aria-labelledby="title desc">',f'<title id="title">{escape(title)}</title><desc id="desc">경로가 없는 일정에만 표시하는 로컬 알림 검토안. 앱 구현 화면이 아닙니다.</desc>', '<style>text{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif} .semibold{font-weight:600}</style>']
  self.rect(0,0,side,side,self.c['board'])
  self.a.append(f'<g transform="translate({(side-w)/2} {(side-h)/2})">')
 def rect(self,x,y,w,h,fill,r=0,stroke=None):
  self.a.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"'+(f' stroke="{stroke}"' if stroke else '')+'/>')
 def text(self,x,y,s,size=15,color=None,weight=400,anchor='start'):
  self.a.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color or self.c["ink"]}" font-weight="{weight}" text-anchor="{anchor}">{escape(s)}</text>')
 def icon(self,name,x,y,size=18,color=None):
  self.a.append(f'<g transform="translate({x} {y}) scale({size/24})" fill="{color or self.c["muted"]}"><path d="{ICONS[name]}"/></g>')
 def line(self,x,y,w): self.rect(x,y,w,1,self.c['line'])
 def card(self,x,y,h): self.rect(x,y,370,h,self.c['card'],14)
 def row(self,x,y,label,value,selected=False):
  self.text(x+16,y+30,label,15,weight=500)
  self.text(x+332,y+30,value,15,self.c['accent'] if selected else self.c['muted'],600,'end')
  self.icon('chevron-forward-outline',x+340,y+16,16)
 def write(self,name):
  (OUT/name).write_text('\n'.join(self.a+['</g></svg>']))

def phone(s,x,y,variant='A',route=False,permission=False,picker=False,off=False):
 c=s.c
 s.rect(x,y,402,874,c['page'],28)
 s.text(x+25,y+39,'9:41',15,weight=600)
 s.icon('cellular-outline',x+302,y+19,17,c['ink']);s.icon('wifi-outline',x+326,y+19,17,c['ink']);s.icon('battery-full-outline',x+352,y+17,22,c['ink'])
 s.icon('pencil-outline',x+18,y+78,20,c['ink']);s.text(x+47,y+94,'새 일정',16,weight=600)
 s.icon('close-outline',x+356,y+78,22)
 bx=x+16; yy=y+124
 s.card(bx,yy,54);s.text(bx+16,yy+33,'공연 리허설' if route else '위클리 리포트 준비',16,weight=600)
 s.rect(bx+291,yy+23,6,6,'#2979FF',3);s.text(bx+303,yy+33,'개인',14,weight=500);s.icon('chevron-down-outline',bx+342,yy+18,16)
 yy+=70
 timeh=142 if not route and variant=='A' else 88
 if permission and not route and variant=='A':timeh+=66
 s.card(bx,yy,timeh)
 s.text(bx+16,yy+30,'12월 10일 (목)',16,weight=600);s.icon('chevron-down-outline',bx+335,yy+15,18)
 if route:
  s.text(bx+16,yy+62,'오후 2:10 출발',15,c['accent'],600);s.icon('arrow-forward-outline',bx+136,yy+47,18);s.text(bx+164,yy+62,'오후 3:00 시작',15,weight=600)
 else:
  s.text(bx+16,yy+62,'오후 3:00 시작',15,weight=600)
  if variant=='A':
   s.line(bx+16,yy+83,338);s.row(bx,yy+87,'일정 알림','없음' if off else '10분 전',not off)
   if permission:
    s.text(bx+16,yy+153,'이 기기에서 알림이 꺼져 있어요.',14,c['muted'])
    s.text(bx+16,yy+187,'설정 열기',15,c['accent'],600)
 yy+=timeh+16
 if not route and variant=='B':
  s.card(bx,yy,56);s.row(bx,yy+1,'일정 알림','10분 전',True);yy+=72
 if route:
  s.card(bx,yy,126);s.icon('navigate-outline',bx+16,yy+21,20,c['accent']);s.text(bx+48,yy+31,'서울역 → 예술의전당',15,weight=500);s.text(bx+48,yy+52,'자차',13,c['muted']);s.icon('chevron-forward-outline',bx+334,yy+25,18)
  s.line(bx+16,yy+68,338);s.text(bx+16,yy+103,'출발 알림',15,weight=600);s.text(bx+240,yy+103,'푸시 알림',14,c['muted']);s.icon('chevron-down-outline',bx+301,yy+87,16)
  s.rect(bx+325,yy+85,33,22,c['cta'],11);s.rect(bx+337,yy+87,18,18,'#FFFFFF',9)
  yy+=142
 else:
  s.card(bx,yy,58);s.icon('location-outline',bx+16,yy+19,20,c['accent']);s.text(bx+48,yy+36,'장소 추가',15,weight=500);s.icon('chevron-forward-outline',bx+334,yy+21,18);yy+=74
 s.card(bx,yy,96);s.text(bx+16,yy+27,'메모',14,c['muted']);s.text(bx+16,yy+60,'무대 왼쪽 입구에서 만나기' if route else '지난주 실적과 다음 주 계획 정리',15)
 yy+=112
 s.rect(bx,yy,370,50,c['cta'],14);s.text(x+201,yy+31,'일정 저장',16,'#FFFFFF',600,'middle')
 s.rect(x+138,y+850,126,5,c['ink'],2.5)
 if picker:
  # Static representation of the native selection sheet, not a running prototype.
  s.rect(x,y,402,874,'#000000',28);s.a[-1]=s.a[-1].replace('/>',' opacity="0.28"/>')
  sy=y+354;s.rect(x,sy,402,520,c['page'],24)
  s.rect(x+177,sy+9,48,4,c['muted'],2)
  s.text(x+24,sy+48,'일정 알림',18,weight=600);s.icon('close-outline',x+354,sy+27,24)
  labels=['없음','시작 시각','5분 전','10분 전','30분 전','1시간 전','1일 전']
  for i,label in enumerate(labels):
   ry=sy+70+i*52;s.text(x+24,ry+32,label,16,c['accent'] if i==3 else c['ink'],600 if i==3 else 400)
   if i==3:s.icon('checkmark-outline',x+350,ry+14,22,c['accent'])
   if i<6:s.line(x+24,ry+51,354)
  s.rect(x+138,y+850,126,5,c['ink'],2.5)

def heading(s,title,sub):
 s.text(40,44,title,24,weight=600);s.text(40,76,sub,15,s.c['muted'])

def main():
 for theme in ['light','dark']:
  s=SVG(950,1125,theme)
  heading(s,'경로 없는 일정 · 알림 위치 비교','앱 구현 전 검토안 · 현재 NoLate의 글꼴, 네 묶음, 14pt 모서리, 16pt 간격 유지')
  s.text(40,118,'A · 날짜·시간 안에 배치 (추천)',18,weight=600);s.text(510,118,'B · 별도 알림 묶음',18,weight=600)
  phone(s,40,142,'A');phone(s,510,142,'B')
  s.text(40,1050,'기존 네 묶음을 유지하고 시작 시각과 함께 확인해요.',14,s.c['muted'])
  s.text(510,1050,'알림이 눈에 띄지만 입력 묶음이 하나 늘어나요.',14,s.c['muted'])
  s.text(40,1090,'두 안 모두 경로가 없는 일정에서만 일반 알림을 표시합니다.',15,weight=500)
  s.write(f'layout-comparison-{theme}.svg')
  s=SVG(1400,1125,theme)
  heading(s,'경로 유무와 알림 상태','같은 일정에서 일반 알림과 출발 알림을 함께 활성화하지 않습니다.')
  for x,title,kind in [(40,'경로 있음 · 기존 출발 알림','route'),(500,'경로 없음 · 알림 시각 선택','picker'),(960,'경로 없음 · 알림 권한 꺼짐','permission')]:
   s.text(x,118,title,18,weight=600);phone(s,x,142,route=kind=='route',picker=kind=='picker',permission=kind=='permission')
  s.text(40,1050,'일정 알림은 숨기고 출발 알림만 보여요.',14,s.c['muted'])
  s.text(500,1050,'선택값은 초안에 반영하고 저장 후 예약해요.',14,s.c['muted'])
  s.text(960,1050,'선택값을 보존하고 기기 설정으로 연결해요.',14,s.c['muted'])
  s.text(40,1090,'경로를 저장하면 일반 알림 예약을 취소합니다. 임시 경로 조회 실패로는 전환하지 않습니다.',15,weight=500)
  s.write(f'route-and-settings-{theme}.svg')

if __name__=='__main__':main()
