// Build do Cloudflare Pages: o frontend chama a API na VM do Azure (outro domínio, com CORS).
// Usado por: npm run build:cloudflare (aceita API_URL no ambiente; padrão: api.paroquiaemrede.com.br).
declare const __CLOUDFLARE_API_URL__: string | undefined;

const useMock = false;
const apiUrl =
  typeof __CLOUDFLARE_API_URL__ === 'string' && __CLOUDFLARE_API_URL__.length > 0
    ? __CLOUDFLARE_API_URL__
    : 'https://api.paroquiaemrede.com.br/api';

export const environment = {
  useMock,
  production: true,
  apiUrl,
  authMode: (useMock ? 'mock' : 'http') as 'mock' | 'http',
};
