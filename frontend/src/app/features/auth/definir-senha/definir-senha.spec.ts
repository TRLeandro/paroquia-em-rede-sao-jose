import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { deferred } from '../../../../testing/helpers';
import { routes } from '../../../app.routes';
import { DefinirSenhaComponent } from './definir-senha';

let auth: { definirSenha: ReturnType<typeof vi.fn> };
beforeEach(() => {
  auth = { definirSenha: vi.fn(() => of({ detail: 'Senha definida com sucesso.' })) };
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), { provide: AuthService, useValue: auth }],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
});

async function screen(url = '/definir-senha?uid=MQ&token=token-do-email') {
  const harness = await RouterTestingHarness.create();
  const component = await harness.navigateByUrl(url, DefinirSenhaComponent);
  return { harness, component };
}

it.each(['/definir-senha', '/definir-senha?uid=MQ', '/definir-senha?token=incompleto'])(
  'link incompleto %s não permite envio e oferece recuperação',
  async (url) => {
    const { harness, component } = await screen(url);
    component.submit();
    expect(auth.definirSenha).not.toHaveBeenCalled();
    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('[role=alert]')?.textContent).toContain(
      'Link incompleto',
    );
    expect(harness.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe(
      '/recuperar-senha',
    );
  },
);

it('rota pública valida obrigatórios e confirmação antes de enviar', async () => {
  const { harness, component } = await screen();
  component.submit();
  harness.detectChanges();
  expect(
    harness.routeNativeElement?.querySelector('#new-password')?.getAttribute('aria-describedby'),
  ).toBe('password-error');
  component.form.setValue({ password: 'Nova-Senha-Forte', confirmation: 'Outra-Senha' });
  component.submit();
  harness.detectChanges();
  expect(auth.definirSenha).not.toHaveBeenCalled();
  expect(harness.routeNativeElement?.textContent).toContain('As senhas não coincidem');
});

it('preserva senha exata, impede envio duplicado e confirma sem autenticar', async () => {
  const pending = deferred<{ detail: string }>();
  auth.definirSenha.mockReturnValue(pending);
  const { harness, component } = await screen();
  component.form.setValue({ password: ' senha com espaços ', confirmation: ' senha com espaços ' });
  component.submit();
  component.submit();
  harness.detectChanges();
  expect(auth.definirSenha).toHaveBeenCalledExactlyOnceWith({
    uid: 'MQ',
    token: 'token-do-email',
    password: ' senha com espaços ',
  });
  expect(
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled,
  ).toBe(true);
  pending.next({ detail: 'ok' });
  pending.complete();
  harness.detectChanges();
  expect(harness.routeNativeElement?.querySelector('[role=status]')?.textContent).toContain(
    'Senha definida com sucesso',
  );
  expect(component.form.getRawValue()).toEqual({ password: '', confirmation: '' });
  component.submit();
  expect(auth.definirSenha).toHaveBeenCalledOnce();
});

it.each([
  [{ detail: 'Link inválido ou expirado.' }, 'Link inválido ou expirado.'],
  [
    { password: ['Senha muito curta.', 'Senha muito comum.'] },
    'Senha muito curta. Senha muito comum.',
  ],
  [null, 'Não foi possível definir a senha'],
])('exibe erro do servidor e permite corrigir/repetir', async (body, message) => {
  auth.definirSenha.mockReturnValue(
    throwError(() => new HttpErrorResponse({ status: body ? 400 : 0, error: body })),
  );
  const { harness, component } = await screen();
  component.form.setValue({ password: 'senha', confirmation: 'senha' });
  component.submit();
  harness.detectChanges();
  expect(harness.routeNativeElement?.querySelector('[role=alert]')?.textContent).toContain(message);
  expect(component.loading()).toBe(false);
  auth.definirSenha.mockReturnValue(of({ detail: 'ok' }));
  component.submit();
  expect(component.saved()).toBe(true);
});
