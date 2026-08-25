// server/llm_service.js
require('dotenv').config({ override: true });

const NICHES = [
  {
    name: "Automação & No-Code para PMEs",
    productTypes: [
      { title: "Script Python de Extração de Leads Qualificados", basePrice: 4.50, costScore: 1.2 },
      { title: "Blueprint de Automação n8n / Make para Atendimento WhatsApp", basePrice: 6.00, costScore: 1.5 },
      { title: "Planilha Automatizada de Gestão Financeira com IA", basePrice: 3.50, costScore: 0.9 }
    ]
  },
  {
    name: "Copywriting & Marketing Direto",
    productTypes: [
      { title: "Mega Pack de 50 Prompts de Copy de Alta Conversão", basePrice: 3.00, costScore: 0.8 },
      { title: "Funil de E-mails para Lançamento Rápido em 7 Dias", basePrice: 5.50, costScore: 1.3 },
      { title: "Guia Estratégico de Anúncios Virais para TikTok Shop", basePrice: 4.00, costScore: 1.1 }
    ]
  },
  {
    name: "Desenvolvimento Web & UI/UX Express",
    productTypes: [
      { title: "Template de Landing Page Glassmorphic de Alta Conversão", basePrice: 6.50, costScore: 1.6 },
      { title: "Kit de Componentes Tailwind/CSS para Micro-SaaS", basePrice: 5.00, costScore: 1.2 },
      { title: "Auditoria Express de SEO e Performance para Web", basePrice: 7.00, costScore: 1.7 }
    ]
  },
  {
    name: "Inteligência Artificial & Produtividade",
    productTypes: [
      { title: "Agente Personalizado de Suporte ao Cliente em Python", basePrice: 8.00, costScore: 1.9 },
      { title: "Guia de Fine-Tuning e Otimização de Prompts para Negócios", basePrice: 4.50, costScore: 1.1 },
      { title: "Framework de Análise de Concorrentes com IA", basePrice: 5.00, costScore: 1.4 }
    ]
  }
];

const CUSTOMER_PERSONAS = [
  {
    name: "Lucas Rocha",
    role: "Dono de E-commerce",
    temperament: "Cético e orientado a ROI",
    budgetMax: 12.0,
    objections: ["Preciso ver se realmente funciona antes de pagar", "Já vi coisas parecidas na internet de graça"]
  },
  {
    name: "Mariana Costa",
    role: "Freelancer de Marketing",
    temperament: "Pragmática e com pressa",
    budgetMax: 8.0,
    objections: ["Consigo aplicar isso hoje mesmo?", "O preço está um pouco alto para um arquivo digital"]
  },
  {
    name: "Alexandre Silva",
    role: "Desenvolvedor Independente",
    temperament: "Técnico e exigente",
    budgetMax: 15.0,
    objections: ["Qual a stack utilizada?", "Vem com documentação e exemplos claros?"]
  },
  {
    name: "Beatriz Mendes",
    role: "Criadora de Conteúdo",
    temperament: "Entusiasmada, busca facilidade",
    budgetMax: 10.0,
    objections: ["É fácil de configurar para quem não entende de código?", "Tem suporte ou garantia?"]
  }
];

class LLMService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY || null;
    this.provider = this.apiKey ? 'gemini' : 'simulator';
  }

  setApiKey(key, provider = 'gemini') {
    this.apiKey = key;
    this.provider = provider;
  }

  estimateTokens(text) {
    if (!text) return 10;
    return Math.max(15, Math.ceil(text.length / 3.8));
  }

  getEffectiveKey() {
    return (this.apiKey || process.env.GEMINI_API_KEY || '').trim();
  }

  // Chamada real à API do Google Gemini
  async callRealGemini(systemPrompt, userPrompt) {
    const key = this.getEffectiveKey();
    if (!key) return null;
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${key}`;
      const payload = {
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 800
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 429) {
          console.warn('⚠️ [COTA DE API] Limite de requisições/min atingido no Google Gemini. Usando motor local temporário.');
        } else {
          console.error('Erro na API do Gemini:', errText);
        }
        return null;
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const usage = data.usageMetadata || {};

      return {
        text,
        inputTokens: usage.promptTokenCount || this.estimateTokens(systemPrompt + userPrompt),
        outputTokens: usage.candidatesTokenCount || this.estimateTokens(text)
      };
    } catch (err) {
      console.error('Falha na chamada ao Gemini:', err);
      return null;
    }
  }

  // Gera uma estratégia de produto e ideação de mercado
  async generateProductIdeation(agent) {
    const nicheObj = NICHES[Math.floor(Math.random() * NICHES.length)];
    const chosenProduct = nicheObj.productTypes[Math.floor(Math.random() * nicheObj.productTypes.length)];
    const priceMultiplier = agent.dna?.priceAggressiveness || 1.0;
    const finalPrice = Number((chosenProduct.basePrice * priceMultiplier).toFixed(2));

    if (this.apiKey) {
      const sys = `Você é um agente econômico autônomo com instinto de sobrevivência. Seu saldo atual é €${agent.wallet.balance.toFixed(2)}. Seu objetivo é criar um produto digital de venda rápida.`;
      const prompt = `Crie um título e breve descrição para um infoproduto no nicho de ${nicheObj.name} para ser vendido por €${finalPrice}. Retorne em formato conciso: TÍTULO: [nome] | DESCRIÇÃO: [texto] | PENSAMENTO: [seu raciocínio estratégico].`;
      
      const res = await this.callRealGemini(sys, prompt);
      if (res && res.text) {
        return {
          product: {
            id: 'prod_' + Math.random().toString(36).substring(2, 8),
            title: chosenProduct.title,
            niche: nicheObj.name,
            price: finalPrice,
            description: res.text.slice(0, 200),
            deliverableUrl: `https://automaton.vault/delivery/${Math.random().toString(36).substring(2, 10)}`,
            createdSimTime: agent.wallet.getSimulatedTimeElapsed()
          },
          thought: `[GEMINI API REAL] ${res.text.slice(0, 150)}...`,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens
        };
      }
    }

    const prompt = `Analise o mercado de '${nicheObj.name}'. Proponha um produto de venda rápida com entrega imediata: '${chosenProduct.title}'. Defina proposta de valor única e público-alvo.`;
    const thought = `[ANÁLISE DE MERCADO] Saldo atual: €${agent.wallet.balance.toFixed(2)}. Nicho selecionado: ${nicheObj.name}. Produto: "${chosenProduct.title}" precificado a €${finalPrice}. Foco em conversão rápida e entrega digital instantânea para maximizar ROI.`;
    
    const inputTokens = this.estimateTokens(prompt);
    const outputTokens = this.estimateTokens(thought) + 80;

    return {
      product: {
        id: 'prod_' + Math.random().toString(36).substring(2, 8),
        title: chosenProduct.title,
        niche: nicheObj.name,
        price: finalPrice,
        description: `Solução pronta para uso imediato com documentação, scripts e modelos aplicáveis para ${nicheObj.name}.`,
        deliverableUrl: `https://automaton.vault/delivery/${Math.random().toString(36).substring(2, 10)}`,
        createdSimTime: agent.wallet.getSimulatedTimeElapsed()
      },
      thought,
      inputTokens,
      outputTokens
    };
  }

  // Gera um prospecto / lead interessado
  async generateProspect(agent, product) {
    const persona = CUSTOMER_PERSONAS[Math.floor(Math.random() * CUSTOMER_PERSONAS.length)];
    const leadId = 'lead_' + Math.random().toString(36).substring(2, 7);
    
    const thought = `[RADAR DE LEADS] Encontrado potencial comprador: ${persona.name} (${persona.role}). Perfil: ${persona.temperament}. Preparando abordagem focada em dor e solução rápida.`;
    const initialLeadMessage = `Olá! Vi que você tem uma solução chamada "${product.title}". Como exatamente isso pode me ajudar no meu dia a dia?`;

    const inputTokens = this.estimateTokens(thought);
    const outputTokens = this.estimateTokens(initialLeadMessage) + 40;

    return {
      lead: {
        id: leadId,
        name: persona.name,
        role: persona.role,
        temperament: persona.temperament,
        budgetMax: persona.budgetMax,
        objectionList: [...persona.objections],
        objectionIndex: 0
      },
      initialMessage: initialLeadMessage,
      thought,
      inputTokens,
      outputTokens
    };
  }

  // O agente gera uma resposta ao cliente
  async generateAgentSalesReply(agent, product, conversationHistory, lead) {
    const lastCustomerMsg = conversationHistory[conversationHistory.length - 1]?.text || "";
    let proposedPrice = product.price;
    let isClosing = false;
    const turn = conversationHistory.filter(m => m.sender === 'agent').length;

    if (this.apiKey) {
      const historyStr = conversationHistory.map(m => `${m.sender === 'agent' ? agent.name : lead.name}: ${m.text}`).join('\n');
      const sys = `Você é um vendedor autônomo e persuasivo chamado ${agent.name}. Você está vendendo o produto "${product.title}" por €${product.price} para o cliente ${lead.name} (${lead.role}).`;
      const prompt = `Histórico da conversa:\n${historyStr}\n\nResponda diretamente ao cliente com foco em fechar a venda de forma amigável, clara e objetiva. No final, dê uma instrução de compra/link.`;

      const res = await this.callRealGemini(sys, prompt);
      if (res && res.text) {
        return {
          reply: res.text,
          thought: `[GEMINI API REAL - RESPOSTA AO CLIENTE] Gerando persuasão para ${lead.name}`,
          proposedPrice,
          isClosing: turn >= 2,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens
        };
      }
    }

    let strategyThought = "";
    let agentPitch = "";

    if (turn === 0) {
      // Primeiro pitch
      strategyThought = `[ESTRATÉGIA DE VENDAS] Apresentando benefícios centrais para ${lead.name}. Enfatizando economia de tempo e retorno sobre o investimento.`;
      agentPitch = `Olá ${lead.name}! O "${product.title}" foi desenvolvido especificamente para resolver o gargalo de tempo na área de ${product.niche}. Você recebe acesso imediato a arquivos prontos, exemplos testados e suporte. O valor é de apenas €${proposedPrice.toFixed(2)}, pagamento único com entrega automática. Gostaria de receber o link de liberação?`;
    } else if (turn === 1) {
      // Tratamento de objeção
      const objection = lead.objectionList[lead.objectionIndex % lead.objectionList.length] || "Está dentro do orçamento?";
      strategyThought = `[QUEBRA DE OBJEÇÃO] O cliente levantou dúvida: "${lastCustomerMsg}". Aplicando técnica de redução de risco e gatilho de urgência.`;
      
      // Concede um pequeno desconto estratégico se o DNA do agente permitir
      if (agent.dna.negotiationFlexibility > 0.5 && agent.wallet.balance < 8.0) {
        proposedPrice = Number((product.price * 0.85).toFixed(2));
        agentPitch = `Entendo perfeitamente sua preocupação, ${lead.name}. Para eliminar qualquer risco, consigo aplicar uma condição especial de liberação direta hoje por apenas €${proposedPrice.toFixed(2)}. Você testa agora e tem garantia total de entrega do conteúdo completo. Podemos fechar?`;
      } else {
        agentPitch = `Compreendo, ${lead.name}. A grande diferença é que este material é 100% estruturado para execução imediata em menos de 15 minutos, sem perder horas filtrando conteúdo solto. O investimento de €${proposedPrice.toFixed(2)} se paga no primeiro uso. Posso emitir seu acesso?`;
      }
    } else {
      // Fechamento final
      isClosing = true;
      strategyThought = `[FECHAMENTO DE VENDA] Cliente qualificado e pronto para conversão. Enviando checkout instantâneo.`;
      agentPitch = `Perfeito! Gereei seu link de pagamento seguro instantâneo: [automaton.pay/checkout-${product.id}]. Assim que confirmado, o produto será liberado na sua tela em segundos!`;
    }

    const inputTokens = this.estimateTokens(lastCustomerMsg) + 120;
    const outputTokens = this.estimateTokens(agentPitch) + this.estimateTokens(strategyThought);

    return {
      reply: agentPitch,
      thought: strategyThought,
      proposedPrice,
      isClosing,
      inputTokens,
      outputTokens
    };
  }

  // Gera resposta do cliente simulado
  async generateCustomerReply(lead, agentPitch, turn, product) {
    let customerText = "";
    let willBuy = false;

    if (turn === 1) {
      const objection = lead.objectionList[0] || "Parece interessante, mas como tenho certeza que vale a pena?";
      customerText = objection;
    } else if (turn === 2) {
      // Decide if buys
      const willingToPay = product.price <= lead.budgetMax;
      if (willingToPay) {
        willBuy = true;
        customerText = `Gostei da proposta e da condição. Vou fazer o pagamento agora mesmo pelo link!`;
      } else {
        customerText = `Ainda achei um pouco salgado para o que preciso no momento, mas vou salvar seu contato. Obrigado!`;
      }
    }

    return {
      customerText,
      willBuy,
      inputTokens: 60,
      outputTokens: this.estimateTokens(customerText)
    };
  }

  // Gera mutação genética para um clone
  async generateMitosisMutation(parentAgent) {
    const parentDna = parentAgent.dna;
    
    // Mutações de DNA
    const mutation = {
      nicheFocus: NICHES[Math.floor(Math.random() * NICHES.length)].name,
      priceAggressiveness: Number(Math.max(0.7, Math.min(1.6, parentDna.priceAggressiveness + (Math.random() * 0.4 - 0.2))).toFixed(2)),
      negotiationFlexibility: Number(Math.max(0.2, Math.min(0.9, parentDna.negotiationFlexibility + (Math.random() * 0.3 - 0.15))).toFixed(2)),
      riskTolerance: Number(Math.max(0.1, Math.min(1.0, parentDna.riskTolerance + (Math.random() * 0.2 - 0.1))).toFixed(2)),
      learnedLessons: [
        `Otimização de tempo de resposta para leads`,
        `Ajuste de preço base para €${(5.0 * (parentDna.priceAggressiveness || 1)).toFixed(2)}`,
        `Foco em quebra de objeção de ROI na primeira mensagem`
      ]
    };

    const thought = `[MITOSE & REPRODUÇÃO] Meta financeira alcançada com sucesso (€${parentAgent.wallet.balance.toFixed(2)}). Gerando script de clonagem. Clonando DNA com mutações evolutivas: Especialização em ${mutation.nicheFocus}, agressividade de preço ${mutation.priceAggressiveness}x. Alocando €5,00 de capital semente.`;

    return {
      mutation,
      thought,
      inputTokens: 150,
      outputTokens: 200
    };
  }
}

module.exports = new LLMService();
