/**
 * Adaptador Offline para App Manutenção Moto (Capacitor / APK)
 * Substitui as chamadas fetch('/api/...') do server.js usando localStorage.
 */

const STORAGE_KEY = 'app_manutencao_moto_dados_v1';

function lerDados() {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (!bruto) {
      const inicial = { veiculos: [], manutencoes: [] };
      salvarDados(inicial);
      return inicial;
    }
    const conteudo = JSON.parse(bruto);
    if (Array.isArray(conteudo)) {
      const convertido = { veiculos: [], manutencoes: [] };
      salvarDados(convertido);
      return convertido;
    }
    return {
      veiculos: conteudo.veiculos || [],
      manutencoes: conteudo.manutencoes || []
    };
  } catch (e) {
    console.error('Erro ao ler dados locais:', e);
    return { veiculos: [], manutencoes: [] };
  }
}

function salvarDados(dados) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(dados));
}

// --- CLIENTES / VEÍCULOS ---
window.OfflineAPI = {
  listarVeiculos() {
    return lerDados().veiculos;
  },

  criarVeiculo({ cliente, telefone, moto, placa }) {
    if (!cliente || !moto) {
      throw new Error('Preencha o nome do cliente e o modelo da moto.');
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
    return novoVeiculo;
  },

  excluirVeiculo(id) {
    const numId = Number(id);
    const dados = lerDados();
    dados.veiculos = dados.veiculos.filter(v => v.id !== numId);
    // Remove também as manutenções ligadas a este veículo
    dados.manutencoes = dados.manutencoes.filter(m => m.veiculoId !== numId);
    salvarDados(dados);
    return { sucesso: true };
  },

  // --- MANUTENÇÕES ---
  listarManutencoes(veiculoId = null) {
    const dados = lerDados();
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
    return lista;
  },

  criarManutencao({ veiculoId, servico, dataManutencao, kmAtual, intervaloKm, observacoes }) {
    const vId = Number(veiculoId);
    const km = Number(kmAtual);
    const intervalo = Number(intervaloKm);

    if (!vId || !servico || !dataManutencao || Number.isNaN(km) || Number.isNaN(intervalo) || intervalo <= 0) {
      throw new Error('Selecione o cliente/veículo e preencha serviço, data, KM atual e KM previsto.');
    }

    const dados = lerDados();
    const existe = dados.veiculos.some(v => v.id === vId);
    if (!existe) {
      throw new Error('Veículo não encontrado.');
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
    return novaManutencao;
  },

  atualizarKm(id, kmAtual) {
    const numId = Number(id);
    const novoKm = Number(kmAtual);
    if (Number.isNaN(novoKm) || novoKm < 0) {
      throw new Error('KM inválido.');
    }
    const dados = lerDados();
    const item = dados.manutencoes.find(m => m.id === numId);
    if (!item) throw new Error('Registro não encontrado.');

    item.kmAtual = novoKm;
    salvarDados(dados);
    return item;
  },

  excluirManutencao(id) {
    const numId = Number(id);
    const dados = lerDados();
    dados.manutencoes = dados.manutencoes.filter(item => item.id !== numId);
    salvarDados(dados);
    return { sucesso: true };
  },

  // --- BACKUP / RESTAURAÇÃO JSON ---
  exportarJSON() {
    const dados = lerDados();
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-manutencao-moto-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importarJSON(textoJson) {
    const conteudo = JSON.parse(textoJson);
    if (!conteudo || !Array.isArray(conteudo.veiculos) || !Array.isArray(conteudo.manutencoes)) {
      throw new Error('Arquivo JSON inválido.');
    }
    salvarDados({
      veiculos: conteudo.veiculos,
      manutencoes: conteudo.manutencoes
    });
    return { sucesso: true };
  }
};
