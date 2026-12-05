// API Node para buscar endereços em JSON — desafio DIO Microsoft Application Platform.
// Fonte pública: ViaCEP (https://viacep.com.br). Sem chave de API.
const http = require('node:http');

const PORT = Number(process.env.PORT || 8080);
const UPSTREAM = 'https://viacep.com.br/ws';

function json(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch (e) { reject(new Error('JSON inválido')); }
    });
    req.on('error', reject);
  });
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.method === 'GET' && (path === '/' || path === '/health')) {
    return json(res, 200, {
      status: 'ok',
      servico: 'cep-api-dio',
      fonte: 'ViaCEP (JSON público)',
      endpoints: [
        'GET /cep/:cep',
        'GET /buscar?uf=SP&localidade=Sao%20Paulo&logradouro=Paulista',
        'POST /cep  { "cep": "01001000" }',
      ],
    });
  }

  try {
    if (req.method === 'GET' && path.startsWith('/cep/')) {
      const cep = onlyDigits(path.slice(5));
      if (cep.length !== 8) {
        return json(res, 400, { erro: 'CEP deve conter 8 dígitos' });
      }
      const data = await fetchJson(`${UPSTREAM}/${cep}/json/`);
      if (data.erro) return json(res, 404, { erro: 'CEP não encontrado' });
      return json(res, 200, data);
    }

    if (req.method === 'POST' && path === '/cep') {
      const body = await readBody(req);
      const cep = onlyDigits(body.cep);
      if (cep.length !== 8) {
        return json(res, 400, { erro: 'Informe "cep" com 8 dígitos no corpo da requisição' });
      }
      const data = await fetchJson(`${UPSTREAM}/${cep}/json/`);
      if (data.erro) return json(res, 404, { erro: 'CEP não encontrado' });
      return json(res, 200, data);
    }

    if (req.method === 'GET' && path === '/buscar') {
      const uf = (url.searchParams.get('uf') || '').trim();
      const localidade = (url.searchParams.get('localidade') || '').trim();
      const logradouro = (url.searchParams.get('logradouro') || '').trim();
      if (!uf || !localidade || !logradouro) {
        return json(res, 400, {
          erro: 'Informe uf, localidade e logradouro na query string',
        });
      }
      const parts = [uf, localidade, logradouro]
        .map((part) => encodeURIComponent(part))
        .join('/');
      const data = await fetchJson(`${UPSTREAM}/${parts}/json/`);
      if (data.erro || !Array.isArray(data)) {
        return json(res, 404, { erro: 'Nenhum endereço encontrado' });
      }
      return json(res, 200, { total: data.length, enderecos: data });
    }

    return json(res, 404, { erro: 'Rota não encontrada' });
  } catch (error) {
    return json(res, 502, { erro: 'Falha ao consultar ViaCEP', detalhe: error.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`cep-api-dio ouvindo na porta ${PORT}`);
});
