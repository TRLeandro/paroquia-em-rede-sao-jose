import { Component, DestroyRef, inject, OnInit, output, signal } from '@angular/core';
import { DialogoComponent } from '../dialogo/dialogo';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
import { NotificacoesService } from '../../../core/notificacoes/notificacoes.service';

/** Pop-up do Admin: mostra o QR Code e fica conferindo até o WhatsApp conectar. */
@Component({
  selector: 'app-whatsapp-reconectar',
  imports: [DialogoComponent],
  template: `<app-dialogo
    title="Reconectar WhatsApp"
    [error]="erro()"
    width="420px"
    (closed)="fechado.emit()"
  >
    @if (conectado()) {
      <div class="note n-green" role="status">
        <span class="ic i-check"></span>
        <span>WhatsApp conectado. Os avisos voltaram a ser enviados.</span>
      </div>
    } @else if (qrcode()) {
      <p class="muted" style="margin: 0 0 12px">
        No celular do sistema, abra o WhatsApp, toque em <b>Aparelhos conectados</b> e depois em
        <b>Conectar um aparelho</b>. Aponte a câmera para o código abaixo.
      </p>
      <img
        [src]="qrcode()"
        alt="QR Code para conectar o WhatsApp"
        style="display: block; width: 260px; max-width: 100%; margin: 0 auto"
      />
      @if (codigo()) {
        <p class="muted" style="margin: 12px 0 0; text-align: center">
          Ou use o código de pareamento: <b class="num">{{ codigo() }}</b>
        </p>
      }
      <p class="muted" style="margin: 12px 0 0; text-align: center; font-size: 13px">
        O código expira em cerca de 1 minuto; um novo é gerado sozinho.
      </p>
    } @else if (!erro()) {
      <p class="muted">Gerando o QR Code…</p>
    }
    <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px">
      @if (!conectado()) {
        <button type="button" class="btn" (click)="gerar()">Gerar novo código</button>
      }
      <button type="button" class="btn btn-primary" (click)="fechado.emit()">Fechar</button>
    </div>
  </app-dialogo>`,
})
export class WhatsappReconectarComponent implements OnInit {
  private readonly api = inject(CALENDARIO_API);
  private readonly avisos = inject(NotificacoesService);
  readonly fechado = output<void>();
  readonly qrcode = signal('');
  readonly codigo = signal('');
  readonly erro = signal('');
  readonly conectado = signal(false);
  private conferencias = 0;

  constructor() {
    const conferir = setInterval(() => this.conferir(), 4000);
    inject(DestroyRef).onDestroy(() => clearInterval(conferir));
  }

  ngOnInit() {
    this.gerar();
  }

  gerar() {
    this.erro.set('');
    this.conferencias = 0;
    this.api.whatsappReconectar().subscribe({
      next: (r) => {
        this.avisos.whatsapp.set(r);
        this.conectado.set(r.conectado);
        this.qrcode.set(r.qrcode);
        this.codigo.set(r.codigo);
      },
      error: () =>
        this.erro.set(
          'Não foi possível falar com o servidor do WhatsApp. Tente de novo em instantes.',
        ),
    });
  }

  private conferir() {
    if (this.conectado() || !this.qrcode()) return;
    this.api.whatsappStatus(true).subscribe({
      next: (s) => {
        this.avisos.whatsapp.set(s);
        this.conectado.set(s.conectado);
        // O QR Code da Evolution expira; renova a cada ~40 segundos.
        if (!s.conectado && ++this.conferencias >= 10) this.gerar();
      },
      error: () => undefined,
    });
  }
}
