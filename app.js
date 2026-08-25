// public/app.js

class AutomatonApp {
  constructor() {
    this.ws = null;
    this.agents = [];
    this.genealogy = [];
    this.stats = {
      totalRevenueEcosystem: 0,
      totalSalesCount: 0,
      totalClonesSpawned: 0,
      totalDeaths: 0
    };
    this.selectedAgentId = 'ALFA-01';
    this.speedMultiplier = 5;

    // DOM Elements
    this.elGlobalRevenue = document.getElementById('global-revenue');
    this.elGlobalSales = document.getElementById('global-sales');
    this.elGlobalClones = document.getElementById('global-clones');
    this.elGlobalDeaths = document.getElementById('global-deaths');
    this.elAgentCount = document.getElementById('agent-count');
    this.elAgentsList = document.getElementById('agents-list');

    // Current Agent Elements
    this.elCurrAgentName = document.getElementById('curr-agent-name');
    this.elCurrAgentGen = document.getElementById('curr-agent-gen');
    this.elCurrAgentStatus = document.getElementById('curr-agent-status');
    this.elCurrAgentBalance = document.getElementById('curr-agent-balance');
    this.elReplicationProgress = document.getElementById('replication-progress');
    this.elReplicationPercent = document.getElementById('replication-percent');
    this.elCurrAgentTimer = document.getElementById('curr-agent-timer');
    this.elCurrAgentEarned = document.getElementById('curr-agent-earned');
    this.elCurrAgentSpent = document.getElementById('curr-agent-spent');
    this.elCurrAgentSalesCount = document.getElementById('curr-agent-sales-count');

    // Product Elements
    this.elCurrProdPrice = document.getElementById('curr-prod-price');
    this.elCurrProdTitle = document.getElementById('curr-prod-title');
    this.elCurrProdDesc = document.getElementById('curr-prod-desc');
    this.elCurrProdNiche = document.getElementById('curr-prod-niche');
    this.elCurrAgentDna = document.getElementById('curr-agent-dna');

    // Logs & Chat
    this.elThoughtList = document.getElementById('thought-log-list');
    this.elCustName = document.getElementById('cust-name');
    this.elCustRole = document.getElementById('cust-role');
    this.elCustTemperament = document.getElementById('cust-temperament');
    this.elChatStatusBadge = document.getElementById('chat-status-badge');
    this.elChatMessages = document.getElementById('chat-messages');
    this.elGenealogyTree = document.getElementById('genealogy-tree-list');

    // Controls
    this.btnInjectFund = document.getElementById('btn-inject-fund');
    this.btnReset = document.getElementById('btn-reset');
    this.btnTogglePause = document.getElementById('btn-toggle-pause');
    this.elWalletAddr = document.getElementById('curr-agent-wallet-addr');
    this.btnOpenSettings = document.getElementById('btn-open-settings');
    this.btnCloseSettings = document.getElementById('btn-close-settings');
    this.modalSettings = document.getElementById('settings-modal');
    this.btnSaveSettings = document.getElementById('btn-save-settings');
    this.selectProvider = document.getElementById('select-provider');
    this.inputApiKey = document.getElementById('input-api-key');

    this.formUserChat = document.getElementById('form-user-chat');
    this.inputUserMessage = document.getElementById('input-user-message');

    this.initEvents();
    this.initWebSocket();
  }

  initEvents() {
    // Toggle Pause
    this.btnTogglePause?.addEventListener('click', () => {
      fetch('/api/pause', { method: 'POST' })
        .then(r => r.json())
        .then(data => {
          if (data.isRunning) {
            this.btnTogglePause.innerHTML = '⏸️ PAUSAR';
            this.btnTogglePause.style.borderColor = 'var(--neon-cyan)';
            this.btnTogglePause.style.color = 'var(--neon-cyan)';
          } else {
            this.btnTogglePause.innerHTML = '▶️ RETOMAR';
            this.btnTogglePause.style.borderColor = 'var(--neon-green)';
            this.btnTogglePause.style.color = 'var(--neon-green)';
          }
        });
    });

    // Speed buttons
    document.querySelectorAll('.btn-speed').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-speed').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const speed = Number(btn.dataset.speed);
        this.setSpeed(speed);
      });
    });

    // Inject Fund
    this.btnInjectFund.addEventListener('click', () => {
      this.injectFunds(this.selectedAgentId, 5.0);
    });

    // Reset Ecosystem
    this.btnReset.addEventListener('click', () => {
      if (confirm('Deseja zerar a simulação e reiniciar com o Agente Alfa-Genesis?')) {
        fetch('/api/reset', { method: 'POST' })
          .then(r => r.json())
          .then(() => {
            this.selectedAgentId = 'ALFA-01';
            window.location.reload();
          });
      }
    });

    // Settings Modal
    this.btnOpenSettings.addEventListener('click', () => {
      this.modalSettings.classList.add('open');
    });
    this.btnCloseSettings.addEventListener('click', () => {
      this.modalSettings.classList.remove('open');
    });
    this.btnSaveSettings.addEventListener('click', () => {
      const provider = this.selectProvider.value;
      const apiKey = this.inputApiKey.value;
      fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey })
      }).then(() => {
        this.modalSettings.classList.remove('open');
      });
    });

    // User Interactive Customer Chat
    this.formUserChat.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = this.inputUserMessage.value.trim();
      if (!msg) return;

      this.inputUserMessage.value = '';
      fetch(`/api/agents/${this.selectedAgentId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg })
      });
    });
  }

  initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('⚡ Conectado ao servidor do Automaton');
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.handleWsMessage(msg);
      } catch (err) {
        console.error('Erro ao processar mensagem do socket:', err);
      }
    };

    this.ws.onclose = () => {
      console.warn('Conexão perdida. Tentando reconectar em 2s...');
      setTimeout(() => this.initWebSocket(), 2000);
    };
  }

  handleWsMessage(msg) {
    if (msg.type === 'INIT_STATE') {
      this.agents = msg.data.agents;
      this.genealogy = msg.data.genealogy;
      this.stats = msg.data.stats;
      this.speedMultiplier = msg.data.speedMultiplier;
      this.renderAll();
    } else if (msg.type === 'SYNC') {
      this.agents = msg.data.agents;
      this.stats = msg.data.stats;
      this.speedMultiplier = msg.data.speedMultiplier;
      this.renderAll();
    } else if (msg.type === 'CLONE_SPAWNED') {
      // Auto switch focus to new clone if genesis died
      const selected = this.agents.find(a => a.id === this.selectedAgentId);
      if (!selected || selected.state === 'DEAD') {
        this.selectedAgentId = msg.data.clone.id;
      }
      this.renderAll();
    }
  }

  async setSpeed(multiplier) {
    await fetch('/api/speed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ multiplier })
    });
  }

  async injectFunds(agentId, amount) {
    await fetch(`/api/agents/${agentId}/fund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount })
    });
  }

  renderAll() {
    this.renderHeaderStats();
    this.renderAgentsColony();
    this.renderCurrentAgent();
    this.renderGenealogy();
  }

  renderHeaderStats() {
    this.elGlobalRevenue.textContent = `€${this.stats.totalRevenueEcosystem.toFixed(2)}`;
    this.elGlobalSales.textContent = this.stats.totalSalesCount;
    this.elGlobalClones.textContent = this.stats.totalClonesSpawned;
    this.elGlobalDeaths.textContent = this.stats.totalDeaths;
    this.elAgentCount.textContent = this.agents.length;
  }

  renderAgentsColony() {
    // If selected agent no longer exists, select first
    if (!this.agents.find(a => a.id === this.selectedAgentId) && this.agents.length > 0) {
      this.selectedAgentId = this.agents[0].id;
    }

    this.elAgentsList.innerHTML = '';

    this.agents.forEach(agent => {
      const isSelected = agent.id === this.selectedAgentId;
      const isDead = agent.state === 'DEAD' || agent.state === 'EXPIRED';

      const card = document.createElement('div');
      card.className = `agent-colony-card ${isSelected ? 'selected' : ''} ${isDead ? 'dead' : ''}`;
      
      let stateBadgeClass = 'active';
      if (agent.state === 'NEGOTIATING') stateBadgeClass = 'negotiating';
      else if (agent.state === 'PROSPECTING') stateBadgeClass = 'prospecting';
      else if (isDead) stateBadgeClass = 'dead';

      card.innerHTML = `
        <div class="card-top">
          <span class="agent-name-tag">${agent.name}</span>
          <span class="badge-state ${stateBadgeClass}">${agent.state}</span>
        </div>
        <div class="card-mid">
          <span class="card-balance ${agent.wallet.balance > agent.wallet.initialBalance ? 'neon-green' : (agent.wallet.balance < 1 ? 'neon-red' : 'neon-cyan')}">€${agent.wallet.balance.toFixed(2)}</span>
          <span class="card-gen">Gen ${agent.generation}</span>
        </div>
        <div class="card-bot">
          <span>Vendas: ${agent.salesCount}</span>
          <span>ROI: ${agent.wallet.roi}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        this.selectedAgentId = agent.id;
        this.renderAll();
      });

      this.elAgentsList.appendChild(card);
    });
  }

  renderCurrentAgent() {
    const agent = this.agents.find(a => a.id === this.selectedAgentId);
    if (!agent) return;

    // Title & Status
    this.elCurrAgentName.textContent = agent.name;
    this.elCurrAgentGen.textContent = `GEN ${agent.generation}`;
    this.elCurrAgentStatus.textContent = agent.state;
    this.elCurrAgentStatus.className = `status-badge ${agent.state.toLowerCase()}`;

    if (this.elWalletAddr) {
      this.elWalletAddr.textContent = agent.wallet?.ethAddress || '0x...';
    }

    // Wallet Metrics
    this.elCurrAgentBalance.textContent = `€${agent.wallet.balance.toFixed(4)}`;
    this.elCurrAgentBalance.className = `balance-number ${agent.wallet.balance >= 12 ? 'neon-green' : (agent.wallet.balance < 1 ? 'neon-red' : 'neon-cyan')}`;

    const progressPct = Math.min(100, Math.max(0, (agent.wallet.balance / agent.wallet.targetReplicationBalance) * 100));
    this.elReplicationProgress.style.width = `${progressPct.toFixed(1)}%`;
    this.elReplicationPercent.textContent = `${progressPct.toFixed(0)}%`;

    this.elCurrAgentTimer.textContent = agent.wallet.remainingTimeFormatted;
    if (agent.wallet.remainingTimeSeconds < 3600) {
      this.elCurrAgentTimer.classList.add('neon-red');
    } else {
      this.elCurrAgentTimer.classList.remove('neon-red');
    }

    this.elCurrAgentEarned.textContent = `€${agent.wallet.totalEarned.toFixed(2)}`;
    this.elCurrAgentSpent.textContent = `€${agent.wallet.totalSpent.toFixed(4)}`;
    this.elCurrAgentSalesCount.textContent = agent.salesCount;

    // Current Product
    if (agent.currentProduct) {
      this.elCurrProdPrice.textContent = `€${agent.currentProduct.price.toFixed(2)}`;
      this.elCurrProdTitle.textContent = agent.currentProduct.title;
      this.elCurrProdDesc.textContent = agent.currentProduct.description;
      this.elCurrProdNiche.textContent = `Nicho: ${agent.currentProduct.niche}`;
    } else {
      this.elCurrProdPrice.textContent = '€--';
      this.elCurrProdTitle.textContent = 'Ideando novo produto...';
      this.elCurrProdDesc.textContent = 'O agente está analisando nichos de conversão rápida.';
      this.elCurrProdNiche.textContent = `Nicho: ${agent.dna?.nicheFocus || 'Geral'}`;
    }

    // DNA Profile
    this.elCurrAgentDna.innerHTML = `
      <span class="dna-pill">🎯 Foco: ${agent.dna.nicheFocus}</span>
      <span class="dna-pill">⚡ Agressividade: ${agent.dna.priceAggressiveness}x</span>
      <span class="dna-pill">🤝 Flexibilidade: ${(agent.dna.negotiationFlexibility * 100).toFixed(0)}%</span>
      <span class="dna-pill">🎲 Risco: ${(agent.dna.riskTolerance * 100).toFixed(0)}%</span>
    `;

    // Thoughts
    this.renderThoughts(agent.recentThoughts);

    // Sales Room & Chat
    this.renderChatRoom(agent);
  }

  renderThoughts(thoughts) {
    this.elThoughtList.innerHTML = '';
    if (!thoughts || thoughts.length === 0) {
      this.elThoughtList.innerHTML = '<div style="color: var(--text-dim); font-size: 0.75rem; padding: 10px;">Aguardando primeiro raciocínio cognitivo...</div>';
      return;
    }

    thoughts.forEach(th => {
      const timeStr = new Date(th.timestamp).toLocaleTimeString();
      const div = document.createElement('div');
      div.className = 'thought-item';
      
      const costBadge = th.cost < 0 ? `<span class="thought-cost">€${th.cost.toFixed(4)}</span>` : '';

      div.innerHTML = `
        <div class="thought-top">
          <span>[${timeStr}] • Saldo: €${th.balanceAfter.toFixed(4)}</span>
          ${costBadge}
        </div>
        <div class="thought-text">${th.text}</div>
      `;
      this.elThoughtList.appendChild(div);
    });
  }

  renderChatRoom(agent) {
    if (agent.currentLead) {
      this.elCustName.textContent = agent.currentLead.name;
      this.elCustRole.textContent = `${agent.currentLead.role} • Orçamento: até €${agent.currentLead.budgetMax.toFixed(2)}`;
      this.elCustTemperament.textContent = `Perfil: ${agent.currentLead.temperament}`;
      this.elChatStatusBadge.textContent = 'EM NEGOCIAÇÃO';
      this.elChatStatusBadge.className = 'badge-negotiation';
    } else {
      this.elCustName.textContent = 'Procurando novo lead...';
      this.elCustRole.textContent = 'Aguardando prospecto qualificado';
      this.elCustTemperament.textContent = 'Orientação: Venda direta';
      this.elChatStatusBadge.textContent = 'PROSPECTANDO';
      this.elChatStatusBadge.className = 'badge-state prospecting';
    }

    this.elChatMessages.innerHTML = '';
    if (!agent.conversationHistory || agent.conversationHistory.length === 0) {
      this.elChatMessages.innerHTML = '<div style="color: var(--text-dim); font-size: 0.75rem; text-align: center; margin-top: 20px;">Nenhuma conversa ativa no momento.</div>';
      return;
    }

    agent.conversationHistory.forEach(msg => {
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble ${msg.sender}`;
      bubble.innerHTML = `
        <div class="chat-sender">${msg.senderName || (msg.sender === 'agent' ? agent.name : 'Cliente')}</div>
        <div class="chat-text">${msg.text}</div>
      `;
      this.elChatMessages.appendChild(bubble);
    });

    this.elChatMessages.scrollTop = this.elChatMessages.scrollHeight;
  }

  renderGenealogy() {
    this.elGenealogyTree.innerHTML = '';
    this.agents.forEach(a => {
      const isDead = a.state === 'DEAD' || a.state === 'EXPIRED';
      const node = document.createElement('div');
      node.className = `genealogy-node ${isDead ? 'dead' : 'active'}`;
      node.innerHTML = `
        <span>${a.parentId ? '↳ ' : '👑 '}${a.name} (G${a.generation})</span>
        <span style="font-weight: 700;">€${a.wallet.balance.toFixed(2)}</span>
      `;
      this.elGenealogyTree.appendChild(node);
    });
  }
}

// Start on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.automaton = new AutomatonApp();
});
