import sys
from playwright.sync_api import sync_playwright
w,h=int(sys.argv[1]),int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle'])
    for k in sys.argv[3:]:
        g=b.new_page(viewport={'width':w,'height':h});g.on('console',lambda m:print(k,m.text[:500]) if m.type=='error' and '404' not in m.text else 0);g.on('pageerror',lambda e:print('ERR',e));u,_,q=k.partition('?');g.goto(f'http://localhost:8792/{u}.html?{q}');g.wait_for_function('window.done',timeout=170000);g.wait_for_timeout(500);g.screenshot(path=u+(q.replace('n=','_') if q else '')+'.png');g.close()
