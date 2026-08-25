// server/cluster.js
const SurvivalAgent = require('./agent');

class AgentCluster {
  constructor() {
    this.agents = new Map(); // id -> SurvivalAgent
    this.deadAgents = new Map();
    this.speedMultiplier = 5; // Default 5x speed for dynamic demo
    this.isRunning = true;
    this.tickIntervalMs = 2500;
    this.timer = null;
    this.wsClients = new Set();
    this.logs = [];

    // Global Statistics
    this.stats = {
      totalRevenueEcosystem: 0,
      totalSalesCount: 0,
      totalClonesSpawned: 0,
      totalDeaths: 0,
      startedAt: Date.now()
    };

    // Initialize Genesis Agent
    this.initGenesis();
    this.startLoop();
  }

  initGenesis() {
    this.agents.clear();
    this.deadAgents.clear();
    this.stats = {
      totalRevenueEcosystem: 0,
      totalSalesCount: 0,
      totalClonesSpawned: 0,
      totalDeaths: 0,
      startedAt: Date.now()
    };

    const genesis = new SurvivalAgent({
      id: 'ALFA-01',
      name: 'Alfa-Genesis (01)',
      generation: 0,
      initialBalance: 5.00,
      targetReplicationBalance: 12.00,
      lifespanHours: 24,
      dna: {
        nicheFocus: "Infoprodutos & Automação Web",
        priceAggressiveness: 1.0,
        negotiationFlexibility: 0.6,
        riskTolerance: 0.7,
        pitchStyle: "Consultivo & Alta Conversão",
        learnedLessons: ["Inicialização Genesis com meta de €12.00"]
      }
    });

    this.agents.set(genesis.id, genesis);
    this.log(`🌱 [ECOSSISTEMA INICIADO] Agente Alfa-Genesis criado com €5,00. Loop de sobrevivência ativado.`);
  }

  log(text) {
    const logItem = {
      id: 'log_' + Math.random().toString(36).substring(2, 8),
      timestamp: Date.now(),
      text
    };
    this.logs.unshift(logItem);
    if (this.logs.length > 100) this.logs.pop();
    this.broadcast({ type: 'LOG', data: logItem });
  }

  registerWsClient(ws) {
    this.wsClients.add(ws);
    // Send initial complete state
    ws.send(JSON.stringify({
      type: 'INIT_STATE',
      data: this.getFullState()
    }));

    ws.on('close', () => {
      this.wsClients.delete(ws);
    });
  }

  broadcast(message) {
    const jsonStr = JSON.stringify(message);
    for (const client of this.wsClients) {
      if (client.readyState === 1) { // OPEN
        client.send(jsonStr);
      }
    }
  }

  startLoop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(async () => {
      if (!this.isRunning) return;
      await this.clusterTick();
    }, this.tickIntervalMs);
  }

  async clusterTick() {
    const activeAgentsList = Array.from(this.agents.values()).filter(
      a => a.state !== 'DEAD' && a.state !== 'EXPIRED'
    );

    for (const agent of activeAgentsList) {
      const result = await agent.tick(this.speedMultiplier);

      if (result) {
        // Handle Death
        if (result.event === 'AGENT_DIED') {
          this.stats.totalDeaths++;
          this.log(`💀 [FALECIMENTO] Agente ${agent.name} (${agent.id}) morreu. Causa: ${result.reason === 'BANKRUPT' ? 'Falência Financeira' : 'Tempo Esgotado'}.`);
          this.deadAgents.set(agent.id, agent);
          this.broadcast({ type: 'AGENT_DIED', data: { agentId: agent.id, reason: result.reason } });
        }

        // Handle Sale / Payment
        if (result.event === 'PAYMENT_RECEIVED') {
          this.stats.totalRevenueEcosystem += result.amount;
          this.stats.totalSalesCount++;
          this.log(`💰 [LUCRO] Agente ${agent.name} faturou +€${result.amount.toFixed(2)}. Saldo total: €${result.newBalance.toFixed(2)}.`);
          this.broadcast({ type: 'SALE_EVENT', data: { agentId: agent.id, amount: result.amount, newBalance: result.newBalance } });
        }

        // Handle Mitosis / Clone Spawn
        if (result.event === 'SPAWN_CLONE') {
          const activeCount = Array.from(this.agents.values()).filter(a => a.state !== 'DEAD' && a.state !== 'EXPIRED').length;
          
          if (activeCount < 15) { // Cap at 15 concurrent active agents to protect RAM
            const { cloneData } = result;
            const cloneId = `CLONE-G${cloneData.generation}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
            
            const newClone = new SurvivalAgent({
              id: cloneId,
              name: `${agent.name}.Clone-${cloneData.generation}`,
              generation: cloneData.generation,
              parentId: agent.id,
              initialBalance: cloneData.initialBalance,
              targetReplicationBalance: 12.00,
              lifespanHours: 24,
              dna: cloneData.dna
            });

            this.agents.set(newClone.id, newClone);
            agent.clonesSpawned.push(newClone.id);
            this.stats.totalClonesSpawned++;

            this.log(`🧬 [NOVA VIDA] Agente ${agent.name} gerou um clone autônomo: ${newClone.name} com €${cloneData.initialBalance.toFixed(2)}.`);
            this.broadcast({ type: 'CLONE_SPAWNED', data: { parentId: agent.id, clone: newClone.toJSON(this.speedMultiplier) } });
          } else {
            this.log(`⚠️ [LIMITE DE POPULAÇÃO] Capacidade máxima de colônia atingida (15 agentes). Mitose adiada.`);
          }
        }
      }
    }

    // Broadcast periodic state sync
    this.broadcast({
      type: 'SYNC',
      data: {
        agents: this.getAgentsArray(),
        stats: this.stats,
        speedMultiplier: this.speedMultiplier
      }
    });
  }

  injectFunds(agentId, amount = 5.0) {
    const agent = this.agents.get(agentId);
    if (!agent) return { error: "Agente não encontrado" };
    agent.wallet.injectFunds(amount);
    if (agent.state === 'DEAD' || agent.state === 'EXPIRED') {
      agent.state = 'IDEATING';
      this.deadAgents.delete(agent.id);
    }
    this.log(`💉 [APORTE] Adicionados €${amount.toFixed(2)} ao agente ${agent.name}. Saldo: €${agent.wallet.balance.toFixed(2)}.`);
    return { success: true, balance: agent.wallet.balance };
  }

  togglePause() {
    this.isRunning = !this.isRunning;
    this.log(this.isRunning ? `▶️ [PLAY] Simulação retomada.` : `⏸️ [PAUSE] Simulação pausada.`);
    this.broadcast({ type: 'SYNC', data: this.getFullState() });
    return { isRunning: this.isRunning };
  }

  setSpeed(multiplier) {
    this.speedMultiplier = Math.max(1, Math.min(100, Number(multiplier)));
    this.log(`⚡ [VELOCIDADE] Simulação ajustada para ${this.speedMultiplier}x.`);
    return { speed: this.speedMultiplier };
  }

  getAgentsArray() {
    return Array.from(this.agents.values()).map(a => a.toJSON(this.speedMultiplier));
  }

  getGenealogyTree() {
    const all = Array.from(this.agents.values()).concat(Array.from(this.deadAgents.values()));
    return all.map(a => ({
      id: a.id,
      name: a.name,
      generation: a.generation,
      parentId: a.parentId,
      state: a.state,
      balance: a.wallet.balance,
      sales: a.salesHistory.length,
      clones: a.clonesSpawned.length
    }));
  }

  getFullState() {
    return {
      agents: this.getAgentsArray(),
      genealogy: this.getGenealogyTree(),
      stats: this.stats,
      speedMultiplier: this.speedMultiplier,
      isRunning: this.isRunning,
      logs: this.logs.slice(0, 30)
    };
  }
}

module.exports = new AgentCluster();
