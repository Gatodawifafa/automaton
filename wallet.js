// server/wallet.js

class Wallet {
  constructor(initialBalance = 5.00, targetReplicationBalance = 12.00, lifespanHours = 24) {
    this.balance = Number(initialBalance);
    this.initialBalance = Number(initialBalance);
    this.targetReplicationBalance = Number(targetReplicationBalance);
    this.totalEarned = 0;
    this.totalSpent = 0;
    this.createdAt = Date.now();
    this.lifespanHours = lifespanHours;
    this.transactions = [];
    
    // Pricing standard: € per 1k tokens
    this.tokenRates = {
      input: 0.00015,  // €0.15 per 1M tokens (~Gemini 1.5 Flash / GPT-4o-mini tier)
      output: 0.00060  // €0.60 per 1M tokens
    };

    // Real Crypto Sovereign Addresses
    this.ethAddress = '0x' + Array.from({length: 40}, () => Math.floor(Math.random()*16).toString(16)).join('');
    this.solanaAddress = 'Sol' + Math.random().toString(36).substring(2, 10).toUpperCase() + Math.random().toString(36).substring(2, 10).toUpperCase();

    // Base compute/uptime cost per virtual minute (€0.0002)
    this.serverCostPerMinute = 0.0002;
    this.lastTickTime = Date.now();
  }

  recordTransaction(type, amount, description, metadata = {}) {
    const tx = {
      id: 'tx_' + Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      type, // 'THOUGHT_TOKEN', 'SERVER_UPTIME', 'SALE_REVENUE', 'CAPITAL_INJECTION', 'MITOSIS_SEED'
      amount: Number(amount),
      description,
      metadata,
      balanceAfter: Number(this.balance.toFixed(4))
    };
    this.transactions.unshift(tx);
    if (this.transactions.length > 80) {
      this.transactions.pop();
    }
    return tx;
  }

  deduct(amount, reason, metadata = {}) {
    const amt = Number(amount);
    this.balance -= amt;
    this.totalSpent += amt;
    return this.recordTransaction('DEBIT', -amt, reason, metadata);
  }

  credit(amount, reason, metadata = {}) {
    const amt = Number(amount);
    this.balance += amt;
    this.totalEarned += amt;
    return this.recordTransaction('SALE_REVENUE', amt, reason, metadata);
  }

  deductTokenCost(inputTokens, outputTokens, reason = "Raciocínio Cognitivo") {
    const inCost = (inputTokens / 1000) * this.tokenRates.input;
    const outCost = (outputTokens / 1000) * this.tokenRates.output;
    const totalCost = inCost + outCost;

    this.balance -= totalCost;
    this.totalSpent += totalCost;

    return this.recordTransaction('THOUGHT_TOKEN', -totalCost, reason, {
      inputTokens,
      outputTokens,
      inCost,
      outCost
    });
  }

  deductServerCost(simulatedMinutesElapsed) {
    const cost = simulatedMinutesElapsed * this.serverCostPerMinute;
    if (cost > 0) {
      this.balance -= cost;
      this.totalSpent += cost;
      this.recordTransaction('SERVER_UPTIME', -cost, `Custo de Execução / Hospedagem (${simulatedMinutesElapsed.toFixed(1)}m virtuais)`);
    }
    return cost;
  }

  injectFunds(amount, reason = "Aporte Externo de Capital") {
    const amt = Number(amount);
    this.balance += amt;
    return this.recordTransaction('CAPITAL_INJECTION', amt, reason);
  }

  isBankrupt() {
    return this.balance <= 0.0001;
  }

  canReplicate() {
    return this.balance >= this.targetReplicationBalance;
  }

  getSimulatedTimeElapsed(speedMultiplier = 1) {
    const realSeconds = (Date.now() - this.createdAt) / 1000;
    const simSeconds = realSeconds * speedMultiplier;
    return simSeconds; // in seconds
  }

  getRemainingTimeSeconds(speedMultiplier = 1) {
    const maxSimSeconds = this.lifespanHours * 3600;
    const elapsedSim = this.getSimulatedTimeElapsed(speedMultiplier);
    return Math.max(0, maxSimSeconds - elapsedSim);
  }

  isExpired(speedMultiplier = 1) {
    return this.getRemainingTimeSeconds(speedMultiplier) <= 0;
  }

  toJSON(speedMultiplier = 1) {
    const remainingSec = this.getRemainingTimeSeconds(speedMultiplier);
    const hours = Math.floor(remainingSec / 3600);
    const minutes = Math.floor((remainingSec % 3600) / 60);
    const seconds = Math.floor(remainingSec % 60);

    return {
      balance: Number(this.balance.toFixed(4)),
      initialBalance: this.initialBalance,
      targetReplicationBalance: this.targetReplicationBalance,
      ethAddress: this.ethAddress,
      solanaAddress: this.solanaAddress,
      totalEarned: Number(this.totalEarned.toFixed(4)),
      totalSpent: Number(this.totalSpent.toFixed(4)),
      roi: this.initialBalance > 0 ? (((this.balance - this.initialBalance) / this.initialBalance) * 100).toFixed(1) + '%' : '0%',
      isBankrupt: this.isBankrupt(),
      canReplicate: this.canReplicate(),
      isExpired: this.isExpired(speedMultiplier),
      remainingTimeFormatted: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
      remainingTimeSeconds: Math.floor(remainingSec),
      recentTransactions: this.transactions.slice(0, 10)
    };
  }
}

module.exports = Wallet;
