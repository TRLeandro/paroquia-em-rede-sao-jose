import { COR_PRIMARIA_PADRAO } from './instituicao.model';

const COR_HEX_RE = /^#[0-9A-Fa-f]{6}$/;

const VARS_TEMA_PRIMARIO = [
  '--navy',
  '--navy-h',
  '--navy-side',
  '--navy-50',
  '--navy-100',
  '--color-navy',
  '--color-navy-h',
  '--color-navy-side',
  '--color-navy-50',
  '--color-navy-100',
  '--mat-sys-primary',
  '--mat-sys-on-primary',
  '--mat-sys-primary-container',
  '--mat-sys-on-primary-container',
] as const;

function canalLinear(valor8Bit: number): number {
  const srgb = valor8Bit / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function corHexValida(cor: string): boolean {
  return COR_HEX_RE.test(cor.trim());
}

export function normalizarCorHex(cor: string): string | null {
  const limpa = cor.trim();
  return COR_HEX_RE.test(limpa) ? limpa.toUpperCase() : null;
}

/** Razão de contraste WCAG 2.1 contra branco (#FFFFFF). */
export function contrasteContraBranco(corHex: string): number | null {
  const normalizada = normalizarCorHex(corHex);
  if (!normalizada) return null;
  const r = canalLinear(Number.parseInt(normalizada.slice(1, 3), 16));
  const g = canalLinear(Number.parseInt(normalizada.slice(3, 5), 16));
  const b = canalLinear(Number.parseInt(normalizada.slice(5, 7), 16));
  const luminancia = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminancia + 0.05);
}

export function passaWcagAA(corHex: string): boolean {
  const razao = contrasteContraBranco(corHex);
  return razao !== null && razao >= 4.5;
}

export function formatarContraste(razao: number | null): string {
  if (razao === null) return '0,0:1';
  return `${razao.toFixed(1).replace('.', ',')}:1`;
}

export function limparTemaInstituicao(doc: Document = document): void {
  const root = doc.documentElement;
  for (const prop of VARS_TEMA_PRIMARIO) {
    root.style.removeProperty(prop);
  }
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', COR_PRIMARIA_PADRAO);
}

/**
 * Aplica overrides nas 3 camadas de CSS tokens (prototipo.css, styles.css e material-theme.scss)
 * quando uma cor primária válida e com contraste WCAG AA (>= 4.5:1) diferente do padrão estiver ativa.
 */
export function aplicarTemaInstituicao(corPrimaria: string, doc: Document = document): void {
  const cor = normalizarCorHex(corPrimaria);
  if (!cor || cor === COR_PRIMARIA_PADRAO || !passaWcagAA(cor)) {
    limparTemaInstituicao(doc);
    return;
  }

  const root = doc.documentElement;
  const hover = `color-mix(in srgb, ${cor} 80%, #000000)`;
  const side = `color-mix(in srgb, ${cor} 86%, #000000)`;
  const tint50 = `color-mix(in srgb, ${cor} 8%, #ffffff)`;
  const tint100 = `color-mix(in srgb, ${cor} 16%, #ffffff)`;

  root.style.setProperty('--navy', cor);
  root.style.setProperty('--navy-h', hover);
  root.style.setProperty('--navy-side', side);
  root.style.setProperty('--navy-50', tint50);
  root.style.setProperty('--navy-100', tint100);

  root.style.setProperty('--color-navy', cor);
  root.style.setProperty('--color-navy-h', hover);
  root.style.setProperty('--color-navy-side', side);
  root.style.setProperty('--color-navy-50', tint50);
  root.style.setProperty('--color-navy-100', tint100);

  root.style.setProperty('--mat-sys-primary', cor);
  root.style.setProperty('--mat-sys-on-primary', '#ffffff');
  root.style.setProperty('--mat-sys-primary-container', tint50);
  root.style.setProperty('--mat-sys-on-primary-container', cor);

  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', cor);
}
