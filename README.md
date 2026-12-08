# Ray Caliope — CRM

CRM para Ray Caliope, videomaker e storymaker.

- **Site:** https://ofelipedesigner.github.io/raycaliope/
- **Formulário público para o cliente** (Videomaker ou Storymaker, 4 passos):
  evento, data, horário, horas, observações, casamento (estilo de música +
  playlist do Spotify), videomaker (tema, roteiro, pacotes de 4 / 8 / 12 vídeos
  — R$ 800 / R$ 1.200 / R$ 1.500), storymaker (9 perguntas realtime em 3 grupos
  + acesso ao Instagram ou envio de arquivos). Final do storymaker leva ao
  WhatsApp da Ray com a mensagem do pedido pronta.
- **Painel da Ray** (login com Supabase Auth): solicitações, prévia da semana,
  calendário mensal com tags de cor, cadastro manual de cliente e pagamento
  (total, pago, pendente, parcelas, Pix / Crédito / Pix e Crédito).
- **Datas bloqueadas:** quando a Ray marca "Sem vaga" no calendário, a data
  fica indisponível no formulário do cliente. Quando um dia chega a
  **4 agendamentos**, a data é bloqueada automaticamente e aparece um alerta
  de "Datas lotadas" na tela inicial do painel. A Ray pode **liberar ou
  bloquear um dia pela tela inicial e pelo calendário** — os dois caminhos
  fazem a mesma coisa, sem confusão.
- **Dia a dia da Ray (trabalha sozinha):** tela inicial com novas solicitações,
  próximos 7 dias, quanto falta receber e quanto já recebeu (substituindo a
  planilha), busca e filtro por status nas solicitações, botão de WhatsApp
  direto para o cliente, botão "Copiar resumo" do pedido (substituindo o Word)
  e status simples Nova → Confirmada → Concluída.
- **Página de Clientes:** todos os clientes cadastrados (formulário + manual),
  com busca por nome/telefone/evento e filtros: Todos, Ativos, Inativos,
  Pagamentos pendentes, Pagamentos completos, Sem pagamento, Videomaker,
  Storymaker e Data a combinar — cada filtro mostra a quantidade.
- **Equipe:** em Ajustes > Equipe, a Ray cadastra um e-mail e a pessoa recebe
  um e-mail para confirmar a conta e gerar a própria senha.
- **Banco de dados:** Supabase (projeto `raycaliope`, região São Paulo).
  Tabelas e RLS em `supabase/migrations/001_init.sql`. A chave no `config.js`
  é a chave anon (publicável); a segurança é o Row Level Security. Nunca
  commite a chave `service_role`.

## Segurança

- **Acesso por papel (admin vs equipe):** a Ray é admin; outras pessoas
  entram por convite (Ajustes > Equipe) com papel `equipe`. O painel exige
  login (Supabase Auth); o formulário público não vê dados de clientes.
- **Criação de proposta só via RPC:** o formulário chama
  `criar_proposta(...)` — o cliente anônimo não faz `insert` em `propostas`
  e não lê `agendamentos`. A RPC fixa o valor do pacote no servidor
  (4 vídeos = R$ 800, 8 = R$ 1.200, 12 = R$ 1.500), força `status='nova'`,
  exige `p_consentimento=true` e limita a **5 envios por hora por contato**.
  A checagem de disponibilidade usa a RPC `dias_bloqueados()`.
- **CSP:** `index.html` tem uma meta `Content-Security-Policy` que só
  permite scripts próprios + `cdn.jsdelivr.net` (Supabase JS), estilos do
  Google Fonts e conexão com o projeto Supabase
  (`https://` e `wss://`). `frame-ancestors 'none'`, `base-uri 'self'`,
  `form-action 'self'`. Não há `unsafe-inline` em scripts (o único
  `onclick` inline foi removido). `style-src` mantém `'unsafe-inline'`
  porque o painel gera HTML com `style="..."` — uma migração futura para
  classes CSS permitiria remover.
- **Consentimento (LGPD):** o passo 4 do formulário tem a caixa obrigatória
  "Concordo com o uso dos meus dados para orçamento". Sem ela marcada o
  envio é bloqueado no navegador e a RPC rejeita sem `p_consentimento=true`.
- **Excluir / anonimizar cliente (LGPD):** no painel do cliente (cadastros
  em Clientes), o botão "Excluir / anonimizar cliente" pede confirmação em
  dois cliques e chama a RPC `anonimizar_cliente(p_cliente_id)`, que apaga
  os dados pessoais e os pagamentos vinculados. É permanente e não dá para
  desfazer. Propostas avulsas do formulário, sem cadastro vinculado, ainda
  não têm anonimização pela RPC.
- **Anti-spam (navegador):** botão de envio desabilitado durante o envio,
  bloqueio de duplo envio, mínimo de 60 segundos entre envios do mesmo
  navegador (localStorage) e campo honeypot invisível que descarta o envio
  se preenchido. O limite de verdade é o do servidor (5/hora por contato).
- **XSS:** todos os dados de clientes renderizados no painel e no resumo da
  proposta passam por `esc()` (ou `textContent`); URLs de playlist só viram
  link se começarem com `http(s)://`; cores do calendário são validadas
  como hexadecimal.

### Pendências

- **MFA para a Ray:** ativar a autenticação em dois fatores na conta dela
  no Supabase Auth (ainda não configurado).
- **Conta Auth da Ray:** criar/confirmar a conta da Ray no Supabase Auth
  (Authentication > Users) — ver "Acesso ao painel" acima.
- **SMTP próprio:** configurar em Supabase → Settings → Auth → SMTP para
  não depender do limite de e-mails gratuitos (convites e recuperação de
  senha).
- **CAPTCHA:** ainda pendente — precisa das chaves do dono (Supabase Auth
  CAPTCHA / Turnstile) para ligar a proteção no formulário público; até lá,
  valem o honeypot, o intervalo de 60 s e o limite de 5/hora da RPC.

## Publicar

O deploy é automático pelo GitHub Actions (`.github/workflows/pages.yml`).
Na primeira vez, ative o Pages em **Settings > Pages > Build and deployment
> Source: GitHub Actions**.

## Acesso ao painel

A conta da Ray é criada no Supabase Auth (Authentication > Users), com
e-mail e senha definidos por ela. Outras pessoas entram por convite, em
Ajustes > Equipe no próprio painel.

> Atenção: o e-mail gratuito do Supabase tem limite de envios por hora. Se
> um convite falhar com "email rate limit exceeded", aguarde uma hora ou
> configure um SMTP próprio em Supabase → Settings → Auth → SMTP.

## Ativar o site (GitHub Pages)

Em **Settings > Pages > Build and deployment > Source**, escolha
**Deploy from a branch**, branch `main`, pasta `/ (root)`. O site passa a
responder em https://ofelipedesigner.github.io/raycaliope/ em poucos minutos.

