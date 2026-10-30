// Build do Cloudflare Pages: o frontend chama a API na VM do Azure (outro domínio, com CORS).
// Usado por: ng build --configuration production,cloudflare
const useMock = false;
export const environment = {
  useMock,
  production: true,
  apiUrl: 'https://api.paroquiaemrede.com.br/api',
  authMode: (useMock ? 'mock' : 'http') as 'mock' | 'http',
};
