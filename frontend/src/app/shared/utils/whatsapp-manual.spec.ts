import { copiarTextoAreaTransferencia, urlWhatsappSegura } from './whatsapp-manual';

describe('whatsapp-manual utils', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  describe('urlWhatsappSegura', () => {
    it('aceita URL https://wa.me válida', () => {
      const url = 'https://wa.me/5563900000101?text=Ola%20mundo';
      expect(urlWhatsappSegura(url)).toBe(url);
    });

    it.each([
      undefined,
      null,
      '',
      'javascript:alert(1)',
      'http://wa.me/5563900000101?text=oi',
      'https://wa.me:8443/5563900000101?text=oi',
      'https://user:pass@wa.me/5563900000101?text=oi',
      'https://evil.test/5563900000101',
      'https://wa.me.evil.test/5563900000101',
      'nao-e-url',
    ])('rejeita URL inválida ou insegura: %s', (invalida) => {
      expect(urlWhatsappSegura(invalida)).toBeNull();
    });
  });

  describe('copiarTextoAreaTransferencia', () => {
    it('anexa o textarea dentro do dialog[open] no fallback quando há diálogo modal aberto', async () => {
      const dialog = document.createElement('dialog');
      dialog.setAttribute('open', '');
      document.body.appendChild(dialog);

      let paiDoTextarea: Node | null = null;
      const originalExecCommand = document.execCommand;
      const originalSecure = Object.getOwnPropertyDescriptor(window, 'isSecureContext');
      document.execCommand = vi.fn(() => {
        paiDoTextarea = document.querySelector('textarea')?.parentNode ?? null;
        return true;
      });
      Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });

      try {
        const ok = await copiarTextoAreaTransferencia('https://exemplo.test/l/tok');
        expect(ok).toBe(true);
        expect(paiDoTextarea).toBe(dialog);
        expect(dialog.querySelector('textarea')).toBeNull();
      } finally {
        if (originalSecure) Object.defineProperty(window, 'isSecureContext', originalSecure);
        else delete (window as { isSecureContext?: boolean }).isSecureContext;
        document.execCommand = originalExecCommand;
      }
    });

    it('anexa o textarea no document.body quando não há dialog[open]', async () => {
      let paiDoTextarea: Node | null = null;
      const originalExecCommand = document.execCommand;
      const originalSecure = Object.getOwnPropertyDescriptor(window, 'isSecureContext');
      document.execCommand = vi.fn(() => {
        paiDoTextarea = document.querySelector('textarea')?.parentNode ?? null;
        return true;
      });
      Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });

      try {
        const ok = await copiarTextoAreaTransferencia('texto-teste');
        expect(ok).toBe(true);
        expect(paiDoTextarea).toBe(document.body);
        expect(document.body.querySelector('textarea')).toBeNull();
      } finally {
        if (originalSecure) Object.defineProperty(window, 'isSecureContext', originalSecure);
        else delete (window as { isSecureContext?: boolean }).isSecureContext;
        document.execCommand = originalExecCommand;
      }
    });
  });
});
