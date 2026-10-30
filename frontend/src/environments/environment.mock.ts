const useMock = true;
export const environment = {
  useMock,
  production: false,
  apiUrl: '/api',
  authMode: (useMock ? 'mock' : 'http') as 'mock' | 'http',
};
