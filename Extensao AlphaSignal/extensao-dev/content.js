
console.log('🎯 BacBo Capture v2.0 - COM HISTÓRICO INICIAL');

// Escuta mensagens do inject.js
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  
  // ============================================================
  // HISTÓRICO INICIAL - Múltiplos resultados de uma vez
  // ============================================================
  if (event.data.type === 'BACBO_HISTORICO') {
    const resultados = event.data.data;
    console.log(`📊 HISTÓRICO RECEBIDO: ${resultados.length} resultados`);
    console.log('📤 Enviando para background...');
    
    chrome.runtime.sendMessage({
      type: 'HISTORICO_INICIAL',
      data: resultados,
      timestamp: Date.now()
    }).then(() => {
      console.log(`✅ Histórico de ${resultados.length} resultados enviado!`);
    }).catch((error) => {
      console.error('❌ Erro ao enviar histórico:', error);
    });
  }
  
  // ============================================================
  // RESULTADO NOVO - Um resultado por vez
  // ============================================================
  if (event.data.type === 'BACBO_RESULT') {
    console.log('🎲 RESULTADO NOVO recebido:', event.data.data);
    
    chrome.runtime.sendMessage({
      type: 'NEW_RESULT',
      data: event.data.data,
      timestamp: Date.now()
    }).then(() => {
      console.log('✅ Resultado novo enviado!');
    }).catch((error) => {
      console.error('❌ Erro ao enviar resultado:', error);
    });
  }
});

console.log('🎯 BacBo Capture - Aguardando histórico inicial e novos resultados...');