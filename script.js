const BRL = v => {
  const n = (typeof v === 'number' && !isNaN(v)) ? v : 0;
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

const num = id => {
  const el = document.getElementById(id);
  if (!el) return 0;
  const raw = String(el.value).replace(',', '.').trim();
  const parsed = parseFloat(raw);
  return isNaN(parsed) ? 0 : parsed;
};
const val = id => {
  const el = document.getElementById(id);
  return el ? el.value : '';
};

const setList = (ul, items) => {
  ul.innerHTML = '';
  items.forEach(([k, v]) => {
    const li = document.createElement('li');
    const s = document.createElement('span'); s.textContent = k;
    const b = document.createElement('strong'); b.textContent = BRL(v);
    li.appendChild(s); li.appendChild(b);
    ul.appendChild(li);
  });
};

const SALARIO_MINIMO = {
  '2025': 1518.00,
  '2026': 1621.00,
};

const INSS_TABLES = {
  '2025': [
    [1518.00, 0.075],
    [2793.88, 0.09],
    [4190.83, 0.12],
    [8157.41, 0.14],
  ],
  '2026': [
    [1621.00, 0.075],
    [2902.84, 0.09],
    [4354.27, 0.12],
    [8475.55, 0.14],
  ],
};

function calcINSS(base, ano) {
  const tabela = INSS_TABLES[ano] || INSS_TABLES['2026'];
  const teto = tabela[tabela.length - 1][0];
  let restante = Math.min(base, teto);
  let total = 0;
  let prev = 0;
  for (const [lim, ali] of tabela) {
    if (restante <= 0) break;
    const faixa = Math.max(0, Math.min(restante, lim - prev));
    total += faixa * ali;
    prev = lim;
    restante -= faixa;
  }
  return total;
}

const IRRF_BRACKETS = [
  { max: 2428.80, ali: 0.00, ded: 0.00 },
  { max: 2826.65, ali: 0.075, ded: 182.16 },
  { max: 3751.05, ali: 0.15, ded: 394.16 },
  { max: 4664.68, ali: 0.225, ded: 675.49 },
  { max: Infinity, ali: 0.275, ded: 908.73 },
];
const DEP_DEDUC = 189.59;
const SIMPLIF_DESC = 607.20;

function reducaoIRRF(rendimentoTributavel, ano) {
  if (ano !== '2026') return 0;
  if (rendimentoTributavel <= 5000) return 312.89;
  if (rendimentoTributavel <= 7350) {
    return Math.max(0, 978.62 - 0.133145 * rendimentoTributavel);
  }
  return 0;
}

function calcIRRF(base, dependentes, rendimentoTributavel, ano) {
  const redutor = reducaoIRRF(rendimentoTributavel, ano);

  const baseAjustada = Math.max(0, base - dependentes * DEP_DEDUC);
  const faixa = IRRF_BRACKETS.find(f => baseAjustada <= f.max);
  const irBruto = Math.max(0, baseAjustada * faixa.ali - faixa.ded);
  const ir = Math.max(0, irBruto - redutor);

  const baseSimpl = Math.max(0, base - SIMPLIF_DESC);
  const faixaS = IRRF_BRACKETS.find(f => baseSimpl <= f.max);
  const irSimplBruto = Math.max(0, baseSimpl * faixaS.ali - faixaS.ded);
  const irSimpl = Math.max(0, irSimplBruto - redutor);

  return { ir, irSimpl, baseAjustada, baseSimpl, redutor };
}

function horasMensais(horasDia, tipo, diasMes) {
  if (tipo === 'diaria') return horasDia * diasMes;
  if (tipo === 'semanal') return (44 / 7) * diasMes;
  return 220;
}

function calc() {
  const ano = val('ano') || '2026';
  const salarioMinimo = SALARIO_MINIMO[ano] || SALARIO_MINIMO['2026'];

  const salario = Math.max(0, num('salario'));
  const horasDia = Math.max(0, num('horasDia'));
  const diasMes = Math.max(1, num('diasMes'));
  const domingos = Math.max(0, num('domingosMes'));
  const feriados = Math.max(0, num('feriadosMes'));

  const heHabilitada = (document.querySelector('input[name="he"]:checked')?.value === 'sim');
  const heQtd = heHabilitada ? Math.max(0, num('heQtd')) : 0;
  const heAdic = heHabilitada ? (num('heAdic') / 100) : 0;

  const insal = num('insal') / 100;
  const peric = num('peric') / 100;
  const dependentes = Math.max(0, Math.floor(num('dependentes')));
  const pensaoPct = Math.max(0, num('pensaoPct') / 100);

  const faltasFlag = (document.querySelector('input[name="faltasFlag"]:checked')?.value === 'sim');
  const faltasQtd = faltasFlag ? Math.max(0, num('faltasQtd')) : 0;

  const vt = val('vt') === 'sim';
  const vrValor = Math.max(0, num('vrValor'));
  const vrPct = Math.max(0, Math.min(100, num('vrPct'))) / 100;

  const tipoCarga = val('cargaTipo');

  const horasMes = horasMensais(horasDia, tipoCarga, diasMes) || 1;
  const valorHora = salario / horasMes;

  const valorHE = heQtd * valorHora * (1 + heAdic);
  const diasUteis = Math.max(1, diasMes - domingos - feriados);
  const dsrHE = (valorHE / diasUteis) * (domingos + feriados);

  const adicionalInsal = salarioMinimo * insal;
  const adicionalPeric = salario * peric;

  const descontoFaltas = (salario / diasMes) * faltasQtd;

  const proventos = salario + valorHE + dsrHE + adicionalInsal + adicionalPeric;

  const pensao = proventos * pensaoPct;

  const inss = calcINSS(proventos, ano);

  const baseIR = Math.max(0, proventos - inss - pensao);
  const { ir, irSimpl, baseAjustada, baseSimpl, redutor } = calcIRRF(baseIR, dependentes, proventos, ano);

  const vtDesc = vt ? salario * 0.06 : 0;
  const vrDesc = vrValor * vrPct;

  const descontos = inss + ir + vtDesc + vrDesc + pensao + descontoFaltas;
  const liquido = proventos - descontos;

  const descontosSimpl = inss + irSimpl + vtDesc + vrDesc + pensao + descontoFaltas;
  const liquidoSimpl = proventos - descontosSimpl;

  const resumo = document.getElementById('resumo');
  resumo.innerHTML = `
    <div class="box">
      <div class="label">Salário bruto</div>
      <div class="value">${BRL(salario)}</div>
    </div>
    <div class="box">
      <div class="label">Proventos (com adicionais)</div>
      <div class="value">${BRL(proventos)}</div>
    </div>
    <div class="box">
      <div class="label">Base IRRF (c/ ded. por dependente)</div>
      <div class="value">${BRL(baseAjustada)}</div>
    </div>
    <div class="box">
      <div class="label">Base IRRF (desc. simplificado)</div>
      <div class="value">${BRL(baseSimpl)}</div>
    </div>
    ${ano === '2026' ? `
    <div class="box">
      <div class="label">Redução IRRF (Lei 15.270/2025)</div>
      <div class="value">${BRL(redutor)}</div>
    </div>` : ''}
  `;

  setList(document.getElementById('listaProventos'), [
    ['Salário', salario],
    ['Horas extras', valorHE],
    ['DSR sobre horas extras', dsrHE],
    ['Adicional de insalubridade', adicionalInsal],
    ['Adicional de periculosidade', adicionalPeric],
  ]);

  setList(document.getElementById('listaDescontos'), [
    ['INSS (progressivo)', inss],
    ['IRRF', ir],
    ['Ou IRRF c/ desc. simplificado', irSimpl],
    ['Vale-transporte (6%)', vtDesc],
    ['Vale-refeição (coparticipação)', vrDesc],
    ['Pensão alimentícia', pensao],
    ['Faltas injustificadas', descontoFaltas],
  ]);

  document.getElementById('totalProventos').textContent = BRL(proventos);
  document.getElementById('totalDescontos').textContent = BRL(descontos);
  document.getElementById('liquido').textContent = BRL(liquido);
  document.getElementById('liquidoSimpl').textContent = BRL(liquidoSimpl);
}

document.getElementById('btnCalcular').addEventListener('click', calc);

const toggleInput = (selector, targetId) => {
  const radios = Array.from(document.querySelectorAll(selector));
  radios.forEach(r => r.addEventListener('change', () => {
    const active = document.querySelector(`${selector}:checked`).value;
    const el = document.getElementById(targetId);
    if (!el) return;
    if (active === 'sim') el.removeAttribute('disabled');
    else el.setAttribute('disabled', 'disabled');
    calc();
  }));
};
toggleInput('input[name="he"]', 'heQtd');
toggleInput('input[name="faltasFlag"]', 'faltasQtd');

if (document.querySelector('input[name="he"]:checked')?.value === 'nao') {
  document.getElementById('heQtd').setAttribute('disabled', 'disabled');
}
if (document.querySelector('input[name="faltasFlag"]:checked')?.value === 'nao') {
  document.getElementById('faltasQtd').setAttribute('disabled', 'disabled');
}

const autoFields = ['ano','salario','horasDia','cargaTipo','diasMes','domingosMes','feriadosMes','heQtd','heAdic','insal','peric','dependentes','pensaoPct','faltasQtd','vt','vrValor','vrPct'];
autoFields.forEach(id => document.getElementById(id)?.addEventListener('input', calc));
autoFields.forEach(id => document.getElementById(id)?.addEventListener('change', calc));

calc();
