# AlphaSignal - Sistema de Análise Inteligente para Bac Bo

Sistema privado para analisar resultados do jogo Bac Bo e gerar sinais inteligentes baseados em estatística, padrões e inteligência artificial.

## Funcionalidades

### Análise Inteligente
- **6 Modos de Estratégia:**
  - Normal: Probabilidade geral
  - Inteligente: Detecta tendências dominantes
  - Adaptativo: Pesos dinâmicos baseados em desempenho
  - Pressure: Análise de reversão de sequências
  - Consenso: Múltiplas estratégias concordando
  - Sem IA: Apenas estatística pura

### Inteligência Artificial
- **Gemini 2.5 Flash**: Interpreta sinais e tendências (chamado apenas quando sinal muda, economizando cota)
- **Groq (Llama 3.1 8B)**: Analisa padrões e probabilidades

### Análises Avançadas
- **Monte Carlo**: 5000 simulações para previsão
- **Drift Detection**: Detecta mudanças de comportamento da mesa
- **Heatmap de Padrões**: Visualiza padrões mais fortes

### Placar Automático com Gale
- Win/Loss detectado automaticamente ao receber novo resultado
- **1 Gale** incluso: se perder na entrada, entra novamente (G1). Se perder no G1, conta como LOSS
- Empate conta como WIN automaticamente
- Botões manuais disponíveis para correção

### Interface
- Dark Mode com estilo Neon/Cyber
- Histórico visual com círculos coloridos (até 150 resultados)
- Estatísticas em tempo real (atualização a cada 500ms)
- Alertas sonoros para sinais, vitórias e notificações
- Slider de probabilidade mínima ajustável (40% a 90%)

## Configuração

### Backend — `backend/.env`

Crie o arquivo `backend/.env` com base no `backend/.env.example`:

```env
APP_USER=admin
APP_PASSWORD=admin
GROQ_API_KEY=sua_chave_groq
GROQ_MODEL=llama-3.1-8b-instant
GEMINI_API_KEY=sua_chave_gemini
GEMINI_MODEL=gemini-2.5-flash
```

### Frontend — `frontend/.env`

Crie o arquivo `frontend/.env` com base no `frontend/.env.example`:

```env
REACT_APP_BACKEND_URL=http://localhost:8001
```

## Execução Local

```bash
# Backend
cd backend
pip install -r requirements.txt
python -m uvicorn server:app --reload --port 8001

# Frontend (em outro terminal)
cd frontend
npm install
npm start
```

O frontend abre automaticamente em `http://localhost:3000`.

## Extensão do Navegador

A extensão captura os resultados do jogo e envia automaticamente para o backend:

1. Abra `chrome://extensions`
2. Ative **Modo do desenvolvedor**
3. Clique em **Carregar sem compactação**
4. Selecione a pasta `extensao/extensao-dev`

## API Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | /api/login | Autenticação |
| GET | /api/state | Estado completo do sistema |
| POST | /api/historico | Recebe histórico inicial |
| POST | /api/resultado | Recebe novo resultado |
| POST | /api/strategy | Altera estratégia ativa |
| POST | /api/probability | Altera probabilidade mínima |
| POST | /api/signal/feedback | Registra vitória/derrota |
| POST | /api/reset | Reseta estatísticas |
| POST | /api/analyze | Força análise |

## Desenvolvido por

**Fernando** - 2026

Suporte: [WhatsApp](https://wa.me/5563981228800)
