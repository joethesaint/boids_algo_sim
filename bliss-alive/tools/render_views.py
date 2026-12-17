import asyncio, os, base64, sys
from playwright.async_api import async_playwright
import pathlib; SITE=str(pathlib.Path(__file__).resolve().parents[1]); THREE=os.environ.get('THREE_DIR', 'node_modules/three'); TAG=sys.argv[1]; OUT=sys.argv[2]
VIEWS=[('bliss','photo',0),('autumn','photo',0),('meadow','photo',0),('bliss','follow',45),('meadow','follow',45),('autumn','follow',45),('bliss','pov',45),('meadow','pov',45)]
if len(sys.argv)>3: VIEWS=[tuple(x.split(':')[:2])+(int(x.split(':')[2]),) for x in sys.argv[3:]]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await b.new_page(viewport={'width':1000,'height':700}); logs=[]
    await pg.add_init_script('window.__test=true; window.__bootCount=16'); pg.on('pageerror',lambda e: logs.append('ERR '+str(e)[:300]))
    async def route(r):
      u=r.request.url
      if 'three@0.161.0/' in u: await r.fulfill(path=THREE+'/'+u.split('three@0.161.0/')[1], content_type='application/javascript')
      elif u.startswith('http://local/'):
        path=u[len('http://local/'):] or 'index.html'; await r.fulfill(path=os.path.join(SITE,path), content_type='text/html' if path.endswith('html') else 'application/octet-stream')
      else: await r.abort()
    await pg.route('**/*',route); await pg.goto('http://local/index.html')
    await pg.wait_for_function('window.__ready===true',timeout=180000)
    await pg.evaluate('window.__paused=true; window.__dbg.applyTier(3)')

    for pr,v,n in VIEWS:
      d=await pg.evaluate('''([pr,v,n])=>{const D=window.__dbg; D.applyPreset(pr); D.setView(v); window.__norender=true; for(let k=0;k<n;k++) window.__tick(1/30); window.__norender=false; D.bake(); for(let k=0;k<3;k++) window.__tick(1/30); return document.querySelector("canvas").toDataURL("image/jpeg",0.85)}''',[pr,v,n])
      open(f'{OUT}/{TAG}_{pr}_{v}.jpg','wb').write(base64.b64decode(d.split(',')[1])); print(pr,v,flush=True)
    print('\n'.join(logs)); await b.close()
# Clear old renders before anything else: a failed run must never leave a previous image that looks like a result.
import shutil; shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
try:
  asyncio.run(main())
except Exception as e:                      # fail loudly: a timeout is a failure, not a slow pass
  print('FAILED:', type(e).__name__, str(e).splitlines()[0]); sys.exit(1)
