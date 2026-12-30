const $ = (id) => document.getElementById(id);

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

// Endereço de cada livro no bibliaonline.com.br, na ordem do plano
const SIGLAS = ('gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et jó sl pv ec ct is jr lm ez dn os jl am ob jn mq na hc sf ag zc ml '
  + 'mt mc lc jo atos rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap').split(' ');
const LIVROS_POR_PRATELEIRA = [5, 12, 5, 5, 12, 5, 9, 13];

const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const dataPorExtenso = (dia) => `${dia.dia === 1 ? '1º' : dia.dia} de ${MESES[dia.mes]}`;

/* ---------- armazenamento no aparelho ---------- */
// O prefixo evita conflito com os outros sites do mesmo endereço github.io
const PREFIXO = 'lb27-';

function ler(chave, padrao) {
  try {
    return JSON.parse(localStorage.getItem(PREFIXO + chave)) ?? padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave, valor) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

/* ---------- estado ---------- */
const dias = [];   // { mes, dia, ref, data, capitulos: [{ livro, capitulo }] }
const livros = []; // { nome, total, primeiroDia }
let totalCapitulos = 0;
let lidos = new Set(); // dias completos, como índices de `dias`; 0 é 1º de janeiro
let parciais = {};     // dias pela metade: { índice do dia: [posições dos capítulos lidos] }
let hoje = 0;          // negativo antes de 2027, 365 ou mais depois
let aberto = 0;        // dia mostrado no alto da tela
let linhas = [];
let blocosDeMes = [];
let lombadas = [];

function montarPlano(plano) {
  plano.forEach((leituras, mes) => {
    leituras.forEach((ref, i) => {
      const capitulos = [];
      for (const trecho of ref.split('; ')) {
        const [, nome, inicio, fim] = trecho.match(/^(.+) (\d+)(?:–(\d+))?$/);
        let livro = livros.findIndex((l) => l.nome === nome);
        if (livro < 0) {
          livro = livros.length;
          livros.push({ nome, total: 0, primeiroDia: dias.length });
        }
        for (let capitulo = Number(inicio); capitulo <= Number(fim || inicio); capitulo++) {
          capitulos.push({ livro, capitulo });
          livros[livro].total++;
          totalCapitulos++;
        }
      }
      dias.push({ mes, dia: i + 1, ref, data: new Date(2027, mes, i + 1), capitulos });
    });
  });
}

function calcularHoje() {
  const agora = new Date();
  const dataDeHoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
  return Math.round((dataDeHoje - Date.UTC(2027, 0, 1)) / 864e5);
}

// Dia que a página abre: o de hoje ou, depois de 2027, o primeiro que falta
function diaInicial() {
  if (hoje < 0) return 0;
  if (hoje < dias.length) return hoje;
  const primeiroQueFalta = dias.findIndex((_, i) => !lidos.has(i));
  return primeiroQueFalta < 0 ? dias.length - 1 : primeiroQueFalta;
}

function naoLidosAntesDe(limite) {
  const faltam = [];
  for (let i = 0; i < Math.min(limite, dias.length); i++) {
    if (!lidos.has(i)) faltam.push(i);
  }
  return faltam;
}

function carregarProgresso() {
  const salvos = ler('lidos', []);
  const validos = Array.isArray(salvos) ? salvos.filter((i) => Number.isInteger(i) && i >= 0 && i < dias.length) : [];
  lidos = new Set(validos);

  parciais = {};
  for (const [i, posicoes] of Object.entries(ler('parciais', {}))) {
    if (dias[i] && !lidos.has(Number(i)) && Array.isArray(posicoes)) definirCapitulos(Number(i), posicoes);
  }
}

// Posições dos capítulos já lidos em um dia
function capitulosLidosNoDia(i) {
  if (lidos.has(i)) return dias[i].capitulos.map((_, posicao) => posicao);
  return parciais[i] || [];
}

// Guarda os capítulos lidos de um dia; com todos marcados, o dia fica completo
function definirCapitulos(i, posicoes) {
  const validas = dias[i].capitulos.map((_, posicao) => posicao).filter((posicao) => posicoes.includes(posicao));
  lidos.delete(i);
  delete parciais[i];
  if (validas.length === dias[i].capitulos.length) lidos.add(i);
  else if (validas.length) parciais[i] = validas;
}

/* ---------- montagem da página ---------- */
function montarMeses() {
  $('months').innerHTML = MESES.map((nome, mes) => {
    const botoes = dias.map((dia, i) => (dia.mes !== mes ? '' : `
      <button class="d" role="checkbox" aria-checked="false" data-i="${i}">
        <small>${dia.dia} ${SEMANA_CURTA[dia.data.getDay()]}</small><em>${dia.ref}</em><b>✓</b>
      </button>`)).join('');
    return `<details><summary>${maiuscula(nome)}<span></span></summary><div>${botoes}</div></details>`;
  }).join('');
  linhas = [...document.querySelectorAll('.d')];
  blocosDeMes = [...document.querySelectorAll('details')];
}

function montarEstante() {
  let proximo = 0;
  $('books').innerHTML = LIVROS_POR_PRATELEIRA.map((quantidade, prateleira) => {
    const inicio = proximo;
    proximo += quantidade;
    const botoes = livros.slice(inicio, proximo).map((livro, j) => {
      const id = inicio + j;
      const largura = (Math.sqrt(livro.total) + 4).toFixed(1);
      const altura = 124 + ((id * 37) % 5) * 5;
      const cor = (id * 3 + prateleira) % 4;
      return `<button class="bk" data-livro="${id}" style="flex-grow:${largura};height:${altura}px">`
        + `<i style="background:var(--c${cor})"></i><span>${livro.nome}</span></button>`;
    }).join('');
    return `<div class="row">${botoes}</div>`;
  }).join('');
  lombadas = [...document.querySelectorAll('.bk')];
}

/* ---------- atualização da tela ---------- */
function mostrarDia() {
  const dia = dias[aberto];
  const lido = lidos.has(aberto);
  const prefixo = aberto === hoje ? 'Hoje' : SEMANA[dia.data.getDay()];
  $('when').textContent = `${prefixo}, ${dataPorExtenso(dia)}`;

  $('today').hidden = aberto === diaInicial();
  if (hoje < 0) $('today').textContent = 'Voltar para o início';
  else if (hoje >= dias.length) $('today').textContent = 'Voltar para a próxima';
  else $('today').textContent = 'Voltar para hoje';

  $('prev').disabled = aberto === 0;
  $('next').disabled = aberto === dias.length - 1;

  // um livro por linha, sem quebrar o intervalo de capítulos no meio
  const trechos = dia.ref.replaceAll('–', '\u2060–\u2060').split('; ');
  $('ref').innerHTML = trechos.map((trecho) => `<span>${trecho}</span>`).join(' ');
  $('ref').classList.toggle('varios', trechos.length > 1);

  if ($('chs').dataset.dia !== String(aberto)) {
    $('chs').dataset.dia = aberto;
    $('chs').innerHTML = dia.capitulos.map(({ livro, capitulo }, posicao) => {
      const nome = `${livros[livro].nome} ${capitulo}`;
      const endereco = `https://www.bibliaonline.com.br/ara/${encodeURIComponent(SIGLAS[livro])}/${capitulo}`;
      return `<li>
        <button class="cap" role="checkbox" aria-checked="false" data-posicao="${posicao}"><b>✓</b><span>${nome}</span></button>
        <a target="_blank" rel="noopener" href="${endereco}" aria-label="Ler ${nome} online">Ler online</a>
      </li>`;
    }).join('');
  }
  const capitulosLidos = capitulosLidosNoDia(aberto);
  document.querySelectorAll('.cap').forEach((botao, posicao) => {
    botao.setAttribute('aria-checked', capitulosLidos.includes(posicao));
  });

  $('mark').disabled = false;
  $('mark').classList.toggle('on', lido);
  $('mark').textContent = lido ? '✓ Dia lido (toque para desmarcar)' : 'Marcar o dia como lido';

  const atrasadas = naoLidosAntesDe(hoje).length;
  $('late').hidden = atrasadas === 0;
  $('lateN').textContent = plural(atrasadas, 'leitura anterior sem marcar', 'leituras anteriores sem marcar');
}

function mostrarProgresso() {
  const lidosPorLivro = livros.map(() => 0);
  const lidosPorMes = MESES.map(() => 0);
  let capitulosLidos = 0;

  dias.forEach((dia, i) => {
    const lido = lidos.has(i);
    const posicoes = capitulosLidosNoDia(i);
    const pelaMetade = !lido && posicoes.length > 0;
    linhas[i].setAttribute('aria-checked', pelaMetade ? 'mixed' : lido);
    linhas[i].classList.toggle('now', i === hoje);
    if (lido) lidosPorMes[dia.mes]++;
    capitulosLidos += posicoes.length;
    for (const posicao of posicoes) lidosPorLivro[dia.capitulos[posicao].livro]++;
  });

  livros.forEach((livro, i) => {
    lombadas[i].firstElementChild.style.height = `${(lidosPorLivro[i] / livro.total) * 100}%`;
    lombadas[i].setAttribute('aria-label', `${livro.nome}: ${lidosPorLivro[i]} de ${livro.total} capítulos lidos`);
  });

  blocosDeMes.forEach((bloco, mes) => {
    const total = dias.filter((dia) => dia.mes === mes).length;
    const texto = lidosPorMes[mes] === total ? '✓ completo' : `${lidosPorMes[mes]} de ${total}`;
    bloco.querySelector('span').textContent = texto;
  });

  const completos = livros.filter((livro, i) => lidosPorLivro[i] === livro.total).length;
  $('pct').textContent = capitulosLidos === totalCapitulos ? 'Bíblia inteira lida' : `${completos} de 66 livros completos`;
  $('tot').textContent = `${capitulosLidos.toLocaleString('pt-BR')} de ${totalCapitulos.toLocaleString('pt-BR')} capítulos (${porcentagem(capitulosLidos)})`;
}

// Uma casa decimal, arredondada para baixo: só chega a 100% com tudo lido
function porcentagem(capitulosLidos) {
  const valor = Math.floor((capitulosLidos * 1000) / totalCapitulos) / 10;
  if (valor === 0 && capitulosLidos > 0) return 'menos de 0,1%';
  return `${valor.toLocaleString('pt-BR')}%`;
}

function mostrarEstante() {
  const escondida = ler('estante-escondida', false);
  $('books').hidden = escondida;
  $('ver-estante').textContent = escondida ? 'Mostrar' : 'Esconder';
  $('ver-estante').setAttribute('aria-label', escondida ? 'Mostrar livros' : 'Esconder livros');
  $('ver-estante').setAttribute('aria-expanded', !escondida);
}

function mostrarTudo() {
  mostrarDia();
  mostrarProgresso();
}

/* ---------- marcar e desmarcar ---------- */
function salvarEMostrar() {
  const salvouDias = gravar('lidos', [...lidos].sort((a, b) => a - b));
  const salvouParciais = gravar('parciais', parciais);
  const salvou = salvouDias && salvouParciais;
  $('note').hidden = salvou;
  if (!salvou) $('note').textContent = 'Este navegador não deixou salvar seu progresso. Saia da navegação privada ou libere espaço.';
  mostrarTudo();
}

function mudarDias(indices, marcar) {
  for (const i of indices) {
    delete parciais[i];
    if (marcar) lidos.add(i);
    else lidos.delete(i);
  }
  salvarEMostrar();
}

function alternarCapitulo(posicao) {
  const atuais = capitulosLidosNoDia(aberto);
  const novas = atuais.includes(posicao) ? atuais.filter((p) => p !== posicao) : [...atuais, posicao];
  definirCapitulos(aberto, novas);
  $('toast').hidden = true; // o "Desfazer" de uma ação anterior apagaria esta marcação
  salvarEMostrar();
}

// Devolve uma função que volta o progresso ao estado de agora
function prepararDesfazer() {
  const lidosAntes = new Set(lidos);
  const parciaisAntes = { ...parciais };
  return () => {
    lidos = lidosAntes;
    parciais = parciaisAntes;
    salvarEMostrar();
  };
}

let tempoDoAviso;
let aoDesfazer = null;
let aoMarcarMais = null;

function avisar(texto, desfazer, marcarMais, textoMarcarMais) {
  aoDesfazer = desfazer;
  aoMarcarMais = marcarMais;
  $('toast').firstElementChild.textContent = texto;
  $('tMore').hidden = !marcarMais;
  $('tMore').textContent = textoMarcarMais || '';
  $('toast').hidden = false;
  clearTimeout(tempoDoAviso);
  tempoDoAviso = setTimeout(() => { $('toast').hidden = true; }, 9000);
}

function marcarVarias(indices) {
  const desfazer = prepararDesfazer();
  mudarDias(indices, true);
  avisar(plural(indices.length, 'leitura marcada', 'leituras marcadas'), desfazer);
}

function alternarDia(i, oferecerAnteriores) {
  const desfazer = prepararDesfazer();
  const marcar = !lidos.has(i);
  mudarDias([i], marcar);
  const anteriores = marcar && oferecerAnteriores ? naoLidosAntesDe(i) : [];
  avisar(
    `${dias[i].ref} ${marcar ? 'marcada' : 'desmarcada'}`,
    desfazer,
    anteriores.length ? () => marcarVarias(anteriores) : null,
    anteriores.length === 1 ? 'Marcar a anterior também' : `Marcar as ${anteriores.length} anteriores também`,
  );
}

function abrirDia(i) {
  aberto = Math.max(0, Math.min(dias.length - 1, i));
  mostrarDia();
}

function mostrarNaLista(i) {
  const semAnimacao = matchMedia('(prefers-reduced-motion:reduce)').matches;
  blocosDeMes[dias[i].mes].open = true;
  linhas[i].scrollIntoView({ block: 'center', behavior: semAnimacao ? 'auto' : 'smooth' });
  linhas[i].classList.add('hit');
  setTimeout(() => linhas[i].classList.remove('hit'), 2500);
}

function ligarBotoes() {
  $('mark').onclick = () => alternarDia(aberto, false);
  $('chs').onclick = (e) => {
    const capitulo = e.target.closest('.cap');
    if (capitulo) alternarCapitulo(Number(capitulo.dataset.posicao));
  };
  $('prev').onclick = () => abrirDia(aberto - 1);
  $('next').onclick = () => abrirDia(aberto + 1);
  $('ver-estante').onclick = () => {
    gravar('estante-escondida', !ler('estante-escondida', false));
    mostrarEstante();
  };
  $('today').onclick = () => abrirDia(diaInicial());
  $('lateSee').onclick = () => mostrarNaLista(naoLidosAntesDe(hoje)[0]);
  $('lateAll').onclick = () => marcarVarias(naoLidosAntesDe(hoje));
  $('months').onclick = (e) => {
    const linha = e.target.closest('.d');
    if (linha) alternarDia(Number(linha.dataset.i), true);
  };
  $('books').onclick = (e) => {
    const lombada = e.target.closest('.bk');
    if (lombada) mostrarNaLista(livros[lombada.dataset.livro].primeiroDia);
  };
  $('tUndo').onclick = () => {
    $('toast').hidden = true;
    aoDesfazer();
  };
  $('tMore').onclick = () => {
    $('toast').hidden = true;
    aoMarcarMais();
  };
}

/* ---------- código para levar o progresso a outro aparelho ---------- */
// 12 números em base 36, um por mês, em que cada bit é um dia completo.
// Depois deles, um número para cada dia pela metade: dia * 16 + bits dos capítulos (são no máximo 4 por dia).
const CAPITULOS_POR_DIA = 16;

function gerarCodigo() {
  const meses = MESES.map(() => 0);
  for (const i of lidos) meses[dias[i].mes] += 2 ** (dias[i].dia - 1);
  const pelaMetade = Object.entries(parciais).map(([i, posicoes]) => {
    const bits = posicoes.reduce((soma, posicao) => soma + 2 ** posicao, 0);
    return Number(i) * CAPITULOS_POR_DIA + bits;
  });
  return `LB27-${[...meses, ...pelaMetade].map((n) => n.toString(36)).join('-')}`;
}

// Devolve { completos: [dias], parciais: { dia: [posições] } }, ou null se o código não for válido
function lerCodigo(texto) {
  const partes = texto.trim().toLowerCase().split('-');
  if (partes.shift() !== 'lb27' || partes.length < 12) return null;
  if (!partes.every((p) => /^[0-9a-z]{1,6}$/.test(p))) return null;
  const numeros = partes.map((p) => parseInt(p, 36));
  const meses = numeros.slice(0, 12);
  const pelaMetade = numeros.slice(12);

  const cabeNoMes = meses.every((n, mes) => n < 2 ** dias.filter((dia) => dia.mes === mes).length);
  const cabeNoAno = pelaMetade.every((n) => n < dias.length * CAPITULOS_POR_DIA);
  if (!cabeNoMes || !cabeNoAno) return null;

  const temBit = (numero, bit) => Math.floor(numero / 2 ** bit) % 2 === 1;
  const completos = dias.flatMap((dia, i) => (temBit(meses[dia.mes], dia.dia - 1) ? [i] : []));
  const parciaisDoCodigo = {};
  for (const n of pelaMetade) {
    const i = Math.floor(n / CAPITULOS_POR_DIA);
    parciaisDoCodigo[i] = dias[i].capitulos.map((_, posicao) => posicao).filter((posicao) => temBit(n % CAPITULOS_POR_DIA, posicao));
  }
  return { completos, parciais: parciaisDoCodigo };
}

// Soma o progresso do código ao deste aparelho, sem desmarcar nada
function juntarProgresso(doCodigo) {
  const antes = gerarCodigo();
  const desfazer = prepararDesfazer();
  for (const i of doCodigo.completos) {
    delete parciais[i];
    lidos.add(i);
  }
  for (const [i, posicoes] of Object.entries(doCodigo.parciais)) {
    definirCapitulos(Number(i), [...capitulosLidosNoDia(Number(i)), ...posicoes]);
  }
  if (gerarCodigo() === antes) return false;
  salvarEMostrar();
  avisar('Progresso juntado', desfazer);
  return true;
}

function ligarCodigo() {
  $('copiar').onclick = async () => {
    const codigo = gerarCodigo();
    try {
      await navigator.clipboard.writeText(codigo);
      $('resposta').textContent = 'Código copiado. Cole no outro aparelho ou guarde em uma conversa sua.';
    } catch {
      $('codigo').value = codigo;
      $('codigo').select();
      $('resposta').textContent = 'Copie o código que apareceu no campo acima.';
    }
  };
  $('colar').onsubmit = (e) => {
    e.preventDefault();
    const doCodigo = lerCodigo($('codigo').value);
    if (!doCodigo) {
      $('resposta').textContent = 'Esse código não é válido. Confira se copiou inteiro.';
      return;
    }
    $('codigo').value = '';
    $('resposta').textContent = juntarProgresso(doCodigo)
      ? 'Progresso juntado ao deste aparelho.'
      : 'Tudo o que está nesse código já estava marcado aqui.';
  };

  const dados = { title: 'Leitura bíblica 2027', text: 'A Bíblia inteira em um ano, uma leitura por dia.', url: new URL('./', location.href).href };
  $('enviar').onclick = async () => {
    try {
      if (navigator.share) {
        await navigator.share(dados);
      } else {
        await navigator.clipboard.writeText(dados.url);
        $('enviar').textContent = 'Endereço copiado';
      }
    } catch {} // a pessoa fechou a janela de compartilhar
  };
}

/* ---------- tema claro/escuro ---------- */
const raiz = document.documentElement;
const temaDoSistema = matchMedia('(prefers-color-scheme:dark)');
const SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const LUA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
const temaAtual = () => raiz.dataset.tema || (temaDoSistema.matches ? 'dark' : 'light');

function mostrarTema() {
  const escuro = temaAtual() === 'dark';
  $('tema').innerHTML = escuro ? SOL : LUA;
  $('tema').title = escuro ? 'Usar tema claro' : 'Usar tema escuro';
  $('tema').setAttribute('aria-label', $('tema').title);
}

$('tema').onclick = () => {
  raiz.dataset.tema = temaAtual() === 'dark' ? 'light' : 'dark';
  gravar('tema', raiz.dataset.tema);
  mostrarTema();
};
temaDoSistema.addEventListener('change', mostrarTema);

/* ---------- navegação ---------- */
let rolagemDoInicio = 0;

function rota() {
  const naTelaSobre = location.hash === '#sobre';
  if (naTelaSobre && $('sobre').hidden) rolagemDoInicio = scrollY;
  const voltando = !naTelaSobre && $('inicio').hidden;
  $('inicio').hidden = naTelaSobre;
  $('sobre').hidden = !naTelaSobre;
  if (naTelaSobre) {
    scrollTo(0, 0);
    $('sobre-t').focus({ preventScroll: true });
  } else if (voltando) {
    scrollTo(0, rolagemDoInicio);
  }
}
addEventListener('hashchange', rota);

/* ---------- convite para instalar ---------- */
const navegador = navigator.userAgent;
const ehIphone = /iPhone|iPad|iPod/.test(navegador) || (/Macintosh/.test(navegador) && navigator.maxTouchPoints > 1);
const dentroDeApp = /FBAN|FBAV|Instagram|WhatsApp|Line\//.test(navegador); // navegador embutido não instala
const instalado = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const COMPARTILHAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
const DIAS_SEM_CONVITE = 30;

function passosDaInstalacao() {
  if (dentroDeApp && ehIphone) {
    return [
      'Abra o menu deste aplicativo (<b>•••</b>) e escolha <b>Abrir no Safari</b> ou <b>Abrir no navegador</b>.',
      'No Safari, toque de novo em <b>Adicionar</b>, no alto da página.',
    ];
  }
  if (dentroDeApp) {
    return [
      'Abra o menu deste aplicativo (<b>⋮</b>) e escolha <b>Abrir no Chrome</b> ou <b>Abrir no navegador</b>.',
      'No navegador, toque de novo em <b>Adicionar</b>, no alto da página.',
    ];
  }
  if (ehIphone) {
    const passos = [
      `Toque em <b>Compartilhar</b> ${COMPARTILHAR} na barra do navegador.<small>Se não encontrar, toque antes em <b>•••</b>.</small>`,
      'Role a lista e toque em <b>Adicionar à Tela de Início</b>.<small>Se não aparecer, toque em <b>Ver mais</b> ou <b>Mais</b>.</small>',
      'Toque em <b>Adicionar</b>, no alto da tela.',
    ];
    if (lidos.size || Object.keys(parciais).length) passos.push('Para levar o que você já marcou aqui, copie seu código em <b>Sobre</b> e cole no aplicativo.');
    return passos;
  }
  return [
    'Abra o menu do navegador (<b>⋮</b>).',
    'Toque em <b>Adicionar à tela inicial</b> ou <b>Instalar aplicativo</b>.',
    'Confirme.',
  ];
}

function mostrarPassos() {
  $('passos-l').innerHTML = passosDaInstalacao().map((passo) => `<li>${passo}</li>`).join('');
  $('passos').showModal();
}

async function instalar() {
  const convite = window.convite;
  if (!convite) {
    mostrarPassos();
    return;
  }
  window.convite = null; // o navegador só deixa usar cada convite uma vez
  convite.prompt();
  const { outcome } = await convite.userChoice;
  if (outcome === 'accepted') esconderConvite();
}

function esconderConvite() {
  $('instalar').hidden = true;
  gravar('convite', Date.now());
}

function oferecerInstalacao() {
  if (instalado()) return;
  $('instalar-sobre').hidden = false;
  const celular = matchMedia('(pointer:coarse)').matches;
  const recusouHaPouco = Date.now() - ler('convite', 0) < DIAS_SEM_CONVITE * 864e5;
  // no Android sem convite do navegador, o app pode já estar instalado: não insiste
  const podeOferecer = window.convite || ehIphone || dentroDeApp || /Android.*Firefox/.test(navegador);
  if (celular && podeOferecer && !recusouHaPouco) $('instalar').hidden = false;
}

$('instalar-sim').onclick = instalar;
$('instalar-sobre-sim').onclick = instalar;
$('instalar-nao').onclick = esconderConvite;
$('passos-ok').onclick = () => $('passos').close();
$('passos').onclick = (e) => {
  if (e.target === $('passos')) $('passos').close();
};
addEventListener('convite-pronto', oferecerInstalacao);
addEventListener('appinstalled', () => {
  esconderConvite();
  $('instalar-sobre').hidden = true;
});

/* ---------- uso sem internet e versões novas ---------- */
// Baixa a versão nova em segundo plano e só troca quando a pessoa toca no aviso
async function vigiarVersao() {
  const sw = navigator.serviceWorker;
  const registro = await sw.register('sw.js');
  let pediuParaAtualizar = false;

  const avisarVersaoNova = () => {
    if (registro.waiting && sw.controller) $('atualizar').hidden = false;
  };
  const acompanhar = () => {
    const novo = registro.installing;
    novo?.addEventListener('statechange', () => {
      if (novo.state === 'installed') avisarVersaoNova();
    });
  };
  avisarVersaoNova();
  acompanhar(); // a versão nova pode já estar sendo baixada neste momento
  registro.addEventListener('updatefound', acompanhar);

  $('atualizar').onclick = () => {
    if (!registro.waiting) {
      location.reload();
      return;
    }
    pediuParaAtualizar = true;
    $('atualizar').textContent = 'Atualizando…';
    registro.waiting.postMessage('atualizar');
  };
  sw.addEventListener('controllerchange', () => {
    if (pediuParaAtualizar) location.reload();
  });

  const procurar = () => registro.update().catch(() => {});
  if (sw.controller) procurar();
  // o app instalado pode ficar dias aberto: confere de novo ao voltar para ele
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) procurar();
  });
}

/* ---------- início ---------- */
function conferirDia() {
  const agora = calcularHoje();
  if (agora === hoje) return;
  hoje = agora;
  aberto = diaInicial();
  mostrarTudo();
}

async function iniciar() {
  mostrarTema();
  rota();
  oferecerInstalacao();
  if ('serviceWorker' in navigator) vigiarVersao().catch(() => {});

  try {
    const resposta = await fetch('plano.json');
    if (!resposta.ok) throw new Error(resposta.status);
    montarPlano(await resposta.json());
  } catch {
    $('ref').textContent = 'Não foi possível carregar o plano';
    $('mark').textContent = 'Tentar de novo';
    $('mark').disabled = false;
    $('mark').onclick = () => location.reload();
    return;
  }

  montarMeses();
  montarEstante();
  carregarProgresso();
  hoje = calcularHoje();
  aberto = diaInicial();
  blocosDeMes[dias[aberto].mes].open = true;
  mostrarTudo();
  mostrarEstante();
  ligarBotoes();
  ligarCodigo();

  navigator.storage?.persist?.().catch(() => {}); // pede ao navegador para não apagar o progresso
  setInterval(conferirDia, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) conferirDia();
  });
  // mantém iguais duas abas abertas no mesmo aparelho
  addEventListener('storage', (e) => {
    if (e.key !== `${PREFIXO}lidos` && e.key !== `${PREFIXO}parciais`) return;
    carregarProgresso();
    mostrarTudo();
  });
}

iniciar();
