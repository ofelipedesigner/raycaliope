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
  de "Datas lotadas" na tela inicial do painel.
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
