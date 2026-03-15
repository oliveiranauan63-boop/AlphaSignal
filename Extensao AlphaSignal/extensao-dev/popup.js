console.log('🎨 Popup - Versão Backend');

const statusEl = document.getElementById('status');
const lastResultEl = document.getElementById('lastResult');
const totalCountEl = document.getElementById('totalCount');

// Carrega e atualiza
loadData();
setInterval(loadData, 2000);

function loadData() {
  chrome.runtime.sendMessage({ type: 'GET_RESULTS' }, (response) => {
    if (response) {
      updateUI(response.results, response.lastResult);
    }
  });
}

function updateUI(results, lastResult) {
  // Status
  if (lastResult) {
    statusEl.innerHTML = '<div class="status-text">🟢 Online</div>';
    statusEl.className = 'status online';
  } else {
    statusEl.innerHTML = '<div class="status-text">Aguardando dados...</div>';
    statusEl.className = 'status';
  }

  // Último resultado
  if (lastResult) {
    const d = lastResult.data;
    lastResultEl.innerHTML = `
      <div class="result-card">
        <div class="result-time">${lastResult.processed}</div>
        <div class="result-values">
          <span class="${d.winner === 'Player' ? 'winner' : ''}">Player: ${d.player}</span>
          <span class="${d.winner === 'Banker' ? 'winner' : ''}">Banker: ${d.banker}</span>
        </div>
        <div class="result-winner">Vencedor: ${d.winner}</div>
      </div>
    `;
  }

  totalCountEl.textContent = results?.length || 0;
}
