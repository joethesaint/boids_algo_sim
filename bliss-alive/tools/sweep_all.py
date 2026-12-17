import asyncio, os, base64
from playwright.async_api import async_playwright
import pathlib; SITE=str(pathlib.Path(__file__).resolve().parents[1]); THREE=os.environ.get('THREE_DIR', 'node_modules/three')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await b.new_page(viewport={'width':800,'height':560}); logs=[]
    await pg.add_init_script('window.__test=true; window.__bootCount=16')
    pg.on('pageerror',lambda e: logs.append('ERR '+str(e)[:300]))
    pg.on('console',lambda m: logs.append(m.type+' '+m.text[:200]) if m.type=='error' else None)
    async def route(r):
      u=r.request.url
      if 'three@0.161.0/' in u: await r.fulfill(path=THREE+'/'+u.split('three@0.161.0/')[1], content_type='application/javascript')
      elif u.startswith('http://local/'):
        path=u[len('http://local/'):] or 'index.html'; await r.fulfill(path=os.path.join(SITE,path), content_type='text/html' if path.endswith('html') else 'application/octet-stream')
      else: await r.abort()
    await pg.route('**/*',route); await pg.goto('http://local/index.html')
    await pg.wait_for_function('window.__ready===true',timeout=180000)
    await pg.evaluate('window.__paused=true')
    for preset in ['bliss','autumn','meadow']:
      for tier in [0,1,2,3]:
        for view in ['photo','follow','pov']:
          r=await pg.evaluate('''([pr,t,v])=>{const D=window.__dbg; D.applyTier(t); D.applyPreset(pr); D.setView(v); if(v==='photo') D.placePhotograph();
            for(let k=0;k<6;k++) window.__tick(1/30);
            const c=document.querySelector("canvas"); const tc=document.createElement('canvas'); tc.width=200; tc.height=140; const x=tc.getContext('2d'); x.drawImage(c,0,0,200,140);
            const d=x.getImageData(0,0,200,140).data; let dark=0,white=0,s=0; for(let i=0;i<d.length;i+=4){const l=d[i]+d[i+1]+d[i+2]; if(l<15)dark++; if(l>750)white++; s+=l;} return [dark,white,Math.round(s/(d.length/4)/3)]}''',[preset,tier,view])
          print(preset,tier,view,r)
    print('\n'.join(logs[:20])); await b.close()
    if any(l.startswith('ERR') for l in logs): sys.exit(1)
import sys
try:
  asyncio.run(main())
except Exception as e:                      # fail loudly: a timeout is a failure, not a slow pass
  print('FAILED:', type(e).__name__, str(e).splitlines()[0]); sys.exit(1)
