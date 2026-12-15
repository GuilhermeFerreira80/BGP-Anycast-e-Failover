# Vídeo da Final Release do ScheduleMaster

## Ensaio local

O ficheiro `video_recorder\dryrun_final_release.mp4` tem **2 min 52 s**. O ffprobe confirmou H.264, 1920 × 1080, 30 fps e 5160 fotogramas. Os capítulos começam aos 7, 20, 32, 50, 72, 84, 114, 140 e 164 segundos. Não foram necessários cortes.

Verifiquei oito fotogramas extraídos pelo ffmpeg aos 3, 14, 57, 102, 138, 147,5, 160,2 e 168 segundos. Mostram a abertura, a validação no login, a grelha, o grupo, o envio da avaliação, a fila de moderação, o arrasto do JSON e o fecho. A primeira tentativa com IA parou no histórico. A segunda chegou ao fim. O servidor foi parado.

Usei o Vite em modo mock e as duas contas pedidas do seed. O gravador bloqueia a saída de pedidos para `/api/sm/` no ensaio. O proxy da IA pode consumir créditos do Azure OpenAI mesmo neste modo. Não testei as VMs.

- O mock por omissão oculta o seletor. Nesse caso aparece «Mock (teste)». Na versão real o gravador exige o seletor e escolhe a opção indicada em `SM_BACKEND_LABEL`.
- A estudante do seed é membro do grupo. Só o administrador do grupo pode gerar propostas. O gravador troca os papéis dos dois membros no armazenamento local do perfil temporário do Chrome, apenas em Mock.
- A primeira tentativa procurava «Guardado no histórico» num botão ativo. Corrigi a verificação para ler também o estado desativado. A montagem retira tempos mortos entre ações para manter os tempos previstos.
- O Chrome sem interface não conseguiu escrever na área de transferência do sistema. O gravador usa uma área de transferência privada e verifica se o texto copiado coincide com a ligação do convite.
- O Poppler avisou que não encontrou as fontes Symbol e ArialUnicode. Confirmei que a primeira página do PDF exportado é legível.
- A interface dá um nome automático ao horário. Para guardar «Final», o gravador fornece esse título no pedido de criação e verifica o item no histórico. Não altera os turnos nem simula a resposta.
- Corrigi a leitura do contador de votos, que fica ao lado do botão «Útil», e a seleção de docentes durante o deslocamento da lista. A pesquisa por nome permite escolher um docente com avaliações e outro sem UCs.
- O catálogo já existe. O gravador ativa «Substituir unidades curriculares existentes», arrasta o JSON real e exige «Aplicado» antes de destacar o resumo.

## Gravar com a VM

Usa um ambiente de demonstração. **Esta execução grava dados, aprova a avaliação enviada, remove outra avaliação pendente e substitui UCs existentes.** Deixa na fila apenas a avaliação de teste destinada à remoção. Os cortes de vídeo não anulam operações já feitas.

Liga a VM e confirma o estado no GitLab CI. Importa previamente o catálogo. Prepara um estudante sem UCs nem horários guardados, administrador de um grupo de duas pessoas. O outro membro deve ter UCs em comum, incluindo GPS e PWEB. Garante que existe uma avaliação aprovada disponível para votar, um docente sem UCs e uma conta de administração. Confirma que a chave e o endpoint do Azure OpenAI já estão configurados no servidor em `gps2627_g35\.env`.

São necessários Node.js, as dependências npm das duas pastas, Chrome instalado em `C:\Program Files\Google\Chrome\Application` e os comandos `ffmpeg`, `ffprobe` e `pdftoppm` (Poppler) no PATH. O último abre a primeira página do PDF exportado.

### Terminal 1 do PowerShell

```powershell
Set-Location 'C:\Users\RaptorD\Documents\GitHub\GPS\gps2627_g35'
$env:VITE_USE_MOCK = 'false'
$env:VITE_ALLOW_MOCK = 'true'
$env:BACKEND_ALLOW_MOCK = 'true'
$env:BACKEND_URL_G02 = 'http://schedulemaster-pd.spaincentral.cloudapp.azure.com:8080'
$env:BACKEND_URL_G26 = 'http://schedulemaster-pd.spaincentral.cloudapp.azure.com:8081'
$env:BACKEND_DEFAULT_TARGET = 'g26'
npm run dev -- --port 5173 --strictPort
```

### Terminal 2 do PowerShell

Substitui os quatro marcadores pelas credenciais de demonstração. Para usar G02, escolhe `g02` no primeiro terminal e `PD G02` no segundo.

```powershell
Set-Location 'C:\Users\RaptorD\Documents\GitHub\GPS'
$env:SM_APP_URL = 'http://localhost:5173'
$env:SM_BACKEND_LABEL = 'PD G26'
$env:SM_STUDENT_EMAIL = '<email>'
$env:SM_STUDENT_PASSWORD = '<palavra-passe>'
$env:SM_ADMIN_EMAIL = '<email>'
$env:SM_ADMIN_PASSWORD = '<palavra-passe>'
$env:SM_OUTPUT = Join-Path $PWD 'ScheduleMaster_Final_Release_Demo.mp4'
node .\video_recorder\record_final_release_demo.js
```

As esperas seguem os valores específicos do guião, ×6 no chat e ×8 nas duas gerações. A navegação e a escrita usam ×2 e os carregamentos usam ×4. O selo acompanha a velocidade efetiva.

O gravador mede o MP4 com ffprobe. A partir de 180 segundos corta, por ordem, a abertura do PDF, o filtro de aulas em comum, a rejeição e a importação. Volta a medir após cada corte. No fim, fecha o segundo terminal, para o Vite com Ctrl+C no primeiro e desliga a VM com o job `vm:desligar`.

