console.log('🚀 Background v2.0 DEV - COM HISTÓRICO INICIAL [LOCALHOST]');

// ============================================================
// VERSÃO DEV - LOCALHOST
// ============================================================
const BACKEND_URL = 'https://alphasignal.onrender.com';
console.log('🚀 PRODUÇÃO: Backend em', BACKEND_URL);

let results = [];
let lastResult = null;

// Escuta mensagens do content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  
  // ============================================================
  // HISTÓRICO INICIAL - Múltiplos resultados de uma vez
  // ============================================================
  if (message.type === 'HISTORICO_INICIAL') {
    handleHistoricoInicial(message.data, message.timestamp);
    sendResponse({ success: true });
  }
  
  // ============================================================
  // RESULTADO NOVO - Um resultado por vez
  // ============================================================
  if (message.type === 'NEW_RESULT') {
    handleNewResult(message.data, message.timestamp);
    sendResponse({ success: true });
  }
  
  if (message.type === 'GET_RESULTS') {
    sendResponse({ results, lastResult });
  }
  
  return true;
});

// ============================================================
// Envia HISTÓRICO INICIAL (múltiplos resultados) pro backend
// ============================================================
async function handleHistoricoInicial(historico, timestamp) {
  console.log(`📊 HISTÓRICO INICIAL RECEBIDO: ${historico.length} resultados`);
  console.log('📤 Tentando enviar para:', `${BACKEND_URL}/api/historico`);
  
  // Envia todos de uma vez pro backend
  try {
    const response = await fetch(`${BACKEND_URL}/api/historico`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        resultados: historico
      })
    });
    
    if (response.ok) {
      const responseData = await response.json();
      console.log(`✅ HISTÓRICO ENVIADO: ${historico.length} resultados!`);
      console.log('📊 Resposta backend:', responseData);
      
      // Salva no storage local
      results = historico.map(r => ({
        data: r,
        timestamp,
        processed: new Date(timestamp).toLocaleString('pt-BR')
      }));
      lastResult = results[results.length - 1];
      chrome.storage.local.set({ results, lastResult });
      
    } else {
      console.error('❌ Backend retornou erro:', response.status, response.statusText);
      console.error('💡 Verifique se o backend está rodando em:', BACKEND_URL);
    }
  } catch (error) {
    console.error('❌ ERRO ao conectar no backend!');
    console.error('📍 URL tentada:', `${BACKEND_URL}/api/historico`);
    console.error('🔍 Detalhes:', error.message);
    console.error('💡 SOLUÇÕES:');
    console.error('   1. Backend está rodando? Execute: python backend/main.py');
    console.error('   2. Backend está na porta 8000?');
    console.error('   3. Verifique CORS no backend');
  }
}

// ============================================================
// Envia RESULTADO NOVO (um por vez) pro backend
// ============================================================
async function handleNewResult(data, timestamp) {
  const result = {
    data,
    timestamp,
    processed: new Date(timestamp).toLocaleString('pt-BR')
  };
  
  results.push(result);
  lastResult = result;
  
  // Mantém últimos 50 localmente (só pra exibir no popup)
  if (results.length > 50) {
    results = results.slice(-50);
  }
  
  chrome.storage.local.set({ results, lastResult });
  console.log('🎲 Resultado novo capturado:', data);
  console.log('📤 Enviando para:', `${BACKEND_URL}/api/resultado`);
  
  // ENVIA PARA O BACKEND
  try {
    const response = await fetch(`${BACKEND_URL}/api/resultado`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        winner: data.winner,
        player: data.player,
        banker: data.banker
      })
    });
    
    if (response.ok) {
      const responseData = await response.json();
      console.log('✅ Resultado novo enviado para backend LOCALHOST');
    } else {
      console.error('❌ Backend retornou erro:', response.status);
    }
  } catch (error) {
    console.error('❌ ERRO ao enviar resultado!');
    console.error('💡 Backend LOCALHOST está rodando? Execute: python main.py');
    console.error('🔍 Detalhes:', error.message);
  }
}

// Carrega dados ao iniciar
chrome.storage.local.get(['results', 'lastResult'], (data) => {
  if (data.results) results = data.results;
  if (data.lastResult) lastResult = data.lastResult;
  console.log('📂 Dados carregados:', results.length);
  console.log('🔧 MODO DEV ATIVO - Usando LOCALHOST:8000');
});
