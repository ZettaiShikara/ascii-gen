export type ToastKind = 'info' | 'success' | 'error';

export class ToastManager {
  private readonly stack: HTMLElement;

  constructor(parent: HTMLElement) {
    this.stack = document.createElement('div');
    this.stack.className = 'toast-stack';
    parent.appendChild(this.stack);
  }

  public show(message: string, kind: ToastKind = 'info', durationMs = 2600): void {
    const item = document.createElement('div');
    item.className = `toast-item ${kind}`;
    item.textContent = message;
    this.stack.appendChild(item);

    requestAnimationFrame(() => {
      item.classList.add('visible');
    });

    window.setTimeout(() => {
      item.classList.remove('visible');
      window.setTimeout(() => item.remove(), 220);
    }, durationMs);
  }

  public dispose(): void {
    this.stack.remove();
  }
}
