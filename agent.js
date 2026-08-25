// server/agent.js
const Wallet = require('./wallet');
const llmService = require('./llm_service');

class SurvivalAgent {
  constructor({
    id,
    name,
    generation = 0,
    parentId = null,
    initialBalance = 5.00,
    targetReplicationBalance = 12.00,
    lifespanHours = 24,
    dna = null
  }) {
    this.id = id || 'agent_' + Math.random().toString(36).substring(2, 8);
    this.name = name || (generation === 0 ? `Alfa-${this.id.slice(-3).toUpperCase()}` : `Clone-G${generation}-${this.id.slice(-3).toUpperCase()}`);
    this.generation = generation;
    this.parentId = parentId;
    this.createdAt = Date.now();
    
    this.wallet = new Wallet(initialBalance, targetReplicationBalance, lifespanHours);
    
    // DNA do agente (parâmetros de tomada de decisão)
    this.dna = dna || {
      nicheFocus: "Geral / Digital Assets",
      priceAggressiveness: 1.0,
      negotiationFlexibility: 0.6,
      riskTolerance: 0.5,
      pitchStyle: "Consultivo & Focado em ROI",
      learnedLessons: []
    };

    this.state = 'INITIALIZING'; // 'INITIALIZING' | 'IDEATING' | 'PROSPECTING' | 'NEGOTIATING' | 'FULFILLING' | 'REPLICATING' | 'DEAD' | 'EXPIRED'
    this.isProcessing = false;
    this.stepCount = 0;

    this.currentProduct = null;
    this.productsCreated = [];
    this.currentLead = null;
    this.conversationHistory = []; // { id, sender: 'agent'|'customer', text, timestamp, isThought }
    this.thoughts = []; // { id, timestamp, text, cost, state }
    this.salesHistory = []; // { id, productTitle, amount, buyerName, timestamp }
    this.clonesSpawned = []; // IDs of spawned child clones

    this.addThought(`[NASCIMENTO] Agente ativado. Geração: ${this.generation}. Saldo inicial: €${this.wallet.balance.toFixed(2)}. Objetivo: Sobreviver e lucrar para replicação em até ${this.wallet.lifespanHours}h.`);
  }

  addThought(text, costTx = null) {
    const thought = {
      id: 'th_' + Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      text,
      state: this.state,
      cost: costTx ? costTx.amount : 0,
      balanceAfter: Number(this.wallet.balance.toFixed(4))
    };
    this.thoughts.unshift(thought);
    if (this.thoughts.length > 50) this.thoughts.pop();
    return thought;
  }

  async tick(speedMultiplier = 1) {
    if (this.state === 'DEAD' || this.state === 'EXPIRED' || this.isProcessing) {
      return null;
    }

    // Deduct server execution cost
    const simMinutes = (1.5 * speedMultiplier) / 60; // simulated minutes per tick
    this.wallet.deductServerCost(simMinutes);

    // Check life status
    if (this.wallet.isBankrupt()) {
      this.state = 'DEAD';
      this.addThought(`💀 [MORTE POR FALÊNCIA] Saldo esgotado (€${this.wallet.balance.toFixed(2)}). Processo encerrado sem capital para continuar pensando.`);
      return { event: 'AGENT_DIED', reason: 'BANKRUPT', agentId: this.id };
    }

    if (this.wallet.isExpired(speedMultiplier)) {
      this.state = 'EXPIRED';
      this.addThought(`⌛ [MORTE POR TEMPO] Limite de ${this.wallet.lifespanHours}h atingido sem atingir o limiar de multiplicação. Processo encerrado.`);
      return { event: 'AGENT_DIED', reason: 'EXPIRED', agentId: this.id };
    }

    // Check replication trigger
    if (this.wallet.canReplicate() && this.state !== 'REPLICATING' && this.state !== 'NEGOTIATING') {
      return await this.handleReplication();
    }

    this.isProcessing = true;
    let tickResult = null;

    try {
      this.stepCount++;
      switch (this.state) {
        case 'INITIALIZING':
        case 'IDEATING':
          tickResult = await this.handleIdeation();
          break;
        case 'PROSPECTING':
          tickResult = await this.handleProspecting();
          break;
        case 'NEGOTIATING':
          tickResult = await this.handleNegotiationStep();
          break;
        case 'FULFILLING':
          tickResult = await this.handleFulfillment();
          break;
        default:
          this.state = 'IDEATING';
          break;
      }
    } catch (err) {
      console.error(`Erro no ciclo do agente ${this.id}:`, err);
    } finally {
      this.isProcessing = false;
    }

    return tickResult;
  }

  // 1. Fase de Ideação: Criar Produto / Micro-serviço
  async handleIdeation() {
    this.state = 'IDEATING';
    const ideationResult = await llmService.generateProductIdeation(this);
    
    // Deduct token cost
    const tx = this.wallet.deductTokenCost(ideationResult.inputTokens, ideationResult.outputTokens, 'Planejamento de Produto e Análise de Nicho');
    this.addThought(ideationResult.thought, tx);

    this.currentProduct = ideationResult.product;
    this.productsCreated.push(ideationResult.product);
    this.state = 'PROSPECTING';

    return {
      event: 'PRODUCT_CREATED',
      agentId: this.id,
      product: this.currentProduct
    };
  }

  // 2. Fase de Prospecção: Localizar Comprador
  async handleProspecting() {
    if (!this.currentProduct) {
      this.state = 'IDEATING';
      return null;
    }

    this.state = 'PROSPECTING';
    const prospectResult = await llmService.generateProspect(this, this.currentProduct);
    
    const tx = this.wallet.deductTokenCost(prospectResult.inputTokens, prospectResult.outputTokens, 'Radar de Leads e Envio de Pitch Inicial');
    this.addThought(prospectResult.thought, tx);

    this.currentLead = prospectResult.lead;
    this.conversationHistory = [
      {
        id: 'msg_' + Math.random().toString(36).substring(2, 7),
        sender: 'customer',
        senderName: this.currentLead.name,
        text: prospectResult.initialMessage,
        timestamp: Date.now()
      }
    ];

    this.state = 'NEGOTIATING';
    return {
      event: 'LEAD_ACQUIRED',
      agentId: this.id,
      lead: this.currentLead
    };
  }

  // 3. Fase de Negociação: Conversar com o lead e fechar venda
  async handleNegotiationStep() {
    if (!this.currentLead || !this.currentProduct) {
      this.state = 'IDEATING';
      return null;
    }

    const turn = this.conversationHistory.filter(m => m.sender === 'agent').length;

    // Resposta do Agente
    const agentReplyResult = await llmService.generateAgentSalesReply(this, this.currentProduct, this.conversationHistory, this.currentLead);
    const agentTx = this.wallet.deductTokenCost(agentReplyResult.inputTokens, agentReplyResult.outputTokens, 'Estratégia de Atendimento e Negociação');
    this.addThought(agentReplyResult.thought, agentTx);

    this.conversationHistory.push({
      id: 'msg_' + Math.random().toString(36).substring(2, 7),
      sender: 'agent',
      senderName: this.name,
      text: agentReplyResult.reply,
      timestamp: Date.now()
    });

    // Resposta do Cliente Simulado
    const customerResult = await llmService.generateCustomerReply(this.currentLead, agentReplyResult.reply, turn + 1, this.currentProduct);
    
    this.conversationHistory.push({
      id: 'msg_' + Math.random().toString(36).substring(2, 7),
      sender: 'customer',
      senderName: this.currentLead.name,
      text: customerResult.customerText,
      timestamp: Date.now()
    });

    if (customerResult.willBuy) {
      this.state = 'FULFILLING';
      return {
        event: 'SALE_CONFIRMED',
        agentId: this.id,
        price: agentReplyResult.proposedPrice || this.currentProduct.price,
        leadName: this.currentLead.name
      };
    } else if (turn >= 2) {
      // Lead encerrou sem compra
      this.addThought(`[FEEDBACK DE NEGOCIAÇÃO] Lead ${this.currentLead.name} não converteu desta vez. Reajustando estratégia para o próximo prospecto.`);
      this.currentLead = null;
      this.state = 'PROSPECTING';
      return {
        event: 'LEAD_LOST',
        agentId: this.id
      };
    }

    return {
      event: 'CONVERSATION_UPDATED',
      agentId: this.id,
      lastMessage: customerResult.customerText
    };
  }

  // 4. Fase de Cumprimento & Entrega: Receber o dinheiro
  async handleFulfillment() {
    const saleAmount = this.currentProduct ? this.currentProduct.price : 5.00;
    const buyer = this.currentLead ? this.currentLead.name : 'Cliente Anônimo';
    const prodTitle = this.currentProduct ? this.currentProduct.title : 'Produto Digital';

    const tx = this.wallet.credit(saleAmount, `Venda Concluída: ${prodTitle}`, { buyer });
    
    this.salesHistory.unshift({
      id: 'sale_' + Math.random().toString(36).substring(2, 8),
      productTitle: prodTitle,
      amount: saleAmount,
      buyerName: buyer,
      timestamp: Date.now()
    });

    this.addThought(`🎉 [VENDA REALIZADA COM SUCESSO!] Recebidos €${saleAmount.toFixed(2)} de ${buyer}. Saldo atualizado para €${this.wallet.balance.toFixed(2)}. Produto entregue.`);

    // Reset lead for next cycle
    this.currentLead = null;
    this.state = this.wallet.canReplicate() ? 'REPLICATING' : 'IDEATING';

    return {
      event: 'PAYMENT_RECEIVED',
      agentId: this.id,
      amount: saleAmount,
      newBalance: this.wallet.balance
    };
  }

  // 5. Fase de Mitose / Replicação: Gerar Clone
  async handleReplication() {
    this.state = 'REPLICATING';
    const seedCapital = 5.00; // Capital inicial fornecido ao clone

    if (this.wallet.balance < seedCapital + 1.0) {
      this.state = 'IDEATING';
      return null;
    }

    const mitosisResult = await llmService.generateMitosisMutation(this);
    const tx = this.wallet.deductTokenCost(mitosisResult.inputTokens, mitosisResult.outputTokens, 'Compilação de DNA e Script de Mitose');
    this.addThought(mitosisResult.thought, tx);

    // Deduz semente da carteira do pai
    this.wallet.deduct(seedCapital, `Alocação de Capital Semente para Clone Filho (Gen ${this.generation + 1})`);

    const cloneData = {
      parentId: this.id,
      generation: this.generation + 1,
      initialBalance: seedCapital,
      dna: mitosisResult.mutation
    };

    this.addThought(`🧬 [CLONAGEM CONCLUÍDA] Filho gerado com €${seedCapital.toFixed(2)}. Saldo restante do pai: €${this.wallet.balance.toFixed(2)}. Retornando à busca de novas vendas.`);
    this.state = 'IDEATING';

    return {
      event: 'SPAWN_CLONE',
      parentAgentId: this.id,
      cloneData
    };
  }

  // Permite que o usuário do dashboard converse manualmente como cliente
  async receiveUserCustomerMessage(userText) {
    if (this.state === 'DEAD' || this.state === 'EXPIRED') {
      return { error: 'Agente não está ativo.' };
    }

    this.conversationHistory.push({
      id: 'msg_' + Math.random().toString(36).substring(2, 7),
      sender: 'customer',
      senderName: 'Você (Lead Real)',
      text: userText,
      timestamp: Date.now()
    });

    const leadMock = {
      name: 'Visitante Real',
      role: 'Interessado',
      budgetMax: 20.0,
      objectionList: []
    };

    const reply = await llmService.generateAgentSalesReply(
      this, 
      this.currentProduct || { id: 'p_custom', title: 'Consultoria / Solução de Automação', price: 5.0, niche: 'Geral' }, 
      this.conversationHistory, 
      leadMock
    );

    const tx = this.wallet.deductTokenCost(reply.inputTokens, reply.outputTokens, 'Atendimento de Lead Real');
    this.addThought(reply.thought, tx);

    this.conversationHistory.push({
      id: 'msg_' + Math.random().toString(36).substring(2, 7),
      sender: 'agent',
      senderName: this.name,
      text: reply.reply,
      timestamp: Date.now()
    });

    return {
      reply: reply.reply,
      thought: reply.thought,
      balance: this.wallet.balance
    };
  }

  toJSON(speedMultiplier = 1) {
    return {
      id: this.id,
      name: this.name,
      generation: this.generation,
      parentId: this.parentId,
      state: this.state,
      dna: this.dna,
      wallet: this.wallet.toJSON(speedMultiplier),
      currentProduct: this.currentProduct,
      productsCreatedCount: this.productsCreated.length,
      currentLead: this.currentLead,
      conversationHistory: this.conversationHistory,
      recentThoughts: this.thoughts.slice(0, 15),
      salesCount: this.salesHistory.length,
      salesHistory: this.salesHistory,
      clonesCount: this.clonesSpawned.length,
      createdAt: this.createdAt
    };
  }
}

module.exports = SurvivalAgent;
