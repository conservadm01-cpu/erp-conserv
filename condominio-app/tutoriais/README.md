# Tutoriais em vídeo

Os vídeos explicativos do app são **gerados automaticamente**, a partir do modo
demonstração. Um robô (Playwright) usa o app como uma pessoa usaria, e a narração
em português sai de uma voz sintética (Piper, que roda no próprio computador, sem
mandar nada para a internet). Com isso, sempre que uma tela mudar, os vídeos podem
ser refeitos em minutos, iguais ao app.

| Arquivo | Para que serve |
|---|---|
| `roteiros.cjs` | O roteiro de cada vídeo: o texto narrado e o que o robô faz na tela em cada passo |
| `gravador.cjs` | Grava a tela, gera a narração, junta tudo em MP4 e cria a capa (`.jpg`), as legendas (`.vtt`) e o índice |
| `../public/tutoriais/` | Os vídeos prontos (`<id>.mp4`, `<id>.jpg`, `<id>.vtt`) |
| `../src/lib/tutoriais-indice.json` | A lista que a página **Tutoriais em vídeo** do app lê (título, grupo, papéis, duração, capítulos) |
| `../src/pages/Tutoriais.jsx` | A página dos tutoriais: no menu de quem entrou e pública em `#/tutoriais` |

## Vídeos atuais

| # | id | Para quem |
|---|---|---|
| 1 | `primeiro-acesso` | Todos: criar conta, código de convite, aprovação |
| 2 | `reservas` | Moradores: reservar áreas comuns |
| 3 | `comunicados-chat` | Todos: comunicados oficiais e chat com WhatsApp |
| 4 | `ocorrencias` | Moradores e síndico: registrar e responder ocorrências |
| 5 | `prestadores` | Moradores e prestadores: indicar, pedir horário, avaliar |
| 6 | `sindico-configurar` | Síndico: convite, aprovar cadastros, papéis, espaços |
| 7 | `manutencao` | Síndico: agenda de manutenção e aprovação de reservas |
| 8 | `equipe-rotinas` | Síndico: colaboradores, rotinas, agenda do dia, desempenho |
| 9 | `minhas-tarefas` | Equipe (no celular): registrar tarefas com foto |
| 10 | `documentos` | Síndico: documentos e vencimentos |
| 11 | `assinatura` | Síndico: plano, faturas e pagamento |
| 12 | `administradora` | Administradoras: portal da carteira |
| 13 | `admin-app` | Dono do app: clientes, cobrança, vendas |
| 14 | `jogos` | Todos: os jogos do condomínio, o ranking e os selos |

## Como gerar de novo

Você precisa de Node 18+, ffmpeg e Python 3.

```bash
# 1) Voz em português (uma vez só)
python3 -m venv ~/piper && ~/piper/bin/pip install piper-tts
mkdir -p ~/vozes && cd ~/vozes
curl -LO https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx
curl -LO https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx.json

# 2) App em modo demonstração (sem .env do Supabase), noutro terminal
npm run dev -- --port 5180

# 3) Teste rápido dos passos, sem gravar (mostra qual passo quebrou)
SECO=1 node tutoriais/gravador.cjs

# 4) Gravar todos, ou só alguns pelo id
PIPER=~/piper/bin/piper VOZ=~/vozes/pt_BR-faber-medium.onnx node tutoriais/gravador.cjs
PIPER=~/piper/bin/piper VOZ=~/vozes/pt_BR-faber-medium.onnx node tutoriais/gravador.cjs reservas documentos
```

Variáveis opcionais: `URL` (padrão `http://localhost:5180/`) e `VELOCIDADE`
(padrão `1.02`; maior que 1 deixa a fala mais lenta).

## Como escrever um roteiro

Cada passo tem uma `fala`, que é narrada e aparece como legenda, e uma `acao`,
o que o robô faz enquanto ela é narrada. O passo dura o que durar o mais longo
dos dois. Um `capitulo` opcional vira um atalho no player.

```js
{ capitulo: "Nova ocorrência", fala: "Toque em Ocorrências e depois em Nova ocorrência.",
  acao: async (t) => { await t.menu("Ocorrências"); await t.botao("Nova ocorrência"); } },
```

Ferramentas disponíveis em `t`:
- `menu`, `aba`, `botao`, `clicar`, `digitar`, `preencher`, `escolher`, `marcar`
- `apontar` / `soltar`, que destacam um elemento sem clicar
- `rolar`, `ir(hash)`, `entrar(conta demo)`, `sair()`, `modal()`, `esperar(ms)`
- `t.p`, a página do Playwright, para o resto

Use `tela: "celular"` para gravar no formato de celular, `conta` para a conta
demo que já começa logada, e `preparar(p)` para deixar dados prontos antes de gravar.

Para a voz, escreva como se fala: frases curtas, sem siglas soltas.
Escreva "oito caracteres", não "8 caract.".
