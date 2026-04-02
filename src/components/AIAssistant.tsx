import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, X, Loader2, Sparkles, ShoppingCart } from 'lucide-react';
import { BENTOS, CATEGORIES, CUSTOMIZATIONS, OrderItem, CustomizationOption } from '../constants';

interface Message {
  role: 'user' | 'model';
  text: string;
  isAction?: boolean;
}

interface AIAssistantProps {
  onClose: () => void;
  onAddToCart: (item: OrderItem) => void;
}

export const AIAssistant: React.FC<AIAssistantProps> = ({ onClose, onAddToCart }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: '您好！我是「阿爸的家園」AI 營養小助手。我可以根據您的健康目標推薦適合的便當，甚至直接幫您加入購物車。請問今天想了解什麼呢？' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const addToCartTool: FunctionDeclaration = {
    name: "addToCart",
    description: "將指定的便當加入購物車。當用戶明確表示想要購買、點餐或加入購物車時調用。",
    parameters: {
      type: Type.OBJECT,
      properties: {
        bentoId: {
          type: Type.STRING,
          description: "便當的 ID (例如: '1', '2', '3'...)",
        },
        quantity: {
          type: Type.NUMBER,
          description: "購買數量，預設為 1",
        },
        riceId: {
          type: Type.STRING,
          description: "主食 ID (例如: 'r1' 為白米, 'r2' 為紫米, 'r3' 為地瓜, 'r4' 為花椰菜米)",
        },
        extraIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "加購項目 ID 列表 (例如: ['e1', 'e2'])",
        }
      },
      required: ["bentoId"],
    },
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const model = "gemini-3-flash-preview";
      
      const systemInstruction = `
        你是一個專業的營養師 AI 助手，服務於「阿爸的家園」健康餐飲中心。
        你的任務是根據用戶的需求推薦最適合的便當，並在用戶要求時協助將商品加入購物車。
        
        以下是菜單資訊：
        ${JSON.stringify(BENTOS, null, 2)}
        
        主食與加購選項：
        ${JSON.stringify(CUSTOMIZATIONS, null, 2)}
        
        請遵循以下原則：
        1. 語氣親切、專業且具鼓勵性。
        2. 推薦時請說明原因。
        3. 如果用戶說「幫我點一份舒肥雞」或「我想買這個」，請調用 addToCart 函數。
        4. 調用函數後，請告知用戶已成功加入購物車，並詢問是否還需要其他服務。
        5. 使用繁體中文回答。
      `;

      const response = await ai.models.generateContent({
        model,
        contents: [
          { role: 'user', parts: [{ text: systemInstruction }] },
          ...messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
          { role: 'user', parts: [{ text: userMessage }] }
        ],
        config: {
          tools: [{ functionDeclarations: [addToCartTool] }]
        }
      });

      const functionCalls = response.functionCalls;
      if (functionCalls) {
        for (const call of functionCalls) {
          if (call.name === 'addToCart') {
            const { bentoId, quantity = 1, riceId = 'r1', extraIds = [] } = call.args as any;
            const bento = BENTOS.find(b => b.id === bentoId);
            if (bento) {
              const rice = CUSTOMIZATIONS.find(c => c.id === riceId) || CUSTOMIZATIONS[0];
              const extras = CUSTOMIZATIONS.filter(c => extraIds.includes(c.id));
              
              onAddToCart({
                bentoId: bento.id,
                name: bento.name,
                price: bento.price,
                quantity,
                customizations: [rice, ...extras]
              });

              setMessages(prev => [...prev, { 
                role: 'model', 
                text: `已為您將「${bento.name}」x${quantity} 加入購物車！主食為${rice.name}${extras.length > 0 ? '，並加購了' + extras.map(e => e.name).join('、') : ''}。`,
                isAction: true
              }]);
            } else {
              setMessages(prev => [...prev, { role: 'model', text: '抱歉，找不到該款便當。' }]);
            }
          }
        }
      } else {
        const aiText = response.text || '抱歉，我現在無法回答，請稍後再試。';
        setMessages(prev => [...prev, { role: 'model', text: aiText }]);
      }
    } catch (error) {
      console.error('AI Error:', error);
      setMessages(prev => [...prev, { role: 'model', text: '抱歉，連線發生一點問題。請確認您的網路狀況或稍後再試。' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20 }}
      className="fixed inset-0 z-[100] bg-white flex flex-col md:inset-auto md:right-4 md:bottom-20 md:w-96 md:h-[600px] md:rounded-3xl md:shadow-2xl md:border md:border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="bg-primary p-4 flex items-center justify-between text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Bot size={24} />
          </div>
          <div>
            <h3 className="font-bold">AI 營養助手</h3>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
              <span className="text-[10px] opacity-80 font-medium">在線為您服務</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
        {messages.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: m.role === 'user' ? 20 : -20 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex gap-2 max-w-[85%] ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                m.role === 'user' ? 'bg-primary text-white' : 'bg-white text-primary shadow-sm border border-slate-100'
              }`}>
                {m.role === 'user' ? <User size={16} /> : <Bot size={16} />}
              </div>
              <div className={`p-3 rounded-2xl text-sm leading-relaxed ${
                m.role === 'user' 
                  ? 'bg-primary text-white rounded-tr-none shadow-md shadow-primary/10' 
                  : 'bg-white text-slate-700 rounded-tl-none shadow-sm border border-slate-100'
              }`}>
                {m.text}
              </div>
            </div>
          </motion.div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex gap-2 items-center bg-white p-3 rounded-2xl rounded-tl-none shadow-sm border border-slate-100">
              <Loader2 size={16} className="animate-spin text-primary" />
              <span className="text-xs text-slate-400 font-medium">助手正在思考中...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-white border-t border-slate-100">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="輸入您的健康目標或問題..."
            className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all text-sm"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className={`absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-xl transition-all ${
              input.trim() && !isLoading ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-300'
            }`}
          >
            <Send size={18} />
          </button>
        </div>
        <p className="text-[10px] text-center text-slate-400 mt-3 flex items-center justify-center gap-1">
          <Sparkles size={10} />
          Powered by Gemini AI
        </p>
      </div>
    </motion.div>
  );
};
