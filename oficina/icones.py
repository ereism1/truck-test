"""Gera ícones do site, do iPhone e do Android a partir da carta e do pala."""
import asyncio,os,sys
from playwright.async_api import async_playwright
from PIL import Image,ImageDraw
AQUI=os.path.dirname(os.path.abspath(__file__));OUT=sys.argv[1];AND=sys.argv[2] if len(sys.argv)>2 else ''
CARTAS='<img class="a" src="../jogo/img/c/1P.webp" style="width:{w}px;transform:rotate(15deg);margin-left:{d}px"><img class="a" src="../jogo/img/c/1E.webp" style="width:{w}px;transform:rotate(-9deg);margin-left:-{d}px">'
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--allow-file-access-from-files'])
    g=await b.new_page(viewport={'width':1024,'height':1024});await g.goto('file://'+AQUI+'/icone.html')
    async def foto(nome,w,fundo=True,cartas=True):
      await g.evaluate("([h,f])=>{document.getElementById('c').innerHTML=h;document.getElementById('f').hidden=!f;document.getElementById('f').style.display=f?'':'none'}",[CARTAS.format(w=w,d=int(w*.17)) if cartas else '',fundo]);await g.wait_for_timeout(400);await g.screenshot(path=f'/tmp/{nome}.png',omit_background=True)
    await foto('cheio',455);await foto('masc',385);await foto('frente',280,fundo=False);await foto('fundo',0,cartas=False);await b.close()
asyncio.run(m())
op=lambda n:Image.open(f'/tmp/{n}.png').convert('RGBA')
def redondo(im,raio):
  t=im.width;m=Image.new('L',(t*2,t*2),0);ImageDraw.Draw(m).rounded_rectangle((0,0,t*2-1,t*2-1),int(raio*t*2),fill=255);o=im.copy();o.putalpha(m.resize((t,t),Image.LANCZOS));return o
cheio,masc,frente,fundo=map(op,('cheio','masc','frente','fundo'));R=Image.LANCZOS
os.makedirs(OUT,exist_ok=True)
for t in(192,512): redondo(cheio,.2).resize((t,t),R).save(f'{OUT}/icone-{t}.png');masc.convert('RGB').resize((t,t),R).save(f'{OUT}/mascara-{t}.png')
cheio.convert('RGB').resize((180,180),R).save(f'{OUT}/apple-touch-icon.png');redondo(cheio,.2).resize((48,48),R).save(f'{OUT}/favicon.png');cheio.convert('RGB').resize((512,512),R).save(f'../loja/icone-512.png')
if AND:
  for d,k in(('mdpi',1),('hdpi',1.5),('xhdpi',2),('xxhdpi',3),('xxxhdpi',4)):
    q=f'{AND}/mipmap-{d}';os.makedirs(q,exist_ok=True);n=int(48*k);a=int(108*k)
    redondo(cheio,.2).resize((n,n),R).save(f'{q}/ic_launcher.png');redondo(masc,.5).resize((n,n),R).save(f'{q}/ic_launcher_round.png')
    frente.resize((a,a),R).save(f'{q}/ic_launcher_foreground.png');fundo.convert('RGB').resize((a,a),R).save(f'{q}/ic_launcher_background.png')
IOS=os.path.join(AQUI,'../ios/App/App/Assets.xcassets')
if os.path.isdir(IOS):
  cheio.convert('RGB').save(f'{IOS}/AppIcon.appiconset/AppIcon-512@2x.png')
  t=Image.new('RGB',(2732,2732),(44,22,16));i=redondo(cheio,.2).resize((620,620),R);t.paste(i,(1056,1056),i)
  for f in('','-1','-2'): t.save(f'{IOS}/Splash.imageset/splash-2732x2732{f}.png')
