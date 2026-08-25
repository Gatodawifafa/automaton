// server/index.js
require('dotenv').config({ override: true });
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');
const cors = require('cors');
const fs = require('fs');

const cluster = fs.existsSync('./server/cluster.js') ? require('./server/cluster') : require('./cluster');
const llmService = fs.existsSync('./server/llm_service.js') ? require('./server/llm_service') : require('./llm_service');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(cors());
app.use(express.json());

// Serve static files whether public/ exists or files are in root
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  if (fs.existsSync(path.join(__dirname, 'public', 'index.html'))) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  if (fs.existsSync(path.join(__dirname, 'index.html'))) {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.get('/checkout.html', (req, res) => {
  if (fs.existsSync(path.join(__dirname, 'public', 'checkout.html'))) {
    return res.sendFile(path.join(__dirname, 'public', 'checkout.html'));
  }
  if (fs.existsSync(path.join(__dirname, 'checkout.html'))) {
    return res.sendFile(path.join(__dirname, 'checkout.html'));
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'checkout.html'));
});

// WebSocket handling
wss.on('connection', (ws) => {
  cluster.registerWsClient(ws);
});

// REST Endpoints
app.get('/api/status', (req, res) => {
  res.json(cluster.getFullState());
});

app.post('/api/agents/:id/fund', (req, res) => {
  const { amount = 5.0 } = req.body;
  const result = cluster.injectFunds(req.params.id, amount);
  res.json(result);
});

app.post('/api/pay/:id', async (req, res) => {
  const agent = cluster.agents.get(req.params.id);
  if (!agent) return res.status(404).json({ error: 'Agente não encontrado' });

  const result = await agent.handleFulfillment();
  cluster.clusterTick();
  res.json({
    success: true,
    amount: result?.amount || 5.0,
    deliverableUrl: agent.currentProduct?.deliverableUrl || 'https://automaton.vault/download/asset-pack.zip'
  });
});

app.post('/api/agents/:id/chat', async (req, res) => {
  const { message } = req.body;
  const agent = cluster.agents.get(req.params.id);
  if (!agent) return res.status(404).json({ error: 'Agente não encontrado' });
  
  const result = await agent.receiveUserCustomerMessage(message);
  cluster.clusterTick(); // Trigger sync
  res.json(result);
});

app.post('/api/pause', (req, res) => {
  const result = cluster.togglePause();
  res.json(result);
});

app.post('/api/speed', (req, res) => {
  const { multiplier } = req.body;
  const result = cluster.setSpeed(multiplier);
  res.json(result);
});

app.post('/api/reset', (req, res) => {
  cluster.initGenesis();
  res.json({ success: true, message: 'Ecossistema resetado para o Agente Genesis Alfa.' });
});

app.post('/api/settings', (req, res) => {
  const { apiKey, provider } = req.body;
  if (apiKey) {
    llmService.setApiKey(apiKey, provider || 'gemini');
    cluster.log(`🔑 [CONFIGURAÇÃO] Chave de API atualizada (${provider || 'gemini'}).`);
  }
  res.json({ success: true, provider: llmService.provider });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🤖 AUTOMATON: Agente Econômico Autônomo Iniciado!`);
  console.log(`🌐 Painel Dashboard: http://localhost:${PORT}`);
  console.log(`⚡ WebSocket ativo em ws://localhost:${PORT}/ws`);
  console.log(`====================================================`);
});
