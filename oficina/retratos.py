import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    g=await b.new_page(viewport={'width':600,'height':600}); g.on('pageerror',lambda e:print('ERRO',e))
    for k in('amancio','zulmira','nico','bento','nena','lauro'):
      await g.set_content('<body style="margin:0"></body>'); await g.add_script_tag(path='retratos.js')
      await g.evaluate("k=>{document.body.innerHTML=pinta(QUEM[k])}",k); await g.screenshot(path=f'/tmp/{k}.png')
      Image.open(f'/tmp/{k}.png').convert('RGB').resize((480,480),3).save(f'../jogo/img/{k}.jpg',quality=84)
    await b.close()
asyncio.run(m())
c=Image.new('RGB',(2880,600))
for i,k in enumerate(('amancio','zulmira','nico','bento','nena','lauro')):
  im=Image.open(f'../jogo/img/{k}.jpg');c.paste(im,(i*480,0));c.paste(im.resize((90,90)),(i*480+190,495))
c.save('/tmp/todos.png')
