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

