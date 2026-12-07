<#
.SYNOPSIS
    Auxiliar de captura Wireshark/tshark para a Camada 2 (CDN Edge — Cap. 4).
    Responsável: Rodrigo Andrade (branch rodrigo)

.DESCRIPTION
    Grava capturas no padrão obrigatório do Grupo 04:
      - Exp. 4.1: capturas/DD-2627-Proj-Grp04-Cap04-01.pcapng
      - Exp. 4.2: capturas/DD-2627-Proj-Grp04-Cap04-02.pcapng

    Em Windows com Docker Desktop, o tráfego para http://127.0.0.1:8080 circula
    pela interface Npcap Loopback ("Adapter for loopback traffic capture").

.EXAMPLE
    # 1) Listar interfaces disponíveis no tshark
    .\scripts\edge\captura_tshark.ps1 -ListInterfaces

.EXAMPLE
    # 2) Capturar tráfego da Exp. 4.1 durante 60 segundos (ou parar com Ctrl+C)
    .\scripts\edge\captura_tshark.ps1 -Exp 4.1 -DurationSeconds 60

.EXAMPLE
    # 3) Inspecionar cabeçalhos HTTP gravados na captura da Exp. 4.1
    .\scripts\edge\captura_tshark.ps1 -Exp 4.1 -Inspect
#>

param(
    [ValidateSet("4.1", "4.2")]
    [string]$Exp = "4.1",

    [string]$Interface = "",

    [int]$DurationSeconds = 0,

    [int]$EdgePort = 8080,

    [switch]$ListInterfaces,

    [switch]$Inspect
)

$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$CapturasDir = Join-Path $RepoRoot "capturas"
if (-not (Test-Path $CapturasDir)) {
    New-Item -ItemType Directory -Path $CapturasDir | Out-Null
}

$FileName = if ($Exp -eq "4.1") {
    "DD-2627-Proj-Grp04-Cap04-01.pcapng"
} else {
    "DD-2627-Proj-Grp04-Cap04-02.pcapng"
}
$OutputFile = Join-Path $CapturasDir $FileName

if (-not (Get-Command tshark -ErrorAction SilentlyContinue)) {
    Write-Error "tshark não encontrado no PATH. Instala o Wireshark e adiciona a pasta ao PATH."
}

if ($ListInterfaces) {
    Write-Host "=== Interfaces disponíveis no tshark ===" -ForegroundColor Cyan
    & tshark -D
    exit 0
}

if ($Inspect) {
    if (-not (Test-Path $OutputFile)) {
        Write-Error "Ficheiro não encontrado: $OutputFile"
    }
    Write-Host "=== Resumo HTTP de $FileName ===" -ForegroundColor Cyan
    & tshark -r $OutputFile -Y "http" -T fields `
        -e frame.number `
        -e frame.time_relative `
        -e ip.src `
        -e tcp.dstport `
        -e http.request.method `
        -e http.request.uri `
        -e http.response.code `
        -e http.header.X-Edge-Node `
        -e http.header.X-Cache-Status `
        -e http.header.X-App-Node `
        -e http.set_cookie `
        -E header=y -E separator="|"
    exit 0
}

# Detetar interface Npcap Loopback automaticamente se não for indicada
if ([string]::IsNullOrWhiteSpace($Interface)) {
    $ifLines = & tshark -D
    $loopLine = $ifLines | Where-Object { $_ -match "loopback" } | Select-Object -First 1
    if ($loopLine -match "^(\d+)\.") {
        $Interface = $Matches[1]
        Write-Host "Interface detetada automaticamente: $loopLine" -ForegroundColor Green
    } else {
        Write-Warning "Não foi possível detetar a interface Loopback automaticamente. Corre com -ListInterfaces e indica -Interface <num>."
        & tshark -D
        exit 1
    }
}

# Filtro BPF: tráfego HTTP do proxy edge (8080) e dos stubs locais (8001/8002)
$BpfFilter = "tcp port $EdgePort or tcp port 8001 or tcp port 8002"

$tsharkArgs = @(
    "-i", $Interface,
    "-f", $BpfFilter,
    "-w", $OutputFile
)

if ($DurationSeconds -gt 0) {
    $tsharkArgs += @("-a", "duration:$DurationSeconds")
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Captura Camada 2 (Exp. $Exp)"
Write-Host " Ficheiro : $OutputFile"
Write-Host " Interface: $Interface"
Write-Host " Filtro   : $BpfFilter"
if ($DurationSeconds -gt 0) {
    Write-Host " Duração  : $DurationSeconds segundos"
} else {
    Write-Host " Parar    : Ctrl+C após terminar o script da experiência"
}
Write-Host "============================================================" -ForegroundColor Cyan

& tshark @tsharkArgs
Write-Host "Captura concluída: $OutputFile" -ForegroundColor Green
