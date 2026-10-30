const useMock = false;
export const environment = {
  useMock,
  production: true,
  apiUrl: '/api',
  authMode: (useMock ? 'mock' : 'http') as 'mock' | 'http',
};
