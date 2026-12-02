import { afterEach, describe, expect, it } from 'vitest';
import {
  aplicarTemaInstituicao,
  contrasteContraBranco,
  corHexValida,
  formatarContraste,
  limparTemaInstituicao,
  normalizarCorHex,
  passaWcagAA,
} from './tema-instituicao';
import { COR_PRIMARIA_PADRAO, PALETAS_INSTITUCIONAIS } from './instituicao.model';

describe('tema-instituicao', () => {
  afterEach(() => {
    limparTemaInstituicao(document);
  });

  it('valida e normaliza códigos hexadecimais #RRGGBB', () => {
    expect(corHexValida('#1b4332')).toBe(true);
    expect(corHexValida('1b4332')).toBe(false);
    expect(corHexValida('#fff')).toBe(false);
    expect(normalizarCorHex(' #1b4332 ')).toBe('#1B4332');
    expect(normalizarCorHex('invalida')).toBeNull();
  });

  it('calcula contraste WCAG 2.1 contra branco e valida todas as paletas curadas (>= 4.5:1)', () => {
    for (const paleta of PALETAS_INSTITUCIONAIS) {
      const razao = contrasteContraBranco(paleta.cor);
      expect(razao).not.toBeNull();
      expect(razao!).toBeGreaterThanOrEqual(4.5);
      expect(passaWcagAA(paleta.cor)).toBe(true);
    }

    expect(passaWcagAA('#FFFFFF')).toBe(false);
    expect(passaWcagAA('#888888')).toBe(false);
    expect(passaWcagAA('#3B82F6')).toBe(false);
    expect(formatarContraste(null)).toBe('0,0:1');
    expect(formatarContraste(12.34)).toBe('12,3:1');
  });

  it('aplica overrides nas 3 camadas de CSS tokens para cor válida diferente do padrão', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', COR_PRIMARIA_PADRAO);
    document.head.appendChild(meta);

    try {
      aplicarTemaInstituicao('#1b4332', document);
      const style = document.documentElement.style;
      expect(style.getPropertyValue('--navy')).toBe('#1B4332');
      expect(style.getPropertyValue('--navy-h')).toContain('#1B4332');
      expect(style.getPropertyValue('--navy-side')).toContain('#1B4332');
      expect(style.getPropertyValue('--navy-50')).toContain('#1B4332');
      expect(style.getPropertyValue('--navy-100')).toContain('#1B4332');
      expect(style.getPropertyValue('--color-navy')).toBe('#1B4332');
      expect(style.getPropertyValue('--color-navy-h')).toContain('#1B4332');
      expect(style.getPropertyValue('--mat-sys-primary')).toBe('#1B4332');
      expect(style.getPropertyValue('--mat-sys-on-primary')).toBe('#ffffff');
      expect(style.getPropertyValue('--mat-sys-on-primary-container')).toBe('#1B4332');
      expect(meta.getAttribute('content')).toBe('#1B4332');

      // Ao voltar ao padrão ou informar cor sem contraste AA, remove os overrides
      aplicarTemaInstituicao(COR_PRIMARIA_PADRAO, document);
      expect(style.getPropertyValue('--navy')).toBe('');
      expect(style.getPropertyValue('--color-navy')).toBe('');
      expect(style.getPropertyValue('--mat-sys-primary')).toBe('');
      expect(meta.getAttribute('content')).toBe(COR_PRIMARIA_PADRAO);

      aplicarTemaInstituicao('#1B4332', document);
      aplicarTemaInstituicao('#AAAAAA', document);
      expect(style.getPropertyValue('--navy')).toBe('');
    } finally {
      meta.remove();
    }
  });
});
