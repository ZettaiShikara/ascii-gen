export async function mountAboutWindow(root: HTMLElement): Promise<void> {
  const info = (await window.asciiGen?.getAppInfo()) ?? {
    name: 'ASCII Gen',
    version: '2.8.5',
    electron: '35.x',
    chrome: '134.x',
    node: '22.x',
  };

  root.innerHTML = `
    <div style="
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: 24px;
      text-align: center;
      gap: 10px;
      background: #090c10;
      color: #e6edf3;
    ">
      <div style="
        font-family: 'JetBrains Mono', monospace;
        font-size: 20px;
        font-weight: 600;
        color: #a4ffd3;
        background: linear-gradient(135deg, rgba(57, 255, 158, 0.2), rgba(62, 232, 255, 0.08));
        border: 1px solid rgba(57, 255, 158, 0.4);
        padding: 10px 18px;
        border-radius: 12px;
        box-shadow: 0 0 28px rgba(57, 255, 158, 0.12), inset 0 1px rgba(255, 255, 255, 0.06);
      ">A/ ASCII Gen</div>

      <div style="font-size: 13px; color: #8b98a9;">
        Real-Time GPU 3D ASCII Art Generator
      </div>

      <div style="
        font-family: 'JetBrains Mono', monospace;
        font-size: 12px;
        color: #3ee8ff;
        margin-top: 2px;
      ">Version ${info.version}</div>

      <div style="
        width: 100%;
        max-width: 320px;
        margin-top: 8px;
        padding: 10px 12px;
        border-radius: 10px;
        background: #10151c;
        border: 1px solid #222c3a;
        font-family: 'JetBrains Mono', monospace;
        font-size: 11px;
        color: #8b98a9;
        display: flex;
        flex-direction: column;
        gap: 4px;
      ">
        <div>Author: ZettaiShikara</div>
        <div>Electron ${info.electron} · Chromium ${info.chrome}</div>
        <div>100% Offline GPU Shader Pipeline</div>
      </div>

      <button id="about-close-btn" type="button" class="btn primary" style="margin-top: 8px; min-width: 100px;">
        Close
      </button>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('#about-close-btn')?.addEventListener('click', () => {
    window.close();
  });
}
