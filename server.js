const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, 'dados.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function lerDados() {
  if (!fs.existsSync(DB_FILE)) {
    const inicial = { veiculos: [], manutencoes: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(inicial, null, 2));
  }
  const conteudo = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));

  // Garante compatibilidade se o arquivo antigo ainda for um array simples
  if (Array.isArray(conteudo)) {
    const convertido = { veiculos: [], manutencoes: [] };
    salvarDados(convertido);
    return convertido;
  }

  return {
    veiculos: conteudo.veiculos || [],
    manutencoes: conteudo.manutencoes || []
  };
}

function salvarDados(dados) {
  fs.writeFileSync(DB_FILE, JSON.stringify(dados, null, 2));
}

// --- CLIENTES / VEÍCULOS ---
app.get('/api/veiculos', (req, res) => {
  const dados = lerDados();
  res.json(dados.veiculos);
});

app.post('/api/veiculos', (req, res) => {
  const { cliente, telefone, moto, placa } = req.body;
  if (!cliente || !moto) {
    return res.status(400).json({ erro: 'Preencha o nome do cliente e o modelo da moto.' });
  }

  const dados = lerDados();
  const novoVeiculo = {
    id: Date.now(),
    cliente: cliente.trim(),
    telefone: (telefone || '').trim(),
    moto: moto.trim(),
    placa: (placa || '-').trim()
  };

  dados.veiculos.push(novoVeiculo);
  salvarDados(dados);
  res.status(201).json(novoVeiculo);
});

app.delete('/api/veiculos/:id', (req, res) => {
  const id = Number(req.params.id);
  const dados = lerDados();
  dados.veiculos = dados.veiculos.filter(v => v.id !== id);
  // Remove também as manutenções ligadas a este veículo
  dados.manutencoes = dados.manutencoes.filter(m => m.veiculoId !== id);
  salvarDados(dados);
  res.json({ sucesso: true });
});

// --- MANUTENÇÕES ---
app.get('/api/manutencoes', (req, res) => {
  const dados = lerDados();
  const { veiculoId } = req.query;

  let lista = dados.manutencoes.map(m => {
    const v = dados.veiculos.find(item => item.id === m.veiculoId);
    return {
      ...m,
      cliente: v ? v.cliente : 'Cliente removido',
      telefone: v ? v.telefone : '',
      moto: v ? v.moto : '-',
      placa: v ? v.placa : '-'
    };
  });

  if (veiculoId) {
    lista = lista.filter(m => m.veiculoId === Number(veiculoId));
  }

  // Ordena pela menor KM restante (mais urgentes primeiro)
  lista.sort((a, b) => (Number(a.proximoKm) - Number(a.kmAtual)) - (Number(b.proximoKm) - Number(b.kmAtual)));
  res.json(lista);
});

app.post('/api/manutencoes', (req, res) => {
  const { veiculoId, servico, dataManutencao, kmAtual, intervaloKm, observacoes } = req.body;

  const vId = Number(veiculoId);
  const km = Number(kmAtual);
  const intervalo = Number(intervaloKm);

  if (!vId || !servico || !dataManutencao || Number.isNaN(km) || Number.isNaN(intervalo) || intervalo <= 0) {
    return res.status(400).json({ erro: 'Selecione o cliente/veículo e preencha serviço, data, KM atual e KM previsto.' });
  }

  const dados = lerDados();
  const existe = dados.veiculos.some(v => v.id === vId);
  if (!existe) {
    return res.status(404).json({ erro: 'Veículo não encontrado.' });
  }

  const novaManutencao = {
    id: Date.now(),
    veiculoId: vId,
    servico: servico.trim(),
    dataManutencao,
    kmAtual: km,
    intervaloKm: intervalo,
    proximoKm: km + intervalo,
    observacoes: (observacoes || '').trim()
  };

  dados.manutencoes.push(novaManutencao);
  salvarDados(dados);
  res.status(201).json(novaManutencao);
});

app.patch('/api/manutencoes/:id/km', (req, res) => {
  const id = Number(req.params.id);
  const novoKm = Number(req.body.kmAtual);

  if (Number.isNaN(novoKm) || novoKm < 0) {
    return res.status(400).json({ erro: 'KM inválido.' });
  }

  const dados = lerDados();
  const item = dados.manutencoes.find(m => m.id === id);
  if (!item) return res.status(404).json({ erro: 'Registro não encontrado.' });

  item.kmAtual = novoKm;
  salvarDados(dados);
  res.json(item);
});

app.delete('/api/manutencoes/:id', (req, res) => {
  const id = Number(req.params.id);
  const dados = lerDados();
  dados.manutencoes = dados.manutencoes.filter(item => item.id !== id);
  salvarDados(dados);
  res.json({ sucesso: true });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});