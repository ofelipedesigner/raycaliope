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
  // Cor vinda do banco só pode ser hexadecimal: nada de injeção em style="...".
  function safeColor(c) { var s = String(c || ''); return /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(s) ? s : '#B4A18A'; }
  // URL vinda do cliente só vira link se for http(s): bloqueia "javascript:".
  function safeHttpUrl(u) { var s = String(u || '').trim(); return /^https?:\/\//i.test(s) ? s : null; }
  function brl(n) { return 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtDate(d) { if (!d) return 'A combinar'; var p = String(d).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d; }
  // Data local (não UTC): toISOString() erra o dia à noite no Brasil (UTC-3).
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDaysISO(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // Normaliza telefone para wa.me: evita "55" duplicado quando o número já tem DDI.
  function waLink(phone) { var d = String(phone || '').replace(/\D/g, ''); if (!d) return null; if (d.indexOf('55') !== 0) d = '55' + d; return 'https://wa.me/' + d; }
  function show(id) { ['view-form', 'view-login', 'view-panel'].forEach(function (v) { $('#' + v).classList.toggle('hidden', v !== id); }); window.scrollTo(0, 0); }
  function msg(el, text, kind) { if (!el) return; el.innerHTML = text ? '<div class="alert ' + (kind || '') + '">' + text + '</div>' : ''; }

  /* ================= FORMULÁRIO ================= */
  // CORREÇÃO CRÍTICA: os passos recriam o HTML a cada navegação. Sem salvar os
  // dados em F.data, tudo que o cliente digitou sumia ao avançar/voltar e o
  // envio falhava (nome vazio). Agora cada campo é salvo antes de trocar de
  // passo e pré-preenchido ao voltar.
  var F = { step: 1, servico: null, pacote: null, dataDisponivel: true, aCombinar: false, consentimento: false, enviando: false, data: {} };
  var stepBody = $('#step-body');
  var FORM_FIELDS = { nome: 'f-nome', wpp: 'f-wpp', email: 'f-email', tipo: 'f-tipo', data: 'f-data', hora: 'f-hora', horas: 'f-horas', local: 'f-local', ambiente: 'f-ambiente', formato: 'f-formato', musica: 'f-musica', playlist: 'f-playlist', tema: 'f-tema', roteiro: 'f-roteiro', qtd: 'f-qtd', prazo: 'f-prazo', brutos: 'f-brutos', estilo: 'f-estilo', audio: 'f-audio', wifi: 'f-wifi', insta: 'f-insta', obs: 'f-obs', hp: 'f-honeypot' };
  function saveForm() { Object.keys(FORM_FIELDS).forEach(function (k) { var el = $('#' + FORM_FIELDS[k]); if (el) F.data[k] = el.value.trim(); }); }
  function sel(id, options, current, placeholder) {
    var h = '<select id="' + id + '">';
    if (placeholder) h += '<option value="">' + esc(placeholder) + '</option>';
    options.forEach(function (o) { var v = typeof o === 'string' ? o : o.value; var l = typeof o === 'string' ? o : o.label; h += '<option value="' + esc(v) + '"' + (current === v ? ' selected' : '') + '>' + esc(l) + '</option>'; });
    return h + '</select>';
  }

  function setStep(n) {
    saveForm();
    F.step = n;
    $$('#steps .step').forEach(function (s) {
      var i = parseInt(s.dataset.step, 10);
      s.classList.toggle('active', i === n);
      s.classList.toggle('done', i < n);
    });
    renderStep();
  }

  function field(label, inner, id) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + inner + '</div>'; }
  function input(id, type, ph, val, req) { return '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '" value="' + esc(val || '') + '"' + (req ? ' required' : '') + '>'; }
  function val(id) { var el = $('#' + id); return el ? el.value.trim() : ''; }

  function renderStep() {
    if (F.step === 1) {
      stepBody.innerHTML =
        '<h2>O que você precisa?</h2><p class="muted" style="margin:6px 0 20px">Escolha o serviço para continuar.</p>' +
        '<div class="choice">' +
        '<div class="choice-card' + (F.servico === 'videomaker' ? ' sel' : '') + '" data-serv="videomaker"><div class="ic">▶</div><h3>Videomaker</h3><p>Vídeo profissional do seu evento, com roteiro e edição cinematográfica.</p></div>' +
        '<div class="choice-card' + (F.servico === 'storymaker' ? ' sel' : '') + '" data-serv="storymaker"><div class="ic">✦</div><h3>Storymaker</h3><p>Captação e edição em tempo real, durante o evento, para postar na hora.</p></div>' +
        '</div>' +
        '<div class="navrow"><button class="btn" id="to-step2" ' + (F.servico ? '' : 'disabled') + '>Continuar →</button></div>';
      $$('.choice-card', stepBody).forEach(function (c) {
        c.addEventListener('click', function () { F.servico = c.dataset.serv; renderStep(); });
      });
      $('#to-step2').addEventListener('click', function () { setStep(2); });
    }

    if (F.step === 2) {
      var d = F.data;
      stepBody.innerHTML =
        '<h2>Seu evento</h2><p class="muted" style="margin:6px 0 20px">Conte os detalhes para a proposta.</p>' +
        field('Seu nome *', input('f-nome', 'text', 'Nome completo', d.nome || '', true), 'f-nome') +
        field('WhatsApp *', input('f-wpp', 'tel', '(85) 99999-9999', d.wpp || '', true), 'f-wpp') +
        field('E-mail', input('f-email', 'email', 'voce@email.com', d.email || ''), 'f-email') +
        field('Tipo de evento *', sel('f-tipo', ['Casamento', 'Aniversário', 'Formatura', 'Evento corporativo', 'Show / Festa', 'Ensaio / Making of', 'Outro'], d.tipo || '', 'Selecione…'), 'f-tipo') +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">' +
        field('Data do evento', '<input id="f-data" type="date" min="' + todayISO() + '" value="' + esc(d.data || '') + '">', 'f-data') +
        field('Horário', input('f-hora', 'time', '', d.hora || ''), 'f-hora') + '</div>' +
        field('Duração da captação (horas)', input('f-horas', 'number', 'Ex: 4', d.horas || '', false), 'f-horas') +
        field('Local — cidade / bairro', input('f-local', 'text', 'Ex: Fortaleza — Meireles', d.local || ''), 'f-local') +
        field('Ambiente', sel('f-ambiente', ['Interno', 'Externo', 'Interno e externo'], d.ambiente || '', 'Selecione…'), 'f-ambiente') +
        field('Formato dos vídeos', sel('f-formato', ['Vertical 9:16 (Reels / TikTok)', 'Horizontal 16:9', 'Ambos'], d.formato || '', 'Selecione…'), 'f-formato') +
        '<div id="disp-msg"></div>' +
        // Honeypot anti-spam: campo invisível para humanos; robô que preenche
        // tem o envio descartado (ver sendProposta). Nunca peça para preencher.
        '<div aria-hidden="true" style="position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden"><label for="f-honeypot">Site</label><input id="f-honeypot" name="website" type="text" autocomplete="off" tabindex="-1"></div>' +
        '<div class="navrow"><button class="btn ghost" id="back1">← Voltar</button><button class="btn" id="to-step3">Continuar →</button></div>';
      $('#back1').addEventListener('click', function () { setStep(1); });
      $('#f-data').addEventListener('change', checkDate);
      if (d.data) checkDate();
      $('#to-step3').addEventListener('click', function () {
        saveForm();
        if (!F.data.nome || !F.data.wpp) { msg($('#form-msg'), 'Preencha seu nome e WhatsApp para continuar.', 'warn'); return; }
        if (!F.dataDisponivel && !F.aCombinar) { msg($('#form-msg'), 'Essa data não está mais disponível. Escolha outra data ou marque “a combinar”.', 'warn'); return; }
        msg($('#form-msg'), '');
        setStep(3);
      });
    }

    if (F.step === 3) {
      var d3 = F.data;
      var isWedding = d3.tipo === 'Casamento';
      var html = '<h2>Detalhes da entrega</h2><p class="muted" style="margin:6px 0 20px">' + (F.servico === 'storymaker' ? 'Realtime — captação e edição durante o evento.' : 'Videomaker — vídeo profissional do evento.') + '</p>';
      if (isWedding) {
        html += '<div class="alert">Casamento — conte sobre a trilha sonora do vídeo.</div>' +
          field('Estilo de música', input('f-musica', 'text', 'Ex: romântica, acústica, pop', d3.musica || ''), 'f-musica') +
          field('Link da playlist no Spotify', input('f-playlist', 'url', 'https://open.spotify.com/playlist/…', d3.playlist || ''), 'f-playlist');
      }
      if (F.servico === 'videomaker') {
        html += field('Tema do vídeo', '<textarea id="f-tema" rows="3" placeholder="Conte o tema, a história que você quer contar…">' + esc(d3.tema || '') + '</textarea>', 'f-tema') +
          field('Roteiro', sel('f-roteiro', ['Preciso de roteiro (a Ray cria a partir do tema)', 'Já tenho o roteiro pronto', 'Só execução e direção'], d3.roteiro || '', 'Selecione…'), 'f-roteiro') +
          '<label>Escolha o pacote *</label><div class="packages">' +
          PACKAGES.map(function (p, i) {
            return '<div class="pkg' + (F.pacote === i ? ' sel' : '') + '" data-pkg="' + i + '"><div class="qty">' + p.videos + ' <span>VÍDEOS</span></div><div class="sub">Captação e edição</div><div class="price">' + brl(p.valor) + '</div></div>';
          }).join('') + '</div>';
      }
      if (F.servico === 'storymaker') {
        html += '<h3 style="margin:18px 0 10px">1 · Escopo e formato</h3>' +
          field('Quantos vídeos editados você precisa?', input('f-qtd', 'number', 'Ex: 3 Reels durante o evento + 1 resumo', d3.qtd || ''), 'f-qtd') +
          '<h3 style="margin:18px 0 10px">2 · Entregáveis e prazo</h3>' +
          field('Tempo máximo de entrega de cada vídeo', input('f-prazo', 'text', 'Ex: a cada 1 hora, ou tudo no encerramento', d3.prazo || ''), 'f-prazo') +
          field('Precisa dos arquivos brutos (sem edição)?', sel('f-brutos', ['Sim', 'Não'], d3.brutos || '', 'Selecione…'), 'f-brutos') +
          '<h3 style="margin:18px 0 10px">3 · Estilo e logística</h3>' +
          field('Referência ou estilo esperado', '<textarea id="f-estilo" rows="2" placeholder="Mais dinâmico com transições, depoimentos, bastidores…">' + esc(d3.estilo || '') + '</textarea>', 'f-estilo') +
          field('Captação de áudio / falas ou só imagens com trilha?', sel('f-audio', ['Áudio e falas (levar microfone sem fio)', 'Só imagens com trilha sonora'], d3.audio || '', 'Selecione…'), 'f-audio') +
          field('O local tem Wi-Fi rápido ou sinal 5G estável?', sel('f-wifi', ['Sim, Wi-Fi rápido', 'Sim, 5G estável', 'Não / instável', 'Não sei'], d3.wifi || '', 'Selecione…'), 'f-wifi') +
          field('Como a Ray entrega os vídeos?', sel('f-insta', [{ value: 'acesso', label: 'A Ray acessa meu Instagram e posta' }, { value: 'enviar_arquivos', label: 'A Ray me envia os arquivos para eu postar em ordem' }], d3.insta || '', 'Selecione…'), 'f-insta');
      }
      html += field('Observações — o que você quer na entrega?', '<textarea id="f-obs" rows="3" placeholder="Conte o que é importante para você…">' + esc(d3.obs || '') + '</textarea>', 'f-obs') +
        '<div class="navrow"><button class="btn ghost" id="back2">← Voltar</button><button class="btn" id="to-step4">Ver proposta →</button></div>';
      stepBody.innerHTML = html;
      $$('.pkg', stepBody).forEach(function (p) { p.addEventListener('click', function () { saveForm(); F.pacote = parseInt(p.dataset.pkg, 10); renderStep(); }); });
      $('#back2').addEventListener('click', function () { setStep(2); });
      $('#to-step4').addEventListener('click', function () {
        saveForm();
        if (F.servico === 'videomaker' && F.pacote == null) { msg($('#form-msg'), 'Escolha um pacote para ver a proposta.', 'warn'); return; }
        msg($('#form-msg'), '');
        setStep(4);
      });
    }

    if (F.step === 4) {
      var pkg = F.pacote != null ? PACKAGES[F.pacote] : null;
      var d4 = F.data;
      var rows = [
        ['Serviço', F.servico === 'videomaker' ? 'Videomaker' : 'Storymaker'],
        ['Nome', d4.nome || '—'], ['WhatsApp', d4.wpp || '—'],
        ['Evento', d4.tipo || '—'],
        ['Data', F.aCombinar ? 'A combinar' : fmtDate(d4.data)],
        ['Horário', d4.hora || '—'], ['Duração', d4.horas ? d4.horas + 'h' : '—'],
        ['Local', d4.local || '—']
      ];
      var html = '<h2>Confira sua proposta</h2><p class="muted" style="margin:6px 0 16px">Revise antes de enviar.</p><div class="summary">' +
        rows.map(function (r) { return '<div class="row"><span class="muted">' + r[0] + '</span><strong>' + esc(r[1]) + '</strong></div>'; }).join('') +
        (pkg ? '<div class="row total"><span>Orçamento</span><span>' + pkg.videos + ' vídeos · ' + brl(pkg.valor) + '</span></div>' : '') +
        '</div>';
      if (F.servico === 'storymaker') {
        html += '<div class="alert" style="margin-top:18px">Storymaker tem orçamento direto com a Ray. Ao enviar, você também pode falar com ela no WhatsApp com a mensagem do pedido já pronta.</div>';
      }
      // LGPD: consentimento explícito antes do envio. Sem ele, o botão de
      // envio é bloqueado em sendProposta e a RPC rejeita (p_consentimento).
      html += '<label style="display:flex;gap:8px;align-items:flex-start;text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);margin-top:18px"><input type="checkbox" id="f-consent" style="width:auto;margin-top:3px;flex-shrink:0"' + (F.consentimento ? ' checked' : '') + '> Concordo com o uso dos meus dados para orçamento</label>';
      html += '<div class="navrow"><button class="btn ghost" id="back3">← Voltar</button>' +
        '<button class="btn" id="send-proposta">' + (F.servico === 'storymaker' ? 'Enviar e falar no WhatsApp' : 'Enviar proposta') + '</button></div>';
      stepBody.innerHTML = html;
      var consentBox = $('#f-consent');
      if (consentBox) consentBox.addEventListener('change', function () { F.consentimento = consentBox.checked; });
      $('#back3').addEventListener('click', function () { setStep(3); });
      $('#send-proposta').addEventListener('click', sendProposta);
    }
  }

  /* Data indisponível: a RPC dias_bloqueados() devolve as datas sem vaga
     (bloqueadas pela Ray + dias lotados). O cliente anônimo NÃO lê mais as
     tabelas agendamentos/datas_bloqueadas diretamente. */
  async function isDataBloqueada(d) {
    try {
      var r = await sb.rpc('dias_bloqueados');
      if (r.error || !r.data) return null; // sem conexão ou RPC ausente: não bloqueia aqui
      return r.data.some(function (row) { return row.data === d; });
    } catch (e) { return null; }
  }
  async function checkDate() {
    var d = val('f-data');
    var box = $('#disp-msg');
    F.dataDisponivel = true; F.aCombinar = false;
    if (d) F.data.data = d;
    if (!d) { if (box) box.innerHTML = ''; return; }
    var bloqueada = await isDataBloqueada(d);
    if (bloqueada === null) return; // sem conexão: deixa seguir, a Ray confirma depois
    if (bloqueada) {
      F.dataDisponivel = false;
      if (box) box.innerHTML = '<div class="alert warn"><strong>Essa data não está mais disponível.</strong> A Ray não tem mais vaga nesse dia. Escolha outra data ou marque “a combinar”.</div>' +
        '<label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink)"><input type="checkbox" id="f-acombinar" style="width:auto"> Quero deixar a data <strong>&nbsp;a combinar</strong> com a Ray</label>';
      var cb = $('#f-acombinar');
      if (cb) cb.addEventListener('change', function () { F.aCombinar = cb.checked; });
    } else if (box) {
      box.innerHTML = '<div class="alert ok">Data disponível ✓</div>';
    }
  }

  /* Anti-spam (cliente): mínimo de 60 s entre envios do mesmo navegador.
     O limite de verdade é do servidor — a RPC limita a 5/hora por contato. */
  var ULTIMO_ENVIO_KEY = 'ray_last_proposta_ts';
  var INTERVALO_MIN_MS = 60000;
  function ultimoEnvio() { try { return parseInt(localStorage.getItem(ULTIMO_ENVIO_KEY) || '0', 10) || 0; } catch (e) { return 0; } }
  function registrarEnvio() { try { localStorage.setItem(ULTIMO_ENVIO_KEY, String(Date.now())); } catch (e) { /* sem localStorage: segue sem o intervalo */ } }

  async function sendProposta() {
    if (F.enviando) return; // bloqueia duplo clique / duplo envio
    var btn = $('#send-proposta');
    var d = F.data;
    // Honeypot: se o campo invisível foi preenchido, é robô. Descarta o
    // envio em silêncio (mostra a tela de sucesso para não denunciar o filtro).
    if ((d.hp || val('f-honeypot'))) { showSuccessScreen(d); return; }
    // LGPD: sem consentimento marcado, não envia.
    if (!F.consentimento) {
      msg($('#form-msg'), 'Marque a caixa de consentimento — “Concordo com o uso dos meus dados para orçamento” — para enviar.', 'warn');
      return;
    }
    // Intervalo mínimo de 60 s entre envios do mesmo navegador.
    var falta = INTERVALO_MIN_MS - (Date.now() - ultimoEnvio());
    if (falta > 0) {
      msg($('#form-msg'), 'Aguarde ' + Math.ceil(falta / 1000) + ' segundos antes de enviar outra proposta.', 'warn');
      return;
    }
    F.enviando = true;
    btn.disabled = true; btn.textContent = 'Enviando…';
    // Reconfere a disponibilidade no envio (a verificação do passo 2 é
    // assíncrona e a data pode ter sido bloqueada enquanto o cliente preenchia).
    if (d.data && !F.aCombinar) {
      var bloqueada = await isDataBloqueada(d.data);
      if (bloqueada) {
        msg($('#form-msg'), 'Essa data acabou de ficar indisponível. Volte e escolha outra data ou marque “a combinar”.', 'warn');
        btn.disabled = false; btn.textContent = 'Enviar proposta'; F.enviando = false; return;
      }
    }
    var pkg = F.pacote != null ? PACKAGES[F.pacote] : null;
    registrarEnvio();
    // Criação via RPC criar_proposta: o servidor fixa pacote_valor (4=800,
    // 8=1200, 12=1500), força status='nova', exige consentimento e limita
    // a 5 envios/hora por contato. O cliente NÃO envia pacote_valor nem status.
    var r = await sb.rpc('criar_proposta', {
      p_nome: d.nome,
      p_email: d.email || null,
      p_telefone: d.wpp || null,
      p_whatsapp: d.wpp || null,
      p_servico: F.servico,
      p_tipo_evento: d.tipo || null,
      p_data_evento: F.aCombinar ? null : (d.data || null),
      p_horario: d.hora || null,
      p_horas: d.horas ? parseInt(d.horas, 10) : null,
      p_local_evento: d.local || null,
      p_ambiente: d.ambiente || null,
      p_formato: d.formato || null,
      p_observacoes: d.obs || null,
      p_tipo_musica: d.musica || null,
      p_playlist_spotify: d.playlist || null,
      p_tema: d.tema || null,
      p_precisa_roteiro: d.roteiro || null,
      p_pacote: pkg ? pkg.videos : null,
      p_qtd_videos: d.qtd ? parseInt(d.qtd, 10) : null,
      p_prazo_entrega: d.prazo || null,
      p_precisa_brutos: d.brutos === 'Sim' ? true : (d.brutos === 'Não' ? false : null),
      p_referencia_estilo: d.estilo || null,
      p_captacao_audio: d.audio || null,
      p_wifi_5g: d.wifi || null,
      p_instagram_acesso: d.insta || null,
      p_respostas: { a_combinar: F.aCombinar },
      p_consentimento: true
    });
    if (r.error) {
      var m = String((r.error && r.error.message) || '').toLowerCase();
      msg($('#form-msg'), (m.indexOf('limite') !== -1 || m.indexOf('hora') !== -1 || m.indexOf('muitas') !== -1)
        ? 'Você já enviou várias propostas nesta hora. Aguarde um pouco e tente novamente, ou fale com a Ray no WhatsApp.'
        : 'Não foi possível enviar agora. Tente novamente ou fale com a Ray no WhatsApp.', 'warn');
      btn.disabled = false; btn.textContent = 'Enviar proposta'; F.enviando = false; return;
    }
    F.enviando = false;
    showSuccessScreen(d);
  }

  function showSuccessScreen(d) {
    var texto = 'Olá, Ray! Sou ' + (d.nome || '') + ' e quero um orçamento de ' + (F.servico === 'videomaker' ? 'videomaker' : 'storymaker') +
      ' para ' + (d.tipo || 'meu evento') + ' em ' + ((F.aCombinar || !d.data) ? 'data a combinar' : fmtDate(d.data)) + '.';
    stepBody.innerHTML = '<h2>Proposta enviada!</h2><p style="margin:10px 0 20px">Obrigada! A Ray recebeu seu pedido e vai retornar no seu WhatsApp.</p>' +
      '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto) + '">Falar com a Ray no WhatsApp</a>' +
      '<div style="margin-top:14px"><button class="btn ghost" id="again-proposta">Fazer outro pedido</button></div>';
    msg($('#form-msg'), '');
    $('#again-proposta').addEventListener('click', function () { location.reload(); });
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
      if (!u.data || !u.data.user) { msg($('#login-msg'), 'Senha salva. Agora entre com seu e-mail e sua nova senha.', 'ok'); return; }
      enterPanel(u.data.user);
    });
  }

  /* ================= PAINEL ================= */
  var P = { user: null, view: 'inicio', propostas: [], clientes: [], agendamentos: [], bloqueadas: [], convites: [], pagamentos: [], calMonth: new Date(), cliFilter: 'todos', cliQuery: '' };

  // Página de clientes: junta propostas + cadastro manual e calcula a situação
  // de pagamento de cada um a partir da tabela pagamentos.
  function payStatusFor(kind, id, x) {
    var pay = null;
    for (var i = 0; i < P.pagamentos.length; i++) {
      var pg = P.pagamentos[i];
      if ((kind === 'proposta' && pg.proposta_id === id) || (kind === 'cliente' && pg.cliente_id === id)) { pay = pg; break; }
    }
    if (!pay || !Number(pay.total)) return { key: 'sem_pagamento', label: 'Sem pagamento', pendente: 0, total: 0, pago: 0 };
    var pendente = Math.max(0, Number(pay.total) - Number(pay.pago || 0));
    if (pendente <= 0) return { key: 'completo', label: 'Pagamento completo', pendente: 0, total: Number(pay.total), pago: Number(pay.pago || 0) };
    return { key: 'pendente', label: 'Pendente ' + brl(pendente), pendente: pendente, total: Number(pay.total), pago: Number(pay.pago || 0) };
  }
  function isAtivo(x) { return x.status !== 'concluida' && x.status !== 'cancelada'; }
  function matchCliFilter(x, filtro, q) {
    if (q) {
      var hay = ((x.nome || '') + ' ' + (x.telefone || '') + ' ' + (x.whatsapp || '') + ' ' + (x.tipo_evento || '')).toLowerCase();
      if (hay.indexOf(q.toLowerCase()) === -1) return false;
    }
    if (filtro === 'todos') return true;
    if (filtro === 'ativos') return x._ativo;
    if (filtro === 'inativos') return !x._ativo;
    if (filtro === 'pendente' || filtro === 'completo' || filtro === 'sem_pagamento') return x._pay.key === filtro;
    if (filtro === 'videomaker' || filtro === 'storymaker') return x.servico === filtro;
    if (filtro === 'a_combinar') return !x.data_evento || x.status === 'a_combinar';
    return true;
  }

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
    var pg = await sb.from('pagamentos').select('*').order('created_at', { ascending: false });
    P.propostas = p.data || []; P.clientes = c.data || []; P.agendamentos = a.data || []; P.bloqueadas = b.data || []; P.convites = v.data || []; P.pagamentos = pg.data || [];
    var novas = P.propostas.filter(function (x) { return x.status === 'nova'; }).length;
    $('#badge-novas').textContent = novas ? novas + ' novas' : '';
  }

  function renderPanel() {
    var body = $('#panel-body');
    if (P.view === 'inicio') {
      var hoje = todayISO();
      var fimISO = addDaysISO(7);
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
      // Resumo financeiro (substitui a planilha): a receber e já recebido
      var aReceber = 0, recebido = 0;
      P.pagamentos.forEach(function (pg) { aReceber += Math.max(0, Number(pg.total || 0) - Number(pg.pago || 0)); recebido += Number(pg.pago || 0); });
      var bloqueadasFuturas = P.bloqueadas.filter(function (x) { return x.data >= hoje; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
      body.innerHTML = '<h1>Olá, Ray</h1><p class="sub">Prévia da semana e novas solicitações.</p>' + alertaLotadas +
        '<div class="grid3"><div class="stat"><div class="n">' + P.propostas.filter(function (x) { return x.status === 'nova'; }).length + '</div><div class="l">Novas solicitações</div></div>' +
        '<div class="stat"><div class="n">' + semana.length + '</div><div class="l">Eventos nos próximos 7 dias</div></div>' +
        '<div class="stat"><div class="n">' + P.bloqueadas.filter(function (x) { return x.data >= hoje; }).length + '</div><div class="l">Datas bloqueadas</div></div></div>' +
        '<div class="grid2" style="margin-top:16px"><div class="stat"><div class="n">' + brl(aReceber) + '</div><div class="l">A receber (pendente)</div></div>' +
        '<div class="stat"><div class="n">' + brl(recebido) + '</div><div class="l">Já recebido</div></div></div>' +
        '<div class="card" style="margin-top:16px"><h3>Datas bloqueadas — liberar ou bloquear por aqui</h3><p class="muted small" style="margin:6px 0 12px">Sem vaga: a data some do formulário do cliente. Liberar: a data volta a aparecer. Também dá para fazer isso no Calendário.</p>' +
        (bloqueadasFuturas.length ? bloqueadasFuturas.map(function (x) {
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)"><span><strong>' + fmtDate(x.data) + '</strong> <span class="muted small">· ' + esc(x.motivo || 'Sem vaga') + '</span></span><button class="btn small ghost" data-liberar="' + esc(x.id) + '">Liberar data</button></div>';
        }).join('') : '<p class="muted small">Nenhuma data bloqueada no momento.</p>') +
        '<div style="display:flex;gap:10px;margin-top:14px;align-items:flex-end"><div class="field" style="flex:1;margin:0"><label>Bloquear um dia</label><input id="blk-data" type="date" min="' + hoje + '"></div><button class="btn small danger" id="blk-add" style="white-space:nowrap">Bloquear dia</button></div><div id="blk-msg" style="margin-top:10px"></div></div>' +
        '<div style="display:flex;gap:10px;margin-top:16px"><button class="btn ghost small" id="go-manual">+ Cadastrar cliente</button><button class="btn ghost small" id="go-cal">Ver calendário</button></div>' +
        '<h2 style="margin:28px 0 12px">Próximos 7 dias</h2>' +
        (semana.length ? semana.map(function (x) {
          return '<div class="list-item"><div class="top"><div><h3>' + esc(x.nome || 'Cliente') + '</h3><p class="muted small">' + esc(x.servico || '') + ' · ' + fmtDate(x.data_evento) + (x.horario ? ' às ' + esc(x.horario) : '') + '</p></div><span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span></div></div>';
        }).join('') : '<p class="muted">Nada agendado nos próximos 7 dias.</p>');
      // Liberar data direto da tela inicial. Dia lotado (4 agendamentos) não
      // pode ser liberado só apagando o bloqueio: a data continuaria
      // indisponível por causa dos agendamentos. Avisa a Ray em vez de fingir.
      $$('[data-liberar]', body).forEach(function (b) {
        b.addEventListener('click', async function () {
          var row = P.bloqueadas.find(function (x) { return x.id === b.dataset.liberar; });
          var nAg = row ? P.agendamentos.filter(function (a) { return a.data === row.data; }).length : 0;
          if (row && nAg >= 4) {
            msg($('#blk-msg'), 'Essa data está lotada (' + nAg + ' agendamentos). Para liberar, primeiro cancele um agendamento desse dia no Calendário.', 'warn');
            return;
          }
          await sb.from('datas_bloqueadas').delete().eq('id', b.dataset.liberar);
          await loadPanel(); renderPanel();
        });
      });
      $('#blk-add').addEventListener('click', async function () {
        var d = val('blk-data');
        if (!d) { msg($('#blk-msg'), 'Escolha uma data para bloquear.', 'warn'); return; }
        var r = await sb.from('datas_bloqueadas').insert({ data: d, motivo: 'Sem vaga' });
        if (r.error) { msg($('#blk-msg'), r.error.code === '23505' ? 'Essa data já está bloqueada.' : 'Não foi possível bloquear: ' + esc(r.error.message), 'warn'); return; }
        await loadPanel(); renderPanel();
      });
      $('#go-manual').addEventListener('click', function () { P.view = 'manual'; $$('.sidebar button[data-view]').forEach(function (x) { x.classList.toggle('active', x.dataset.view === 'manual'); }); renderPanel(); });
      $('#go-cal').addEventListener('click', function () { P.view = 'calendario'; $$('.sidebar button[data-view]').forEach(function (x) { x.classList.toggle('active', x.dataset.view === 'calendario'); }); renderPanel(); });
    }

    if (P.view === 'solicitacoes') {
      var all = P.propostas.map(function (x) { return Object.assign({ _kind: 'proposta' }, x); })
        .concat(P.clientes.map(function (x) { return Object.assign({ _kind: 'cliente' }, x); }));
      body.innerHTML = '<h1>Solicitações</h1><p class="sub">Clique em um cliente para abrir o painel dele, com pagamento e WhatsApp.</p>' +
        '<div style="display:grid;grid-template-columns:1fr 180px;gap:12px;margin-bottom:16px"><input id="q-busca" type="search" placeholder="Buscar por nome…"><select id="q-status"><option value="">Todos os status</option><option value="nova">Novas</option><option value="confirmada">Confirmadas</option><option value="pendente">Pendentes</option><option value="a_combinar">A combinar</option><option value="concluida">Concluídas</option></select></div>' +
        '<div id="q-list"></div>';
      var drawList = function () {
        var q = (val('q-busca') || '').toLowerCase();
        var st = val('q-status');
        var list = all.filter(function (x) {
          return (!q || (x.nome || '').toLowerCase().indexOf(q) !== -1) && (!st || x.status === st);
        });
        $('#q-list').innerHTML = list.length ? list.map(function (x) {
          return '<div class="list-item" data-kind="' + x._kind + '" data-id="' + esc(x.id) + '"><div class="top"><div><h3>' + esc(x.nome) + '</h3><p class="muted small">' + esc(x.servico || '') + ' · ' + esc(x.tipo_evento || '') + ' · ' + fmtDate(x.data_evento) + '</p><p class="small">' + esc(x.telefone || x.whatsapp || '') + '</p></div><span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span></div></div>';
        }).join('') : '<p class="muted">Nenhum cliente encontrado.</p>';
        $$('.list-item', $('#q-list')).forEach(function (el) {
          el.addEventListener('click', function () { openClient(el.dataset.kind, el.dataset.id); });
        });
      };
      $('#q-busca').addEventListener('input', drawList);
      $('#q-status').addEventListener('change', drawList);
      drawList();
    }

    if (P.view === 'clientes') {
      var todos = P.propostas.map(function (x) { var c = Object.assign({ _kind: 'proposta' }, x); c._pay = payStatusFor('proposta', x.id, x); c._ativo = isAtivo(x); return c; })
        .concat(P.clientes.map(function (x) { var c = Object.assign({ _kind: 'cliente' }, x); c._pay = payStatusFor('cliente', x.id, x); c._ativo = isAtivo(x); return c; }));
      var filtros = [
        { key: 'todos', label: 'Todos' },
        { key: 'ativos', label: 'Ativos' },
        { key: 'inativos', label: 'Inativos' },
        { key: 'pendente', label: 'Pag. pendentes' },
        { key: 'completo', label: 'Pag. completos' },
        { key: 'sem_pagamento', label: 'Sem pagamento' },
        { key: 'videomaker', label: 'Videomaker' },
        { key: 'storymaker', label: 'Storymaker' },
        { key: 'a_combinar', label: 'Data a combinar' }
      ];
      var counts = {};
      filtros.forEach(function (f) {
        counts[f.key] = todos.filter(function (x) { return matchCliFilter(x, f.key, ''); }).length;
      });
      body.innerHTML = '<h1>Clientes cadastrados</h1><p class="sub">Todos os clientes — do formulário e do cadastro manual. Clique em um cliente para abrir o painel dele.</p>' +
        '<div style="margin-bottom:14px"><input id="cli-busca" type="search" placeholder="Buscar por nome, telefone ou evento…" value="' + esc(P.cliQuery) + '"></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px">' +
        filtros.map(function (f) {
          return '<button class="btn small ' + (P.cliFilter === f.key ? '' : 'ghost') + '" data-filtro="' + f.key + '">' + f.label + ' (' + counts[f.key] + ')</button>';
        }).join('') + '</div><div id="cli-list"></div>';
      var drawCli = function () {
        var list = todos.filter(function (x) { return matchCliFilter(x, P.cliFilter, P.cliQuery); });
        $('#cli-list').innerHTML = list.length ? list.map(function (x) {
          var payTag = x._pay.key === 'completo'
            ? '<span class="tag confirmada">Pago ✓</span>'
            : x._pay.key === 'pendente'
              ? '<span class="tag a_combinar">' + esc(x._pay.label) + '</span>'
              : '<span class="tag">Sem pagamento</span>';
          return '<div class="list-item" data-kind="' + x._kind + '" data-id="' + esc(x.id) + '"><div class="top"><div><h3>' + esc(x.nome) + '</h3><p class="muted small">' + esc(x.servico || '') + ' · ' + esc(x.tipo_evento || '') + ' · ' + fmtDate(x.data_evento) + '</p><p class="small">' + esc(x.telefone || x.whatsapp || '') + '</p></div><div style="text-align:right"><span class="tag ' + esc(x.status || '') + '">' + esc(x.status || '') + '</span><div style="margin-top:6px">' + payTag + '</div></div></div></div>';
        }).join('') : '<p class="muted">Nenhum cliente com esse filtro.</p>';
        $$('.list-item', $('#cli-list')).forEach(function (el) {
          el.addEventListener('click', function () { openClient(el.dataset.kind, el.dataset.id); });
        });
      };
      $('#cli-busca').addEventListener('input', function () { P.cliQuery = $('#cli-busca').value; drawCli(); });
      $$('[data-filtro]', body).forEach(function (b) {
        b.addEventListener('click', function () { P.cliFilter = b.dataset.filtro; renderPanel(); });
      });
      drawCli();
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
          evs.map(function (e) { return '<div class="ev" style="background:' + safeColor(e.cor) + '">' + esc(e.titulo) + '</div>'; }).join('') +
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
    try {
      var chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789', temp = '';
      if (window.crypto && crypto.getRandomValues) {
        temp = Array.from(crypto.getRandomValues(new Uint8Array(18))).map(function (b) { return chars[b % chars.length]; }).join('');
      } else {
        for (var i = 0; i < 18; i++) temp += chars[Math.floor(Math.random() * chars.length)];
      }
      var su = await sb.auth.signUp({ email: email, password: temp, options: { data: { nome: nome, papel: 'equipe' }, emailRedirectTo: location.origin + location.pathname } });
      if (su.error) {
        // O e-mail gratuito do Supabase tem limite de envios por hora. Sem um
        // SMTP próprio, convites em sequência podem ser recusados.
        if ((su.error.message || '').toLowerCase().indexOf('rate limit') !== -1) {
          msg($('#inv-msg'), 'O Supabase atingiu o limite de e-mails desta hora. Aguarde um pouco e tente de novo, ou configure um SMTP próprio em Supabase → Settings → Auth → SMTP para não ter esse limite.', 'warn');
        } else {
          msg($('#inv-msg'), 'Não foi possível convidar: ' + esc(su.error.message), 'warn');
        }
        return;
      }
      var rec = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      await sb.from('convites').insert({ nome: nome || null, email: email, status: 'convite_enviado', convidado_por: P.user ? P.user.email : null });
      msg($('#inv-msg'), rec.error
        ? 'Conta criada, mas o e-mail de senha não pôde ser enviado agora: ' + esc(rec.error.message) + '. Peça para a pessoa usar “Esqueci a senha” na tela de login.'
        : 'Convite enviado para <strong>' + esc(email) + '</strong>. A pessoa vai receber um e-mail para confirmar a conta e gerar a própria senha.',
        rec.error ? 'warn' : 'ok');
      await loadPanel();
      var list = $('#inv-list');
      if (list) list.innerHTML = P.convites.map(function (c) { return '<p class="small">' + esc(c.nome || '') + ' — ' + esc(c.email) + ' · <span class="tag">' + esc(c.status) + '</span></p>'; }).join('');
    } catch (e) {
      msg($('#inv-msg'), 'Não foi possível convidar: ' + esc(e.message || 'erro inesperado'), 'warn');
    } finally {
      btn.disabled = false; btn.textContent = 'Enviar convite por e-mail';
    }
  }

  async function openDay(iso) {
    var evs = P.agendamentos.filter(function (x) { return x.data === iso; });
    var blk = P.bloqueadas.find(function (x) { return x.data === iso; });
    var box = $('#cal-day');
    box.innerHTML = '<div class="card"><h3>' + fmtDate(iso) + '</h3>' +
      (evs.length ? evs.map(function (e) { return '<p style="margin-top:8px"><span class="dot" style="background:' + safeColor(e.cor) + '"></span>' + esc(e.titulo) + (e.horario ? ' às ' + esc(e.horario) : '') + '</p>'; }).join('') : '<p class="muted small" style="margin-top:8px">Sem eventos neste dia.</p>') +
      '<p style="margin-top:12px">' + (blk ? '<strong style="color:var(--red)">Sem vaga neste dia.</strong> ' + esc(blk.motivo || '') + ' A data está indisponível no formulário do cliente.' : 'Dia disponível para novos pedidos.') + '</p>' +
      '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn small ' + (blk ? 'ghost' : 'danger') + '" id="toggle-block">' + (blk ? 'Liberar data' : 'Marcar Sem vaga') + '</button></div></div>';
    $('#toggle-block').addEventListener('click', async function () {
      if (blk) {
        if (evs.length >= 4) {
          box.insertAdjacentHTML('beforeend', '<div class="alert warn" style="margin-top:12px">Dia lotado (' + evs.length + ' agendamentos). Para liberar, primeiro cancele um agendamento desse dia.</div>');
          return;
        }
        await sb.from('datas_bloqueadas').delete().eq('id', blk.id);
      } else {
        var r = await sb.from('datas_bloqueadas').insert({ data: iso, motivo: 'Sem vaga' });
        if (r.error && r.error.code !== '23505') { box.insertAdjacentHTML('beforeend', '<div class="alert warn" style="margin-top:12px">Não foi possível bloquear: ' + esc(r.error.message) + '</div>'); return; }
      }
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
      '<div class="kv"><dt>Playlist</dt><dd>' + (safeHttpUrl(x.playlist_spotify) ? '<a href="' + esc(x.playlist_spotify) + '" target="_blank" rel="noopener">Abrir no Spotify</a>' : esc(x.playlist_spotify || '—')) + '</dd></div>' +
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
      '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
      ((x.telefone || x.whatsapp) && waLink(x.telefone || x.whatsapp) ? '<a class="btn small" target="_blank" rel="noopener" href="' + waLink(x.telefone || x.whatsapp) + '">WhatsApp do cliente</a>' : '') +
      '<button class="btn small ghost" id="copy-resumo">Copiar resumo</button></div>' +
      (kind === 'proposta' ? '<div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn small" id="st-confirm">Confirmar</button><button class="btn small ghost" id="st-pend">Pendente</button><button class="btn small ghost" id="st-done">Concluir evento</button></div>' : '') +
      // LGPD: exclusão/anonimização (RPC anonimizar_cliente, só autenticado).
      // Só aparece para cadastros em "clientes": propostas avulsas do
      // formulário não têm cadastro vinculado para anonimizar.
      (kind === 'cliente' ? '<div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)"><h3>Excluir cliente</h3><p class="small muted" style="margin:6px 0 10px">Remove permanentemente os dados pessoais deste cliente (nome, e-mail, telefone e WhatsApp) e apaga os pagamentos vinculados. Não dá para desfazer.</p><button class="btn small danger" id="anon-cliente">Excluir / anonimizar cliente</button><div id="anon-msg" style="margin-top:10px"></div></div>' : '');
    $('#modal-back').classList.remove('hidden');
    $('#pay-close').addEventListener('click', closeModal);
    // onclick (não addEventListener): o popup reabre várias vezes e o listener
    // se acumularia a cada abertura.
    $('#modal-back').onclick = function (e) { if (e.target.id === 'modal-back') closeModal(); };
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
      else {
        // Autenticado pode ler: devolve o id para o 2º salvamento atualizar
        // em vez de criar uma linha duplicada.
        r = await sb.from('pagamentos').insert(row).select('id').single();
        if (!r.error && r.data) pay.id = r.data.id;
      }
      msg($('#pay-msg'), r.error ? 'Não foi possível salvar: ' + esc(r.error.message) : 'Pagamento salvo.', r.error ? 'warn' : 'ok');
      if (!r.error) { pay.total = row.total; pay.pago = row.pago; pay.parcelas = row.parcelas; pay.parcelas_pagas = row.parcelas_pagas; pay.forma_pagamento = row.forma_pagamento; await loadPanel(); }
    });
    var sc = $('#st-confirm');
    if (sc) sc.addEventListener('click', async function () {
      sc.disabled = true;
      await sb.from('propostas').update({ status: 'confirmada' }).eq('id', id);
      if (x.data_evento) {
        // Não duplicar o agendamento se a Ray clicar em Confirmar de novo.
        var ex = await sb.from('agendamentos').select('id').eq('proposta_id', id).limit(1);
        if (!ex.data || !ex.data.length) {
          await sb.from('agendamentos').insert({ titulo: (x.tipo_evento || 'Evento') + ' — ' + (x.servico === 'videomaker' ? 'Videomaker' : 'Storymaker'), descricao: x.nome, data: x.data_evento, horario: x.horario, cor: x.cor || '#B4A18A', proposta_id: id });
        }
      }
      await loadPanel(); closeModal(); renderPanel();
    });
    var sp = $('#st-pend');
    if (sp) sp.addEventListener('click', async function () {
      await sb.from('propostas').update({ status: 'pendente' }).eq('id', id);
      await loadPanel(); closeModal(); renderPanel();
    });
    var sd = $('#st-done');
    if (sd) sd.addEventListener('click', async function () {
      await sb.from('propostas').update({ status: 'concluida' }).eq('id', id);
      await loadPanel(); closeModal(); renderPanel();
    });
    // Excluir / anonimizar cliente (LGPD): confirmação em dois passos.
    // 1º clique arma o botão; 2º clique chama a RPC e atualiza a lista.
    var an = $('#anon-cliente');
    if (an) an.addEventListener('click', async function () {
      if (!an.dataset.armed) {
        an.dataset.armed = '1';
        an.textContent = 'Confirmar exclusão permanente — clique de novo';
        setTimeout(function () { if (an.isConnected) { delete an.dataset.armed; an.textContent = 'Excluir / anonimizar cliente'; } }, 10000);
        return;
      }
      an.disabled = true; an.textContent = 'Excluindo…';
      var rr = await sb.rpc('anonimizar_cliente', { p_cliente_id: id });
      if (rr.error) { msg($('#anon-msg'), 'Não foi possível excluir: ' + esc(rr.error.message), 'warn'); an.disabled = false; delete an.dataset.armed; an.textContent = 'Excluir / anonimizar cliente'; return; }
      await loadPanel(); closeModal(); renderPanel();
    });
    var cp = $('#copy-resumo');
    if (cp) cp.addEventListener('click', function () {
      var texto = x.nome + ' — ' + (x.servico === 'videomaker' ? 'Videomaker' : 'Storymaker') + '\n' +
        'Evento: ' + (x.tipo_evento || '—') + ' · ' + fmtDate(x.data_evento) + (x.horario ? ' às ' + x.horario : '') + '\n' +
        'Local: ' + (x.local_evento || '—') + '\nWhatsApp: ' + (x.telefone || x.whatsapp || '—') + '\n' +
        'Pacote: ' + (x.pacote ? x.pacote + ' vídeos · ' + brl(x.pacote_valor) : '—') + '\n' +
        'Status: ' + (x.status || '—') + '\nObs: ' + (x.observacoes || '—');
      if (navigator.clipboard) { navigator.clipboard.writeText(texto).then(function () { cp.textContent = 'Copiado ✓'; }); }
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
