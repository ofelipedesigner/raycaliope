/* CRM Ray Caliope — GitHub Pages + Supabase
   Form público (4 passos) + painel da Ray (login Supabase Auth).
   - Convites: a Ray cadastra um e-mail em Ajustes > Equipe; o sistema cria o
     usuário no Auth e envia um e-mail para a pessoa gerar a própria senha.
   - Datas bloqueadas: quando a Ray marca "Sem vaga" no calendário, a data
     fica indisponível no formulário do cliente (verificação ao escolher a data). */
(function () {
  'use strict';
  var CFG = window.RAY_CONFIG || {};
  var sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  var WHATSAPP = CFG.WHATSAPP || '5585991287756';
  var PACKAGES = [
    { videos: 4, valor: 800 },
    { videos: 8, valor: 1200 },
    { videos: 12, valor: 1500 }
  ];
  var COLORS = ['#B4A18A', '#8A7A64', '#3E7C4F', '#A34A3A', '#5B6B7A'];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtDate(d) { if (!d) return 'A combinar'; var p = String(d).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d; }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function show(id) { ['view-form', 'view-login', 'view-panel'].forEach(function (v) { $('#' + v).classList.toggle('hidden', v !== id); }); window.scrollTo(0, 0); }
  function msg(el, text, kind) { if (!el) return; el.innerHTML = text ? '<div class="alert ' + (kind || '') + '">' + text + '</div>' : ''; }

  /* ================= FORMULÁRIO ================= */
  var F = { step: 1, servico: null, pacote: null, dataDisponivel: true, aCombinar: false };
  var stepBody = $('#step-body');

  function setStep(n) {
    F.step = n;
    $$('#steps .step').forEach(function (s) {
      var i = parseInt(s.dataset.step, 10);
      s.classList.toggle('active', i === n);
      s.classList.toggle('done', i < n);
    });
    renderStep();
  }

  function field(label, inner, id) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + inner + '</div>'; }
  function input(id, type, ph, val, req) { return '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + (ph || '') + '" value="' + esc(val || '') + '"' + (req ? ' required' : '') + '>'; }
  function val(id) { var el = $('#' + id); return el ? el.value.trim() : ''; }

  function renderStep() {
    if (F.step === 1) {
      stepBody.innerHTML =
        '<h2>O que você precisa?</h2><p class="muted" style="margin:6px 0 20px">Escolha o serviço para continuar.</p>' +
        '<div class="choice">' +
        '<div class="choice-card' + (F.servico === 'videomaker' ? ' sel' : '') + '" data-serv="videomaker"><div class="ic">🎬</div><h3>Videomaker</h3><p>Vídeo profissional do seu evento, com roteiro e edição cinematográfica.</p></div>' +
        '<div class="choice-card' + (F.servico === 'storymaker' ? ' sel' : '') + '" data-serv="storymaker"><div class="ic">⚡</div><h3>Storymaker</h3><p>Captação e edição em tempo real, durante o evento, para postar na hora.</p></div>' +
        '</div>' +
        '<div class="navrow"><button class="btn" id="to-step2" ' + (F.servico ? '' : 'disabled') + '>Continuar →</button></div>';
      $$('.choice-card', stepBody).forEach(function (c) {
        c.addEventListener('click', function () { F.servico = c.dataset.serv; renderStep(); });
      });
      $('#to-step2').addEventListener('click', function () { setStep(2); });
    }

    if (F.step === 2) {
      stepBody.innerHTML =
        '<h2>Seu evento</h2><p class="muted" style="margin:6px 0 20px">Conte os detalhes para a proposta.</p>' +
        field('Seu nome *', input('f-nome', 'text', 'Nome completo', '', true), 'f-nome') +
        field('WhatsApp *', input('f-wpp', 'tel', '(85) 99999-9999', '', true), 'f-wpp') +
        field('E-mail', input('f-email', 'email', 'voce@email.com'), 'f-email') +
        field('Tipo de evento *', '<select id="f-tipo"><option value="">Selecione…</option><option>Casamento</option><option>Aniversário</option><option>Formatura</option><option>Evento corporativo</option><option>Show / Festa</option><option>Ensaio / Making of</option><option>Outro</option></select>', 'f-tipo') +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">' +
        field('Data do evento', '<input id="f-data" type="date" min="' + todayISO() + '">', 'f-data') +
        field('Horário', input('f-hora', 'time', '', ''), 'f-hora') + '</div>' +
        field('Duração da captação (horas)', input('f-horas', 'number', 'Ex: 4', '', false), 'f-horas') +
        field('Local — cidade / bairro', input('f-local', 'text', 'Ex: Fortaleza — Meireles'), 'f-local') +
        field('Ambiente', '<select id="f-ambiente"><option value="">Selecione…</option><option>Interno</option><option>Externo</option><option>Interno e externo</option></select>', 'f-ambiente') +
        field('Formato dos vídeos', '<select id="f-formato"><option value="">Selecione…</option><option>Vertical 9:16 (Reels / TikTok)</option><option>Horizontal 16:9</option><option>Ambos</option></select>', 'f-formato') +
        '<div id="disp-msg"></div>' +
        '<div class="navrow"><button class="btn ghost" id="back1">← Voltar</button><button class="btn" id="to-step3">Continuar →</button></div>';
      $('#back1').addEventListener('click', function () { setStep(1); });
      $('#f-data').addEventListener('change', checkDate);
      $('#to-step3').addEventListener('click', function () {
        if (!val('f-nome') || !val('f-wpp')) { msg($('#form-msg'), 'Preencha seu nome e WhatsApp para continuar.', 'warn'); return; }
        if (!F.dataDisponivel && !F.aCombinar) { msg($('#form-msg'), 'Essa data não está mais disponível. Escolha outra data ou marque “a combinar”.', 'warn'); return; }
        msg($('#form-msg'), '');
        setStep(3);
      });
    }

    if (F.step === 3) {
      var isWedding = val('f-tipo') === 'Casamento';
      var html = '<h2>Detalhes da entrega</h2><p class="muted" style="margin:6px 0 20px">' + (F.servico === 'storymaker' ? 'Realtime — captação e edição durante o evento.' : 'Videomaker — vídeo profissional do evento.') + '</p>';
      if (isWedding) {
        html += '<div class="alert">Casamento — conte sobre a trilha sonora do vídeo.</div>' +
          field('Estilo de música', input('f-musica', 'text', 'Ex: romântica, acústica, pop'), 'f-musica') +
          field('Link da playlist no Spotify', input('f-playlist', 'url', 'https://open.spotify.com/playlist/…'), 'f-playlist');
      }
      if (F.servico === 'videomaker') {
        html += field('Tema do vídeo', '<textarea id="f-tema" rows="3" placeholder="Conte o tema, a história que você quer contar…"></textarea>', 'f-tema') +
          field('Roteiro', '<select id="f-roteiro"><option value="">Selecione…</option><option>Preciso de roteiro (a Ray cria a partir do tema)</option><option>Já tenho o roteiro pronto</option><option>Só execução e direção</option></select>', 'f-roteiro') +
          '<label>Escolha o pacote *</label><div class="packages">' +
          PACKAGES.map(function (p, i) {
            return '<div class="pkg' + (F.pacote === i ? ' sel' : '') + '" data-pkg="' + i + '"><div class="qty">' + p.videos + ' <span>VÍDEOS</span></div><div class="sub">Captação e edição</div><div class="price">' + brl(p.valor) + '</div></div>';
          }).join('') + '</div>';
      }
      if (F.servico === 'storymaker') {
        html += '<h3 style="margin:18px 0 10px">1 · Escopo e formato</h3>' +
          field('Quantos vídeos editados você precisa?', input('f-qtd', 'number', 'Ex: 3 Reels durante o evento + 1 resumo'), 'f-qtd') +
          '<h3 style="margin:18px 0 10px">2 · Entregáveis e prazo</h3>' +
          field('Tempo máximo de entrega de cada vídeo', input('f-prazo', 'text', 'Ex: a cada 1 hora, ou tudo no encerramento'), 'f-prazo') +
          field('Precisa dos arquivos brutos (sem edição)?', '<select id="f-brutos"><option value="">Selecione…</option><option>Sim</option><option>Não</option></select>', 'f-brutos') +
          '<h3 style="margin:18px 0 10px">3 · Estilo e logística</h3>' +
          field('Referência ou estilo esperado', '<textarea id="f-estilo" rows="2" placeholder="Mais dinâmico com transições, depoimentos, bastidores…"></textarea>', 'f-estilo') +
          field('Captação de áudio / falas ou só imagens com trilha?', '<select id="f-audio"><option value="">Selecione…</option><option>Áudio e falas (levar microfone sem fio)</option><option>Só imagens com trilha sonora</option></select>', 'f-audio') +
          field('O local tem Wi-Fi rápido ou sinal 5G estável?', '<select id="f-wifi"><option value="">Selecione…</option><option>Sim, Wi-Fi rápido</option><option>Sim, 5G estável</option><option>Não / instável</option><option>Não sei</option></select>', 'f-wifi') +
          field('Como a Ray entrega os vídeos?', '<select id="f-insta"><option value="">Selecione…</option><option value="acesso">A Ray acessa meu Instagram e posta</option><option value="enviar_arquivos">A Ray me envia os arquivos para eu postar em ordem</option></select>', 'f-insta');
      }
      html += field('Observações — o que você quer na entrega?', '<textarea id="f-obs" rows="3" placeholder="Conte o que é importante para você…"></textarea>', 'f-obs') +
        '<div class="navrow"><button class="btn ghost" id="back2">← Voltar</button><button class="btn" id="to-step4">Ver proposta →</button></div>';
      stepBody.innerHTML = html;
      $$('.pkg', stepBody).forEach(function (p) { p.addEventListener('click', function () { F.pacote = parseInt(p.dataset.pkg, 10); renderStep(); }); });
      $('#back2').addEventListener('click', function () { setStep(2); });
      $('#to-step4').addEventListener('click', function () {
        if (F.servico === 'videomaker' && F.pacote == null) { msg($('#form-msg'), 'Escolha um pacote para ver a proposta.', 'warn'); return; }
        msg($('#form-msg'), '');
        setStep(4);
      });
    }

    if (F.step === 4) {
      var pkg = F.pacote != null ? PACKAGES[F.pacote] : null;
      var rows = [
        ['Serviço', F.servico === 'videomaker' ? 'Videomaker' : 'Storymaker'],
        ['Nome', val('f-nome')], ['WhatsApp', val('f-wpp')],
        ['Evento', val('f-tipo') || '—'],
        ['Data', F.aCombinar ? 'A combinar' : fmtDate(val('f-data'))],
        ['Horário', val('f-hora') || '—'], ['Duração', (val('f-horas') || '—') + 'h'],
        ['Local', val('f-local') || '—']
      ];
      var html = '<h2>Confira sua proposta</h2><p class="muted" style="margin:6px 0 16px">Revise antes de enviar.</p><div class="summary">' +
        rows.map(function (r) { return '<div class="row"><span class="muted">' + r[0] + '</span><strong>' + esc(r[1]) + '</strong></div>'; }).join('') +
        (pkg ? '<div class="row total"><span>Orçamento</span><span>' + pkg.videos + ' vídeos · ' + brl(pkg.valor) + '</span></div>' : '') +
        '</div>';
      if (F.servico === 'storymaker') {
        html += '<div class="alert" style="margin-top:18px">Storymaker tem orçamento direto com a Ray. Ao enviar, você também pode falar com ela no WhatsApp com a mensagem do pedido já pronta.</div>';
      }
      html += '<div class="navrow"><button class="btn ghost" id="back3">← Voltar</button>' +
        '<button class="btn" id="send-proposta">' + (F.servico === 'storymaker' ? 'Enviar e falar no WhatsApp' : 'Enviar proposta') + '</button></div>';
      stepBody.innerHTML = html;
      $('#back3').addEventListener('click', function () { setStep(3); });
      $('#send-proposta').addEventListener('click', sendProposta);
    }
  }

  /* Data indisponível: bloqueada pela Ray OU já com evento confirmado.
     Quando a Ray marca "Sem vaga" no calendário, a data some para o cliente. */
  async function checkDate() {
    var d = val('f-data');
    var box = $('#disp-msg');
    F.dataDisponivel = true; F.aCombinar = false;
    if (!d) { if (box) box.innerHTML = ''; return; }
    try {
      var b = await sb.from('datas_bloqueadas').select('data,motivo').eq('data', d);
      var a = await sb.from('agendamentos').select('id').eq('data', d);
      if ((b.data && b.data.length) || (a.data && a.data.length)) {
        F.dataDisponivel = false;
        if (box) box.innerHTML = '<div class="alert warn"><strong>Essa data não está mais disponível.</strong> A Ray não tem mais vaga nesse dia. Escolha outra data ou marque “a combinar”.</div>' +
          '<label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink)"><input type="checkbox" id="f-acombinar" style="width:auto"> Quero deixar a data <strong>&nbsp;a combinar</strong> com a Ray</label>';
        var cb = $('#f-acombinar');
        if (cb) cb.addEventListener('change', function () { F.aCombinar = cb.checked; });
      } else if (box) {
        box.innerHTML = '<div class="alert ok">Data disponível ✓</div>';
      }
    } catch (e) { /* sem conexão: deixa seguir, a Ray confirma depois */ }
  }

  async function sendProposta() {
    var btn = $('#send-proposta');
    btn.disabled = true; btn.textContent = 'Enviando…';
    var pkg = F.pacote != null ? PACKAGES[F.pacote] : null;
    var payload = {
      nome: val('f-nome'), telefone: val('f-wpp'), whatsapp: val('f-wpp'), email: val('f-email'),
      servico: F.servico, tipo_evento: val('f-tipo') || null,
      data_evento: F.aCombinar ? null : (val('f-data') || null),
      horario: val('f-hora') || null, horas: val('f-horas') ? parseInt(val('f-horas'), 10) : null,
      local_evento: val('f-local') || null, ambiente: val('f-ambiente') || null, formato: val('f-formato') || null,
      observacoes: val('f-obs') || null,
      tipo_musica: val('f-musica') || null, playlist_spotify: val('f-playlist') || null,
      tema: val('f-tema') || null, precisa_roteiro: val('f-roteiro') || null,
      pacote: pkg ? pkg.videos : null, pacote_valor: pkg ? pkg.valor : null,
      qtd_videos: val('f-qtd') ? parseInt(val('f-qtd'), 10) : null,
      prazo_entrega: val('f-prazo') || null,
      precisa_brutos: val('f-brutos') === 'Sim' ? true : (val('f-brutos') === 'Não' ? false : null),
      referencia_estilo: val('f-estilo') || null, captacao_audio: val('f-audio') || null, wifi_5g: val('f-wifi') || null,
      instagram_acesso: val('f-insta') || null,
      status: F.aCombinar ? 'a_combinar' : 'nova'
    };
    // Sem .select() aqui: o RLS não deixa o cliente anônimo LER propostas,
    // e pedir o retorno da linha faria o INSERT falhar. Só o envio importa.
    var r = await sb.from('propostas').insert(payload);
    if (r.error) {
      msg($('#form-msg'), 'Não foi possível enviar agora. Tente novamente ou fale com a Ray no WhatsApp.', 'warn');
      btn.disabled = false; btn.textContent = 'Enviar proposta'; return;
    }
    var texto = 'Olá, Ray! Sou ' + payload.nome + ' e quero um orçamento de ' + (F.servico === 'videomaker' ? 'videomaker' : 'storymaker') +
      ' para ' + (payload.tipo_evento || 'meu evento') + ' em ' + (payload.data_evento ? fmtDate(payload.data_evento) : 'data a combinar') + '.';
    stepBody.innerHTML = '<h2>Proposta enviada!</h2><p style="margin:10px 0 20px">Obrigada! A Ray recebeu seu pedido e vai retornar no seu WhatsApp.</p>' +
      (F.servico === 'storymaker'
        ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto) + '">Falar com a Ray no WhatsApp</a>'
        : '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto) + '">Falar com a Ray no WhatsApp</a>') +
      '<div style="margin-top:14px"><button class="btn ghost" onclick="location.reload()">Fazer outro pedido</button></div>';
    msg($('#form-msg'), '');
  }

  /* ================= LOGIN ================= */
  function openLogin() { show('view-login'); }
  $('#link-area-ray').addEventListener('click', function (e) { e.preventDefault(); openLogin(); });
  $('#back-to-form').addEventListener('click', function (e) { e.preventDefault(); show('view-form'); renderStep(); });

  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = val('login-email'), pass = val('login-pass');
    var r = await sb.auth.signInWithPassword({ email: email, password: pass });
    if (r.error) {
      msg($('#login-msg'), 'Não foi possível entrar: ' + esc(r.error.message) + '. Se você foi convidado, use o link do e-mail para criar sua senha primeiro.', 'warn');
      return;
    }
    msg($('#login-msg'), '');
    enterPanel(r.data.user);
  });
  // Esqueci a senha — envia e-mail para gerar uma nova senha
  var forgot = document.createElement('p');
  forgot.style.marginTop = '12px';
  forgot.innerHTML = '<a href="#" id="link-forgot" class="muted small">Esqueci a senha — enviar e-mail para criar uma nova</a>';
  $('#login-form').after(forgot);
  $('#link-forgot').addEventListener('click', async function (e) {
    e.preventDefault();
    var email = val('login-email');
    if (!email) { msg($('#login-msg'), 'Digite seu e-mail acima e clique novamente.', 'warn'); return; }
    var r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    msg($('#login-msg'), r.error ? 'Não foi possível enviar: ' + esc(r.error.message) : 'E-mail enviado para <strong>' + esc(email) + '</strong>. Abra o link para gerar sua nova senha.', r.error ? 'warn' : 'ok');
  });
  // Link de recuperação / convite: o Supabase devolve #access_token=...&type=recovery
  if (location.hash.indexOf('type=recovery') !== -1 || location.hash.indexOf('type=invite') !== -1) {
    show('view-login');
    $('#login-msg').innerHTML = '<div class="alert ok">Você veio pelo link do e-mail. Defina sua nova senha abaixo e entre.</div>';
    var np = document.createElement('form');
    np.id = 'newpass-form';
    np.innerHTML = '<div class="field"><label>Nova senha</label><input id="np-pass" type="password" required minlength="6"></div><button class="btn" type="submit">Salvar nova senha e entrar</button>';
    $('#login-form').after(np);
    np.addEventListener('submit', async function (e) {
      e.preventDefault();
      var r = await sb.auth.updateUser({ password: $('#np-pass').value });
      if (r.error) { msg($('#login-msg'), 'Não foi possível salvar: ' + esc(r.error.message), 'warn'); return; }
      var u = await sb.auth.getUser();
      enterPanel(u.data.user);
    });
  }

  /* ================= PAINEL ================= */
  var P = { user: null, view: 'inicio', propostas: [], clientes: [], agendamentos: [], bloqueadas: [], convites: [], calMonth: new Date() };

  async function enterPanel(user) {
    P.user = user;
    $('#panel-user').textContent = user ? user.email : '';
    show('view-panel');
    await loadPanel();
    renderPanel();
  }
  $('#btn-sair').addEventListener('click', async function () { await sb.auth.signOut(); show('view-form'); renderStep(); });
  $$('.sidebar button[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { P.view = b.dataset.view; $$('.sidebar button[data-view]').forEach(function (x) { x.classList.toggle('active', x === b); }); renderPanel(); });
  });

  async function loadPanel() {
    var p = await sb.from('propostas').select('*').order('created_at', { ascending: false });
    var c = await sb.from('clientes').select('*').order('created_at', { ascending: false });
    var a = await sb.from('agendamentos').select('*').order('data', { ascending: true });
    var b = await sb.from('datas_bloqueadas').select('*').order('data', { ascending: true });
    var v = await sb.from('convites').select('*').order('created_at', { ascending: false });
    P.propostas = p.data || []; P.clientes = c.data || []; P.agendamentos = a.data || []; P.bloqueadas = b.data || []; P.convites = v.data || [];
    var novas = P.propostas.filter(function (x) { return x.status === 'nova'; }).length;
    $('#badge-novas').textContent = novas ? novas + ' novas' : '';
  }

  function renderPanel() {
    var body = $('#panel-body');
    if (P.view === 'inicio') {
      var hoje = todayISO();
      var fim = new Date(); fim.setDate(fim.getDate() + 7);
      var fimISO = fim.toISOString().slice(0, 10);
      var semana = P.propostas.filter(function (x) { return x.data_evento && x.data_evento >= hoje && x.data_evento <= fimISO; })
        .concat(P.agendamentos.filter(function (x) { return x.data >= hoje && x.data <= fimISO; }).map(function (x) { return { nome: x.titulo, data_evento: x.data, horario: x.horario, servico: 'agendamento', status: x.status }; }));
      // Alerta de datas lotadas: dias com 4 agendamentos (bloqueio automático)
      var contagem = {};
      P.agendamentos.forEach(function (a) { contagem[a.data] = (contagem[a.data] || 0) + 1; });
      var lotadas = Object.keys(contagem).filter(function (d) { return contagem[d] >= 4 && d >= hoje; }).sort();
      var alertaLotadas = lotadas.length
        ? '<div class="alert warn" style="margin-bottom:18px"><strong>⚠ Datas lotadas — 4 agendamentos:</strong> ' +
          lotadas.map(function (d) { return fmtDate(d) + ' (' + contagem[d] + ' agendamentos)'; }).join(' · ') +
          '. Essas datas foram bloqueadas automaticamente e não aparecem mais para o cliente.</div>'
        : '';
      body.innerHTML = '<h1>Olá, Ray</h1><p class="sub">Prévia da semana e novas solicitações.</p>' + alertaLotadas +
        '<div class="grid3"><div class="stat"><div class="n">' + P.propostas.filter(function (x) { return x.status === 'nova'; }).length + '</div><div class="l">Novas solicitações</div></div>' +
        '<div class="stat"><div class="n">' + semana.length + '</div><div class="l">Eventos nos próximos 7 dias</div></div>' +
        '<div class="stat"><div class="n">' + P.bloqueadas.length + '</div><div class="l">Datas bloqueadas</div></div></div>' +
        '<h2 style="margin:28px 0 12px">Próximos 7 dias</h2>' +
        (semana.length ? semana.map(function (x) {
          return '<div class="list-item"><div class="top"><div><h3>' + esc(x.nome || 'Cliente') + '</h3><p class="muted small">' + esc(x.servico || '') + ' · ' + fmtDate(x.data_evento) + (x.horario ? ' às ' + esc(x.horario) : '') + '</p></div><span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span></div></div>';
        }).join('') : '<p class="muted">Nada agendado nos próximos 7 dias.</p>');
    }

    if (P.view === 'solicitacoes') {
      var all = P.propostas.map(function (x) { return Object.assign({ _kind: 'proposta' }, x); })
        .concat(P.clientes.map(function (x) { return Object.assign({ _kind: 'cliente' }, x); }));
      body.innerHTML = '<h1>Solicitações</h1><p class="sub">Clique em um cliente para abrir o painel dele, com pagamento.</p>' +
        (all.length ? all.map(function (x) {
          return '<div class="list-item" data-kind="' + x._kind + '" data-id="' + x.id + '"><div class="top"><div><h3>' + esc(x.nome) + '</h3><p class="muted small">' + esc(x.servico || '') + ' · ' + esc(x.tipo_evento || '') + ' · ' + fmtDate(x.data_evento) + '</p><p class="small">' + esc(x.telefone || x.whatsapp || '') + '</p></div><span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span></div></div>';
        }).join('') : '<p class="muted">Nenhuma solicitação ainda.</p>');
      $$('.list-item', body).forEach(function (el) {
        el.addEventListener('click', function () { openClient(el.dataset.kind, el.dataset.id); });
      });
    }

    if (P.view === 'calendario') {
      var m = P.calMonth, y = m.getFullYear(), mo = m.getMonth();
      var first = new Date(y, mo, 1), startDow = first.getDay(), days = new Date(y, mo + 1, 0).getDate();
      var label = first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      var cells = '';
      ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].forEach(function (d) { cells += '<div class="dow">' + d + '</div>'; });
      for (var i = 0; i < startDow; i++) cells += '<div></div>';
      for (var dnum = 1; dnum <= days; dnum++) {
        var iso = y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(dnum).padStart(2, '0');
        var evs = P.agendamentos.filter(function (x) { return x.data === iso; });
        var blk = P.bloqueadas.find(function (x) { return x.data === iso; });
        cells += '<div class="day' + (iso === todayISO() ? ' today' : '') + (blk ? ' blocked' : '') + '" data-date="' + iso + '">' + dnum +
          evs.map(function (e) { return '<div class="ev" style="background:' + esc(e.cor || '#B4A18A') + '">' + esc(e.titulo) + '</div>'; }).join('') +
          (blk ? '<div class="blk">Sem vaga</div>' : '') + '</div>';
      }
      body.innerHTML = '<h1>Calendário</h1><p class="sub">Clique em um dia para ver os eventos e marcar ou desmarcar “Sem vaga”. Datas marcadas ficam indisponíveis no formulário do cliente.</p>' +
        '<div style="display:flex;gap:10px;align-items:center;margin-bottom:16px"><button class="btn small ghost" id="cal-prev">←</button><strong style="text-transform:capitalize">' + label + '</strong><button class="btn small ghost" id="cal-next">→</button></div>' +
        '<div class="cal">' + cells + '</div><div id="cal-day" style="margin-top:18px"></div>';
      $('#cal-prev').addEventListener('click', function () { P.calMonth = new Date(y, mo - 1, 1); renderPanel(); });
      $('#cal-next').addEventListener('click', function () { P.calMonth = new Date(y, mo + 1, 1); renderPanel(); });
      $$('.cal .day', body).forEach(function (el) {
        el.addEventListener('click', function () { openDay(el.dataset.date); });
      });
    }

    if (P.view === 'manual') {
      body.innerHTML = '<h1>Cadastro manual</h1><p class="sub">Cadastre um cliente direto no painel.</p><div class="card">' +
        field('Nome *', input('m-nome', 'text', 'Nome do cliente', '', true), 'm-nome') +
        field('WhatsApp', input('m-wpp', 'tel', '(85) 99999-9999'), 'm-wpp') +
        field('E-mail', input('m-email', 'email', 'cliente@email.com'), 'm-email') +
        field('Serviço', '<select id="m-serv"><option value="videomaker">Videomaker</option><option value="storymaker">Storymaker</option></select>', 'm-serv') +
        field('Tipo de evento', input('m-tipo', 'text', 'Ex: Casamento'), 'm-tipo') +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">' + field('Data', '<input id="m-data" type="date" min="' + todayISO() + '">', 'm-data') + field('Horário', input('m-hora', 'time'), 'm-hora') + '</div>' +
        field('Observações', '<textarea id="m-obs" rows="3"></textarea>', 'm-obs') +
        '<button class="btn" id="m-save">Salvar cliente</button><div id="m-msg" style="margin-top:12px"></div></div>';
      $('#m-save').addEventListener('click', async function () {
        if (!val('m-nome')) { msg($('#m-msg'), 'Informe o nome do cliente.', 'warn'); return; }
        var r = await sb.from('clientes').insert({ nome: val('m-nome'), whatsapp: val('m-wpp') || null, telefone: val('m-wpp') || null, email: val('m-email') || null, servico: val('m-serv'), tipo_evento: val('m-tipo') || null, data_evento: val('m-data') || null, horario: val('m-hora') || null, observacoes: val('m-obs') || null });
        if (r.error) { msg($('#m-msg'), 'Não foi possível salvar: ' + esc(r.error.message), 'warn'); return; }
        msg($('#m-msg'), 'Cliente cadastrado.', 'ok');
        await loadPanel();
      });
    }

    if (P.view === 'ajustes') {
      body.innerHTML = '<h1>Ajustes</h1><p class="sub">WhatsApp, senha e acesso de outras pessoas ao painel.</p>' +
        '<div class="card" style="margin-bottom:16px"><h3>Contato</h3><p style="margin-top:8px">WhatsApp: <strong>(85) 99128-7756</strong></p><p>Instagram: <a href="https://www.instagram.com/raystorymakerr/" target="_blank" rel="noopener">@raystorymakerr</a></p><p class="muted small">Para trocar o WhatsApp ou o Instagram, edite o arquivo config.js no repositório.</p></div>' +
        '<div class="card" style="margin-bottom:16px"><h3>Trocar minha senha</h3><form id="chg-form" style="margin-top:12px"><div class="field"><label>Nova senha</label><input id="chg-pass" type="password" required minlength="6"></div><button class="btn" type="submit">Salvar nova senha</button></form><div id="chg-msg" style="margin-top:12px"></div></div>' +
        '<div class="card"><h3>Equipe — convidar outra pessoa para o painel</h3><p class="muted small" style="margin:6px 0 14px">Cadastre o e-mail da pessoa. Ela recebe um e-mail para confirmar a conta e gerar a própria senha — você não precisa criar senha para ela.</p>' +
        '<div class="field"><label>Nome da pessoa</label><input id="inv-nome" type="text" placeholder="Ex: Ana Souza"></div>' +
        '<div class="field"><label>E-mail *</label><input id="inv-email" type="email" placeholder="pessoa@email.com"></div>' +
        '<button class="btn" id="inv-send">Enviar convite por e-mail</button><div id="inv-msg" style="margin-top:12px"></div>' +
        '<h3 style="margin-top:24px">Convites enviados</h3><div id="inv-list" style="margin-top:10px">' +
        (P.convites.length ? P.convites.map(function (c) { return '<p class="small">' + esc(c.nome || '') + ' — ' + esc(c.email) + ' · <span class="tag">' + esc(c.status) + '</span></p>'; }).join('') : '<p class="muted small">Nenhum convite enviado ainda.</p>') + '</div></div>';
      $('#chg-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var r = await sb.auth.updateUser({ password: val('chg-pass') });
        msg($('#chg-msg'), r.error ? 'Não foi possível trocar: ' + esc(r.error.message) : 'Senha alterada.', r.error ? 'warn' : 'ok');
      });
      $('#inv-send').addEventListener('click', invitePerson);
    }
  }

  /* Convidar: cria o usuário no Auth (senha temporária aleatória, que ninguém
     usa) e envia o e-mail de recuperação para a pessoa gerar a própria senha. */
  async function invitePerson() {
    var nome = val('inv-nome'), email = val('inv-email');
    if (!email) { msg($('#inv-msg'), 'Informe o e-mail da pessoa.', 'warn'); return; }
    var btn = $('#inv-send'); btn.disabled = true; btn.textContent = 'Enviando…';
    var temp = Array.from(crypto.getRandomValues(new Uint8Array(18))).map(function (b) { return 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 56]; }).join('');
    var su = await sb.auth.signUp({ email: email, password: temp, options: { data: { nome: nome, papel: 'equipe' }, emailRedirectTo: location.origin + location.pathname } });
    if (su.error) {
      msg($('#inv-msg'), 'Não foi possível convidar: ' + esc(su.error.message), 'warn');
      btn.disabled = false; btn.textContent = 'Enviar convite por e-mail'; return;
    }
    var rec = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    await sb.from('convites').insert({ nome: nome || null, email: email, status: 'convite_enviado', convidado_por: P.user ? P.user.email : null });
    msg($('#inv-msg'), rec.error
      ? 'Conta criada, mas o e-mail de senha não pôde ser enviado agora: ' + esc(rec.error.message) + '. Peça para a pessoa usar “Esqueci a senha” na tela de login.'
      : 'Convite enviado para <strong>' + esc(email) + '</strong>. A pessoa vai receber um e-mail para confirmar a conta e gerar a própria senha.',
      rec.error ? 'warn' : 'ok');
    btn.disabled = false; btn.textContent = 'Enviar convite por e-mail';
    await loadPanel();
  }

  async function openDay(iso) {
    var evs = P.agendamentos.filter(function (x) { return x.data === iso; });
    var blk = P.bloqueadas.find(function (x) { return x.data === iso; });
    var box = $('#cal-day');
    box.innerHTML = '<div class="card"><h3>' + fmtDate(iso) + '</h3>' +
      (evs.length ? evs.map(function (e) { return '<p style="margin-top:8px"><span class="dot" style="background:' + esc(e.cor || '#B4A18A') + '"></span>' + esc(e.titulo) + (e.horario ? ' às ' + esc(e.horario) : '') + '</p>'; }).join('') : '<p class="muted small" style="margin-top:8px">Sem eventos neste dia.</p>') +
      '<p style="margin-top:12px">' + (blk ? '<strong style="color:var(--red)">Sem vaga neste dia.</strong> ' + esc(blk.motivo || '') + ' A data está indisponível no formulário do cliente.' : 'Dia disponível para novos pedidos.') + '</p>' +
      '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn small ' + (blk ? 'ghost' : 'danger') + '" id="toggle-block">' + (blk ? 'Liberar data' : 'Marcar Sem vaga') + '</button></div></div>';
    $('#toggle-block').addEventListener('click', async function () {
      if (blk) { await sb.from('datas_bloqueadas').delete().eq('id', blk.id); }
      else { await sb.from('datas_bloqueadas').insert({ data: iso, motivo: 'Sem vaga' }); }
      await loadPanel(); renderPanel(); openDay(iso);
    });
  }

  /* Popup do cliente + pagamento */
  async function openClient(kind, id) {
    var x = (kind === 'proposta' ? P.propostas : P.clientes).find(function (i) { return i.id === id; });
    if (!x) return;
    var payQ = kind === 'proposta'
      ? await sb.from('pagamentos').select('*').eq('proposta_id', id).order('created_at', { ascending: false }).limit(1)
      : await sb.from('pagamentos').select('*').eq('cliente_id', id).order('created_at', { ascending: false }).limit(1);
    var pay = (payQ.data && payQ.data[0]) || { total: x.pacote_valor || 0, pago: 0, parcelas: 1, parcelas_pagas: 0, forma_pagamento: 'Pix', valor_parcela: x.pacote_valor || 0 };
    var pendente = Math.max(0, Number(pay.total || 0) - Number(pay.pago || 0));
    var pct = pay.total > 0 ? Math.round(100 * Number(pay.pago || 0) / Number(pay.total)) : 0;
    var modal = $('#modal-body');
    modal.innerHTML = '<h2>Painel de ' + esc(x.nome) + '</h2><p class="muted small">' + esc(x.servico || '') + ' · <span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span></p>' +
      '<dl style="margin-top:14px">' +
      '<div class="kv"><dt>Evento</dt><dd>' + esc(x.tipo_evento || '—') + '</dd></div>' +
      '<div class="kv"><dt>Data</dt><dd>' + fmtDate(x.data_evento) + (x.horario ? ' às ' + esc(x.horario) : '') + '</dd></div>' +
      '<div class="kv"><dt>WhatsApp</dt><dd>' + esc(x.telefone || x.whatsapp || '—') + '</dd></div>' +
      '<div class="kv"><dt>E-mail</dt><dd>' + esc(x.email || '—') + '</dd></div>' +
      '<div class="kv"><dt>Pacote</dt><dd>' + (x.pacote ? x.pacote + ' vídeos · ' + brl(x.pacote_valor) : '—') + '</dd></div>' +
      '<div class="kv"><dt>Tema</dt><dd>' + esc(x.tema || '—') + '</dd></div>' +
      '<div class="kv"><dt>Playlist</dt><dd>' + (x.playlist_spotify ? '<a href="' + esc(x.playlist_spotify) + '" target="_blank" rel="noopener">Abrir no Spotify</a>' : '—') + '</dd></div>' +
      '<div class="kv"><dt>Observações</dt><dd>' + esc(x.observacoes || '—') + '</dd></div></dl>' +
      '<div class="paybox"><h3>Pagamento</h3>' +
      '<div class="paybar"><i style="width:' + pct + '%"></i></div><p class="small">' + pct + '% pago · Pendente: <strong>' + brl(pendente) + '</strong></p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">' +
      field('Valor total (R$)', input('pay-total', 'number', '0', pay.total, false), 'pay-total') +
      field('Já foi pago (R$)', input('pay-pago', 'number', '0', pay.pago, false), 'pay-pago') +
      field('Quantas parcelas', input('pay-parc', 'number', '1', pay.parcelas, false), 'pay-parc') +
      field('Parcelas pagas', input('pay-parc-pagas', 'number', '0', pay.parcelas_pagas, false), 'pay-parc-pagas') +
      '</div>' + field('Forma de pagamento', '<select id="pay-forma"><option' + (pay.forma_pagamento === 'Pix' ? ' selected' : '') + '>Pix</option><option' + (pay.forma_pagamento === 'Crédito' ? ' selected' : '') + '>Crédito</option><option' + (pay.forma_pagamento === 'Pix e Crédito' ? ' selected' : '') + '>Pix e Crédito</option></select>', 'pay-forma') +
      '<p class="small muted">Valor por parcela: <strong id="pay-vp">' + brl(pay.valor_parcela || (pay.total / Math.max(1, pay.parcelas))) + '</strong></p>' +
      '<button class="btn" id="pay-save">Salvar pagamento</button> <button class="btn ghost small" id="pay-close">Fechar</button>' +
      '<div id="pay-msg" style="margin-top:10px"></div></div>' +
      (kind === 'proposta' ? '<div style="display:flex;gap:10px;margin-top:16px"><button class="btn small" id="st-confirm">Confirmar</button><button class="btn small ghost" id="st-pend">Pendente</button></div>' : '');
    $('#modal-back').classList.remove('hidden');
    $('#pay-close').addEventListener('click', closeModal);
    $('#modal-back').addEventListener('click', function (e) { if (e.target.id === 'modal-back') closeModal(); });
    ['pay-total', 'pay-parc'].forEach(function (i) {
      $('#' + i).addEventListener('input', function () {
        var t = parseFloat(val('pay-total')) || 0, n = parseInt(val('pay-parc'), 10) || 1;
        $('#pay-vp').textContent = brl(t / n);
      });
    });
    $('#pay-save').addEventListener('click', async function () {
      var total = parseFloat(val('pay-total')) || 0, pago = parseFloat(val('pay-pago')) || 0;
      var parc = parseInt(val('pay-parc'), 10) || 1, pp = parseInt(val('pay-parc-pagas'), 10) || 0;
      var row = { total: total, pago: pago, parcelas: parc, parcelas_pagas: pp, forma_pagamento: val('pay-forma'), valor_parcela: total / parc, updated_at: new Date().toISOString() };
      if (kind === 'proposta') row.proposta_id = id; else row.cliente_id = id;
      var r;
      if (pay.id) { r = await sb.from('pagamentos').update(row).eq('id', pay.id); }
      else { r = await sb.from('pagamentos').insert(row); }
      msg($('#pay-msg'), r.error ? 'Não foi possível salvar: ' + esc(r.error.message) : 'Pagamento salvo.', r.error ? 'warn' : 'ok');
      if (!r.error) await loadPanel();
    });
    var sc = $('#st-confirm');
    if (sc) sc.addEventListener('click', async function () {
      await sb.from('propostas').update({ status: 'confirmada' }).eq('id', id);
      if (x.data_evento) {
        await sb.from('agendamentos').insert({ titulo: (x.tipo_evento || 'Evento') + ' — ' + (x.servico === 'videomaker' ? 'Videomaker' : 'Storymaker'), descricao: x.nome, data: x.data_evento, horario: x.horario, cor: x.cor || '#B4A18A', proposta_id: id });
      }
      await loadPanel(); closeModal(); renderPanel();
    });
    var sp = $('#st-pend');
    if (sp) sp.addEventListener('click', async function () {
      await sb.from('propostas').update({ status: 'pendente' }).eq('id', id);
      await loadPanel(); closeModal(); renderPanel();
    });
  }
  function closeModal() { $('#modal-back').classList.add('hidden'); }

  /* ================= INÍCIO ================= */
  sb.auth.getSession().then(function (r) {
    if (r.data && r.data.session && r.data.session.user) { enterPanel(r.data.session.user); }
    else { show('view-form'); renderStep(); }
  });
  renderStep();
})();
