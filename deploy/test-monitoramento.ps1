# Teste local isolado: upstream simulado e credencial fictícia, sem acesso a produção.
$ErrorActionPreference = 'Stop'
$raizTeste = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$snippetTeste = Join-Path $PSScriptRoot 'health.caddy'
$configTeste = Join-Path $PSScriptRoot 'tests/Caddyfile'
$containersTeste = @()
$urlAnterior = $env:HEALTH_TEST_URL
$urlNegadaAnterior = $env:HEALTH_TEST_BLOCKED_URL
try {
    $hashTeste = (& podman run --rm caddy:2-alpine caddy hash-password --plaintext SenhaFicticiaTeste)
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar hash fictício.' }
    foreach ($casoTeste in @(
        @{ Nome = 'permitido'; Porta = 18085; IPs = 'private_ranges' },
        @{ Nome = 'negado'; Porta = 18087; IPs = '192.0.2.1' }
    )) {
        $nomeTeste = 'paroquia-health-teste-' + $casoTeste.Nome + '-' + [guid]::NewGuid().ToString('N')
        & podman run -d --name $nomeTeste -p "127.0.0.1:$($casoTeste.Porta):8085" `
            -e HEALTH_BASIC_USER=monitoramento -e "HEALTH_BASIC_HASH=$($hashTeste.Trim())" `
            -e "HEALTH_ALLOWED_IPS=$($casoTeste.IPs)" -e HEALTH_UPSTREAM=127.0.0.1:8086 `
            -v "${snippetTeste}:/etc/caddy/health.caddy:ro" `
            -v "${configTeste}:/etc/caddy/Caddyfile:ro" caddy:2-alpine | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar Caddy de teste.' }
        $containersTeste += $nomeTeste
    }
    # Espera limitada somente pela inicialização dos containers locais.
    Start-Sleep -Seconds 2
    $env:HEALTH_TEST_URL = 'http://127.0.0.1:18085'
    $env:HEALTH_TEST_BLOCKED_URL = 'http://127.0.0.1:18087'
    & (Join-Path $raizTeste 'backend/.venv/Scripts/python.exe') -m unittest discover -s (Join-Path $PSScriptRoot 'tests') -v
    if ($LASTEXITCODE -ne 0) { throw 'Teste de monitoramento falhou.' }
} finally {
    $env:HEALTH_TEST_URL = $urlAnterior
    $env:HEALTH_TEST_BLOCKED_URL = $urlNegadaAnterior
    foreach ($nomeTeste in $containersTeste) { & podman rm -f $nomeTeste | Out-Null }
}
