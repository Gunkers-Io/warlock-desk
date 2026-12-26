import sys,base64,subprocess,time
from playwright.sync_api import sync_playwright
n=sys.argv[1];N=int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle'])
    g=b.new_page(viewport={'width':1600,'height':900});g.goto(f'http://localhost:8792/live.html?n={n}&w=1280');g.wait_for_function('window.done',timeout=170000)
    g.evaluate("()=>{document.querySelector('canvas').style.visibility='hidden';document.documentElement.style.background='transparent';document.body.style.background='transparent'}")
    g.screenshot(path=f'ui_{n}.png',omit_background=True)
    f=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-r','24','-i','-','-i',f'ui_{n}.png','-filter_complex','[1]scale=1280:720[u];[0][u]overlay,format=yuv420p','-c:v','libx264','-crf','17','-preset','veryfast',f'clip_{n}.mp4'],stdin=subprocess.PIPE)
    t=time.time()
    for i in range(N): f.stdin.write(base64.b64decode(g.evaluate('window.next()').split(',')[1]))
    f.stdin.close();f.wait();print(n,N,round(time.time()-t,1),'s');b.close()
