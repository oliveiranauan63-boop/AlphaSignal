# 🎲 BacBo AI Signals - Extensão Chrome

Extensão que captura resultados do Bac Bo e envia para o backend.

## 🚀 Instalação

1. Abra o Chrome
2. Vá em `chrome://extensions`
3. Ative "Modo do desenvolvedor"
4. Clique em "Carregar sem compactação"
5. Selecione a pasta `extension`

## ⚙️ Configuração

Antes de usar, edite `background.js` e altere a URL do backend:

```javascript
const BACKEND_URL = 'http://localhost:8000';  // Sua URL aqui
```

## 📱 Como Usar

1. Abra o site do Bac Bo (Evolution Gaming)
2. A extensão começa a capturar automaticamente
3. Clique no ícone 🎲 para ver o popup
4. Os dados são enviados para o backend em tempo real

## 🔧 Como Funciona

1. `inject.js` - Intercepta WebSocket do site
2. `content.js` - Repassa dados para background
3. `background.js` - Envia para backend via POST
4. `popup.html/js` - Interface de status

## ⚠️ Importante

- Mantenha o backend rodando
- A aba do Bac Bo deve estar aberta
- Pode minimizar, mas não fechar a aba
