'use strict';
function toggleGameFullscreen() {
  const el = document.documentElement;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (!fsEl) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(el)).catch(() => {});
  } else {
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (ex) Promise.resolve(ex.call(document)).catch(() => {});
  }
}
document.getElementById('btn-menu-fullscreen')?.addEventListener('click', toggleGameFullscreen);
document.getElementById('btn-pause-fullscreen')?.addEventListener('click', toggleGameFullscreen);
if (typeof ResizeObserver !== 'undefined') {
  try { new ResizeObserver(() => handleResize()).observe(document.documentElement); } catch (e) {}
}

function finishInitialLoad() {
  handleResize();
  try {
    const qp = new URLSearchParams(window.location.search || '');
    if (qp.get('embed') === '1' || qp.get('gameonly') === '1') {
      document.getElementById('btn-menu-credit')?.classList.add('hidden');
    }
    if (qp.get('play') === '1') {
      const cid = qp.get('course') || 'docks';
      const course = MENU_REGISTRY.courses[cid] || MENU_REGISTRY.courses.docks;
      activeGameMode = cid === 'nring' ? 'timeattack' : 'drive';
      setTransmissionMode(qp.get('trans')==='mt');
      selectedMenuCourse = cid;
      menuActive = false;
      course.warp();
      syncHudVisibilityForMenu();
    }
  } catch (e) {}
  reportBootProgress(92, 'シェーダー事前コンパイル・最終チェック中...', 'コース・オーディオ・レンダラー準備完了', 'STEP 09/10');
  setLoadingState(100, '起動完了', `UMOU Racing ${GAME_VERSION}`, 'すべてのモジュールの初期化が完了しました', 'STEP 10/10');
  requestAnimationFrame((t) => {
    animate(t);
    hideLoadingScreen();
  });
}
if (document.readyState === 'complete') finishInitialLoad();
else window.addEventListener('load', finishInitialLoad);
