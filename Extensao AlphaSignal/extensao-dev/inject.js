// Protege contra execução duplicada
if (!window.__BACBO_INJECTED__) {
  window.__BACBO_INJECTED__ = true;
  
  console.log('🚀 Capturador BACBO v2.0 - COM HISTÓRICO INICIAL + ANTI-INATIVIDADE');

  const OriginalWebSocket = WebSocket;
  let lastSeen = null;
  let historicoEnviado = false; // Flag para enviar histórico só uma vez

  window.WebSocket = new Proxy(OriginalWebSocket, {
    construct(target, args) {
      const instance = new target(...args);
      
      const originalAddEventListener = instance.addEventListener;
      instance.addEventListener = function(type, listener, options) {
        if (type === 'message') {
          const wrappedListener = function(event) {
            let data = event.data;
            
            // Ignora ArrayBuffer (dados de vídeo)
            if (data instanceof ArrayBuffer) {
              return listener.call(this, event);
            }
            
            // Processa apenas strings com resultados
            if (typeof data === 'string' && data.includes('playerScore')) {
              
              // Extrai TODOS os resultados da mensagem
              const regex = /"winner":"(\w+)","playerScore":(\d+),"bankerScore":(\d+)/g;
              const results = [];
              let match;
              
              while ((match = regex.exec(data)) !== null) {
                results.push({
                  winner: match[1],
                  player: parseInt(match[2]),
                  banker: parseInt(match[3])
                });
              }
              
              if (results.length > 0) {
                
                // ============================================================
                // HISTÓRICO INICIAL - Envia TODOS os resultados na primeira vez
                // ============================================================
                if (!historicoEnviado && results.length > 1) {
                  console.log(`📊 HISTÓRICO INICIAL DETECTADO: ${results.length} resultados!`);
                  console.log('📤 Enviando TODOS pro backend...');
                  
                  // Envia TODOS os resultados do histórico
                  window.postMessage({
                    type: 'BACBO_HISTORICO',
                    data: results,
                    timestamp: Date.now()
                  }, '*');
                  
                  historicoEnviado = true;
                  lastSeen = `${results[results.length - 1].player}-${results[results.length - 1].banker}`;
                  
                  console.log('✅ Histórico inicial enviado!');
                }
                // ============================================================
                // RESULTADO NOVO - Envia só o último (mais recente)
                // ============================================================
                else {
                  const latest = results[results.length - 1];
                  const key = `${latest.player}-${latest.banker}`;
                  
                  // Só loga se for DIFERENTE do anterior
                  if (key !== lastSeen) {
                    lastSeen = key;
                    console.log('🎲 RESULTADO NOVO:', latest);
                    
                    window.postMessage({
                      type: 'BACBO_RESULT',
                      data: latest,
                      timestamp: Date.now()
                    }, '*');
                  }
                }
              }
            }
            
            return listener.call(this, event);
          };
          return originalAddEventListener.call(this, type, wrappedListener, options);
        }
        return originalAddEventListener.call(this, type, listener, options);
      };
      
      return instance;
    }
  });
  
  console.log('✅ Proxy WebSocket instalado com sucesso!');
  console.log('⏳ Aguardando histórico inicial...');

  // ==========================================
  // ANTI-INATIVIDADE: MOVIMENTO DO MOUSE
  // ==========================================
  
  function iniciarAntiInatividade() {
    console.log('🤖 Anti-inatividade ATIVADO');
    
    setInterval(() => {
      // Simula movimento do mouse (mais leve que click)
      const event = new MouseEvent('mousemove', {
        view: window,
        bubbles: true,
        cancelable: true,
        clientX: Math.random() * window.innerWidth,
        clientY: Math.random() * window.innerHeight
      });
      
      document.dispatchEvent(event);
      console.log('🖱️ Movimento anti-inatividade');
    }, 45000); // A cada 45 segundos
  }

  // ==========================================
  // FECHA POPUP DE SALDO/ERRO
  // ==========================================
  
  function fecharPopups() {
    // Procura botões de fechar
    const closeButtons = document.querySelectorAll(
      'button, [role="button"], .close, .dismiss, [aria-label*="close"], [aria-label*="Close"]'
    );
    
    closeButtons.forEach(btn => {
      const text = (btn.textContent || '').toLowerCase();
      const ariaLabel = (btn.getAttribute('aria-label') || '').toLowerCase();
      
      // Se contém palavras-chave de fechar/ok
      if (text.includes('close') || text.includes('ok') || text.includes('fechar') ||
          ariaLabel.includes('close') || ariaLabel.includes('fechar')) {
        
        // Verifica se está em um popup/modal
        const parent = btn.closest('[role="dialog"], [class*="modal"], [class*="popup"], [class*="dialog"]');
        if (parent) {
          const parentText = (parent.textContent || '').toLowerCase();
          
          // Se menciona saldo, erro, ou insuficiente
          if (parentText.includes('saldo') || 
              parentText.includes('balance') ||
              parentText.includes('insufficient') ||
              parentText.includes('insuficiente') ||
              parentText.includes('erro') ||
              parentText.includes('error')) {
            
            console.log('🚫 Fechando popup');
            btn.click();
          }
        }
      }
    });
  }

  // ==========================================
  // CLICA EM "CONTINUAR" (INATIVIDADE)
  // ==========================================
  
  function clicarContinuar() {
    const buttons = document.querySelectorAll('button, [role="button"]');
    
    buttons.forEach(btn => {
      const text = (btn.textContent || '').toLowerCase();
      
      if (text.includes('continuar') || 
          text.includes('continue') ||
          text.includes('sim') ||
          text.includes('yes') ||
          text.includes('jogar') ||
          text.includes('play')) {
        
        // Verifica se está em contexto de inatividade
        const parent = btn.closest('[role="dialog"], [class*="modal"], [class*="popup"]');
        if (parent) {
          const parentText = (parent.textContent || '').toLowerCase();
          
          if (parentText.includes('inativ') || 
              parentText.includes('inactive') ||
              parentText.includes('ausente') ||
              parentText.includes('away')) {
            
            console.log('▶️ Clicando em continuar');
            btn.click();
          }
        }
      }
    });
  }

  // ==========================================
  // MONITOR CONTÍNUO
  // ==========================================
  
  function iniciarMonitor() {
    // Monitora popups a cada 5 segundos
    setInterval(() => {
      fecharPopups();
      clicarContinuar();
    }, 5000);
    
    console.log('✅ Monitor de popups ativado');
  }

  // ==========================================
  // INICIALIZAÇÃO
  // ==========================================
  
  // Aguarda página carregar completamente
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        iniciarAntiInatividade();
        iniciarMonitor();
        console.log('✅ Anti-inatividade e monitor totalmente carregados');
      }, 3000);
    });
  } else {
    setTimeout(() => {
      iniciarAntiInatividade();
      iniciarMonitor();
      console.log('✅ Anti-inatividade e monitor totalmente carregados');
    }, 3000);
  }
}
