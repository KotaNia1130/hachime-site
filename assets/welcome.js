/* Help is available on request; arriving visitors can start reading immediately. */
(() => {
  'use strict';
  let previousFocus;
  const dialog = document.createElement('dialog');
  dialog.id = 'welcomeDialog';
  dialog.className = 'welcome-dialog';
  dialog.setAttribute('aria-labelledby', 'welcomeTitle');
  dialog.innerHTML =
    '<button class="welcome-close" type="button" aria-label="關閉操作說明">×</button><h2 id="welcomeTitle">隨手翻翻這本筆記</h2><p>點選便條就能閱讀。想找特定內容，可以直接用上方分類；桌面也能拖曳、縮放。</p><p>進入文章後往下閱讀，或打開章節目錄。</p><div class="welcome-actions"><button type="button" id="welcomeStart">查看新手指南</button><button type="button" id="welcomeExplore">回到筆記桌面</button></div>';
  document.body.append(dialog);
  const close = () => dialog.close();
  dialog.querySelector('.welcome-close').addEventListener('click', close);
  dialog.querySelector('#welcomeExplore').addEventListener('click', close);
  dialog.querySelector('#welcomeStart').addEventListener('click', () => {
    previousFocus = null;
    close();
    document.querySelector('.top-nav [data-go="beginner"]').click();
  });
  dialog.addEventListener('close', () => {
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  });
  window.hachimeWelcome = {
    open() {
      if (dialog.open) return;
      previousFocus = document.activeElement;
      dialog.showModal();
    },
  };
})();
