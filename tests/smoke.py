"""Run with Playwright for Python and Chromium. No external network needed."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
overhead = os.environ.get('NO_WEBGL') == '1'
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--disable-webgl'] if overhead else ['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page = browser.new_page(locale='ja-JP')
    errors = []
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.route('https://**',lambda route: route.abort())
    page.goto((ROOT/'index.html').as_uri(),timeout=90000)
    page.wait_for_selector('#evEnter')
    assert page.evaluate("!!renderer.overhead") == overhead
    assert page.evaluate("[-1.29,0,59.999,65.75].map(formatHudClock)") == ['0:00.00','0:00.00','1:00.00','1:05.75']
    results=page.evaluate("""()=>{runAllPhysicsTests();return [...document.querySelector('#verify-results').children].map(x=>x.textContent)}""")
    print('Physics & audio',sum(r.endswith('PASS') for r in results),'/',len(results),flush=True)
    assert len(results)==29 and all(r.endswith('PASS') for r in results),[r for r in results if not r.endswith('PASS')]
    # CPU-only smoke run. Rendering is separately checked in a real WebGL viewport.
    if not overhead:
        page.evaluate("()=>{renderer.render=()=>{};renderer.compile=()=>{}}")
    page.evaluate("applyPowerMode('ultra',true)")
    def click(selector):
        page.eval_on_selector(selector,'b=>b.click()')
    click('#evEnter')
    for car in page.eval_on_selector_all('#evCar option','items=>items.map(e=>e.value)'):
        page.select_option('#evCar',car)
        assert page.evaluate("CAR_PARAMS.carId")==car
    page.select_option('#evCar','r33')
    page.select_option('#evClub','1')
    page.select_option('#evTime','rain')
    click('#evStart')
    page.wait_for_function("racePhase==='intro'", timeout=90000)
    assert page.evaluate('wetRoad && liveSetup.massKg===1444 && nringAiCars.filter(a=>a.active).length===5')
    page.evaluate("""()=>{for(let j=0;j<900;j++){
      for(let i=0;i<8;i++){stepPhysics(FIXED_DT);stepNringAiPhysics(FIXED_DT)}
      stepNringAi(1/30);updateNringRaceAndSpectate(1/30);
    }}""")
    assert page.evaluate("racePhase==='racing' && nringAiCars.every(a=>Number.isFinite(a.idxFloat)&&a.raceProg>0)")
    page.keyboard.press('r')
    assert page.evaluate("racePhase==='intro' && nringAiCount===5")
    page.evaluate("openMainMenu()")
    assert page.evaluate('!trackEdition && !wetRoad && !nringRaceMode')
    print('Garage, AI, race launch, restart and return passed',flush=True)
    for mode,route in [(1,'shuto'),(1,'touge'),(2,'corkscrew'),(3,'circuit'),(1,'docks'),(2,'nring')]:
        click(f'[data-ev="{mode}"]')
        if page.evaluate("!document.getElementById('evHome').hidden"):
            click('#evEnter')
        page.select_option('#evRoute',route)
        click('#evStart')
        page.wait_for_function("id=>activeWorld===id && !menuActive && document.getElementById('loading-screen').classList.contains('hidden')",arg=route,timeout=90000)
        if overhead:
            page.keyboard.press('c')
            page.wait_for_function("document.querySelector('#btn-top-cam-label').textContent.startsWith('2D')")
            page.wait_for_timeout(180)
        page.keyboard.down('w')
        v=page.evaluate("""()=>{for(let i=0;i<600;i++)stepPhysics(FIXED_DT);return Math.hypot(state.vx,state.vz)}""")
        page.keyboard.up('w')
        print(route,round(v*3.6,1),'km/h',flush=True)
        assert v>0.5 and v<120
        page.keyboard.press('Escape')
        assert page.evaluate('pauseActive')
        click('#btn-open-menu')
        assert page.evaluate("menuActive && !pauseActive && !document.getElementById('evHome').hidden")
    assert not errors,errors[:8]
    browser.close()
