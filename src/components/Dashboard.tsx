import { useState, useEffect, useRef } from 'react';
import { LogOut, Loader2, Send, Mic, MicOff, CheckCircle2, X, Shield, Volume2, Phone } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import AppLogo from './AppLogo';

interface DashboardProps {
  nombre: string;
  onLogout: () => void;
}

interface Message {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: Date;
  showPayButton?: boolean;
}

export default function Dashboard({ nombre, onLogout }: DashboardProps) {
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentDateString] = useState(() => new Date().toLocaleDateString('es-PE'));

  // Modals / UI state
  const [notification, setNotification] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showPaymentOptionsModal, setShowPaymentOptionsModal] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [showDoubtsModal, setShowDoubtsModal] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [isAcompanando, setIsAcompanando] = useState(false);
  const [showAcompanameModal, setShowAcompanameModal] = useState(false);

  // Push-to-talk mic state (PASO 2 fix)
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  // Acompañame modal voice state
  const [voiceMessages, setVoiceMessages] = useState<Message[]>([]);
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'listening' | 'speaking' | 'processing'>('idle');
  const [canProceedToPayment, setCanProceedToPayment] = useState(false);
  const voiceEndRef = useRef<HTMLDivElement>(null);

  // Avatar video ref (PASO 3)
  const avatarVideoRef = useRef<HTMLVideoElement>(null);

  // Chat
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const firstName = nombre ? nombre.split(' ')[0] : 'ciudadano';

  // Init greeting
  useEffect(() => {
    const hours = new Date().getHours();
    const salutation = hours < 12 ? '¡Buenos días!' : hours < 18 ? '¡Buenas tardes!' : '¡Buenas noches!';
    setMessages([{
      id: 'init-msg',
      sender: 'assistant',
      text: `${salutation} ${firstName}, soy Ana, tu asistente del SAT. Estoy aquí para ayudarte con tu multa, fraccionar tu pago o resolver cualquier duda. ¿En qué te puedo ayudar hoy?`,
      timestamp: new Date()
    }]);
  }, [nombre]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { voiceEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [voiceMessages]);

  // QR render
  useEffect(() => {
    if (showPaymentModal) {
      const timer = setTimeout(() => {
        const qrDiv = document.getElementById('qrcode');
        if (qrDiv) {
          qrDiv.innerHTML = '';
          const qrText = 'https://sat.gob.pe/validar?operacion=SAT-2026-051234&monto=41.20';
          try {
            // @ts-ignore
            if (typeof window !== 'undefined' && window.QRCode) {
              // @ts-ignore
              new window.QRCode(qrDiv, { text: qrText, width: 100, height: 100, colorDark: '#003C71', colorLight: '#ffffff', correctLevel: 1 });
            } else {
              const img = document.createElement('img');
              img.src = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(qrText)}`;
              img.style.cssText = 'width:100px;height:100px';
              qrDiv.appendChild(img);
            }
          } catch {
            const img = document.createElement('img');
            img.src = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(qrText)}`;
            img.style.cssText = 'width:100px;height:100px';
            qrDiv.appendChild(img);
          }
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [showPaymentModal]);

  const showAlert = (msg: string) => setNotification(msg);

  // ─── TTS ────────────────────────────────────────────────────────────────────
  const speakText = (text: string, onEnd?: () => void) => {
    if (audioRef.current) { try { audioRef.current.pause(); } catch {} }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-PE';
      utter.rate = 0.95;
      if (onEnd) utter.onend = onEnd;
      window.speechSynthesis.speak(utter);
    } else {
      onEnd?.();
    }
  };

  const tryElevenLabs = async (text: string, onEnd?: () => void) => {
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (!response.ok) throw new Error('TTS failed');
      const data = await response.json();
      if (data.audio) {
        const bytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => onEnd?.();
        audio.onerror = () => speakText(text, onEnd);
        audio.play();
        return;
      }
    } catch {}
    speakText(text, onEnd);
  };

  // ─── PUSH-TO-TALK (PASO 2) ───────────────────────────────────────────────────
  const startPushToTalk = () => {
    setMicError(null);
    // @ts-ignore
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setMicError('Tu navegador no soporta reconocimiento de voz. Usa el teclado.'); return; }

    if (audioRef.current) { try { audioRef.current.pause(); } catch {} }
    if (window.speechSynthesis) window.speechSynthesis.cancel();

    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = 'es-PE';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onstart = () => setIsRecording(true);
    rec.onend = () => setIsRecording(false);
    rec.onerror = (e: any) => {
      setIsRecording(false);
      if (e.error === 'not-allowed') setMicError('Permiso de micrófono denegado. Habilítalo en tu navegador.');
      else if (e.error !== 'no-speech') setMicError(`Error de micrófono: ${e.error}`);
    };
    rec.onresult = (e: any) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setInputText(transcript);
        handleSendMessage(transcript);
      }
    };
    try { rec.start(); } catch { setIsRecording(false); }
  };

  const stopPushToTalk = () => {
    try { recognitionRef.current?.stop(); } catch {}
    setIsRecording(false);
  };

  // ─── CHAT API ────────────────────────────────────────────────────────────────
  const simulateFallback = (userMsg: string) => {
    const t = userMsg.toLowerCase();
    if (t.includes('pagar') || t.includes('multa')) return { reply: 'Tu multa L08 con descuento es S/41.20. ¿Procedemos con el pago?', pay: true };
    if (t.includes('descuento') || t.includes('pronto pago')) return { reply: 'El descuento por pronto pago es del 83% si pagas dentro de 5 días hábiles.', pay: false };
    if (t.includes('fraccionamiento') || t.includes('cuotas')) return { reply: 'Puedes fraccionar tu deuda en 2 a 12 cuotas. La primera cuota se paga al solicitar.', pay: false };
    if (t.includes('validez') || t.includes('comprobante')) return { reply: 'El comprobante digital tiene validez legal según Ley N° 31170.', pay: false };
    return { reply: "Lo siento, no tengo información sobre eso. ¿Quieres que te ayude con el pago de tu multa o el fraccionamiento?", pay: false };
  };

  const processResponse = async (userMsg: string) => {
    setIsChatLoading(true);
    try {
      const historyContext = messages.map(m => ({ sender: m.sender, text: m.text }));
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: historyContext })
      });
      if (!response.ok) throw new Error('API error');
      const data = await response.json();
      const reply = data.text;
      const showPay = data.shouldTriggerPayment || userMsg.toLowerCase().includes('pagar');
      setMessages(prev => [...prev, { id: `a-${Date.now()}`, sender: 'assistant', text: reply, timestamp: new Date(), showPayButton: showPay }]);
    } catch {
      const { reply, pay } = simulateFallback(userMsg);
      setMessages(prev => [...prev, { id: `a-fb-${Date.now()}`, sender: 'assistant', text: reply, timestamp: new Date(), showPayButton: pay }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleSendMessage = (text = inputText) => {
    if (!text.trim()) return;
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, sender: 'user', text, timestamp: new Date() }]);
    setInputText('');
    processResponse(text);
  };

  // ─── ACOMPÁÑAME MODAL (PASO 3) ───────────────────────────────────────────────
  const handleAcompanameClick = () => {
    setIsAcompanando(true);
    setShowAcompanameModal(true);
    setCanProceedToPayment(false);
    setVoiceMessages([]);
    setVoiceStatus('idle');

    const hours = new Date().getHours();
    const salutation = hours < 12 ? '¡Buenos días!' : hours < 18 ? '¡Buenas tardes!' : '¡Buenas noches!';
    const greeting = `${salutation} ${firstName}, soy Ana. Voy a acompañarte paso a paso para pagar tu multa L08 con descuento del 83%. Dime, ¿tienes alguna duda sobre el monto o los pasos a seguir?`;

    setVoiceMessages([{ id: `vi-${Date.now()}`, sender: 'assistant', text: greeting, timestamp: new Date() }]);

    setVoiceStatus('speaking');
    tryElevenLabs(greeting, () => {
      setVoiceStatus('idle');
      setCanProceedToPayment(true);
    });
  };

  const handleVoicePushToTalk = () => {
    if (voiceStatus === 'speaking' || voiceStatus === 'processing') return;
    setMicError(null);
    // @ts-ignore
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setMicError('Tu navegador no soporta voz. Escribe tu consulta.'); return; }

    if (audioRef.current) { try { audioRef.current.pause(); } catch {} }
    if (window.speechSynthesis) window.speechSynthesis.cancel();

    const rec = new SR();
    rec.lang = 'es-PE';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onstart = () => setVoiceStatus('listening');
    rec.onend = () => { if (voiceStatus === 'listening') setVoiceStatus('idle'); };
    rec.onerror = (e: any) => {
      setVoiceStatus('idle');
      if (e.error === 'not-allowed') setMicError('Permiso de micrófono denegado.');
    };
    rec.onresult = async (e: any) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (!transcript.trim()) { setVoiceStatus('idle'); return; }

      setVoiceMessages(prev => [...prev, { id: `vu-${Date.now()}`, sender: 'user', text: transcript, timestamp: new Date() }]);
      setVoiceStatus('processing');

      // Check payment intent
      const t = transcript.toLowerCase();
      const wantsPay = ['pagar', 'proceder', 'no tengo dudas', 'listo', 'quiero pagar', 'procedamos'].some(w => t.includes(w));

      if (wantsPay) {
        const reply = 'Perfecto. Haz clic en "Proceder al pago" para continuar con el pago seguro.';
        setVoiceMessages(prev => [...prev, { id: `va-${Date.now()}`, sender: 'assistant', text: reply, timestamp: new Date() }]);
        setCanProceedToPayment(true);
        setVoiceStatus('speaking');
        tryElevenLabs(reply, () => setVoiceStatus('idle'));
        return;
      }

      try {
        const historyCtx = voiceMessages.map(m => ({ sender: m.sender, text: m.text }));
        const res = await fetch('/api/voice-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: transcript, history: historyCtx })
        });
        const data = await res.json();
        const reply = data.text;
        setVoiceMessages(prev => [...prev, { id: `va-${Date.now()}`, sender: 'assistant', text: reply, timestamp: new Date() }]);
        if (data.shouldTriggerPayment) setCanProceedToPayment(true);
        setVoiceStatus('speaking');
        tryElevenLabs(reply, () => setVoiceStatus('idle'));
      } catch {
        const { reply } = simulateFallback(transcript);
        setVoiceMessages(prev => [...prev, { id: `va-err-${Date.now()}`, sender: 'assistant', text: reply, timestamp: new Date() }]);
        setVoiceStatus('speaking');
        tryElevenLabs(reply, () => setVoiceStatus('idle'));
      }
    };
    try { rec.start(); } catch { setVoiceStatus('idle'); }
  };

  const handleCloseVoiceModal = () => {
    if (audioRef.current) { try { audioRef.current.pause(); } catch {} }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setVoiceStatus('idle');
    setShowAcompanameModal(false);
    setIsAcompanando(false);
  };

  // ─── PAYMENTS ────────────────────────────────────────────────────────────────
  const handleSelectPaymentMethod = (method: string) => {
    setSelectedMethod(method);
    setIsProcessingPayment(true);
    setTimeout(() => {
      setIsProcessingPayment(false);
      setShowPaymentOptionsModal(false);
      setShowPaymentModal(true);
      setIsAcompanando(false);
    }, 1000);
  };

  const handleSignOut = async () => {
    setLoading(true);
    try { await signOut(auth); sessionStorage.removeItem('sat_contigo_mock_user'); onLogout(); }
    catch { } finally { setLoading(false); }
  };

  const getWhatsAppUrl = () => {
    const msg = `✅ Comprobante de No Adeudo - Multa L08\n\n• Operación: SAT-2026-051234\n• Monto: S/ 41.20\n• QR verificado\n\nVálido según Ley N° 31170.`;
    return `https://wa.me/51999888777?text=${encodeURIComponent(msg)}`;
  };

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in text-[#1E1E1E]">

      {/* Header */}
      <div className="bg-white/90 border border-gray-100 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5 text-left">
            <span className="text-[11px] font-bold text-sat-blue tracking-wide uppercase">Bienvenido(a) a tu Portal</span>
            <h2 className="text-lg font-bold text-sat-blue">Hola, <span className="text-sat-mint font-extrabold">{firstName}</span></h2>
          </div>
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl">
            <span className="text-[10px] font-extrabold text-gray-500 uppercase tracking-wider">SAT 2026</span>
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-100/60 font-medium">
          <div className="flex items-center gap-1"><Shield className="h-3 w-3 text-sat-blue" /><span>Sesión autenticada</span></div>
          <span className="font-semibold text-sat-mint">{currentDateString}</span>
        </div>
      </div>

      {/* Tarjeta de multa */}
      <div className="bg-white border-l-4 border-[#00B5A3] rounded-xl shadow-md p-4 text-left border border-gray-100/80">
        <div className="flex justify-between items-start mb-2">
          <span className="px-2.5 py-1 bg-amber-50 text-amber-800 text-[10px] font-bold tracking-wider rounded-full uppercase border border-amber-100/50">Infracción detectada</span>
          <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-100/50 px-2 py-1 rounded">Vence en 3 días hábiles</span>
        </div>
        <h3 className="font-bold text-sat-blue text-sm leading-tight">Multa L08 - Estacionar en lugar prohibido</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Infracción vehicular capturada digitalmente en zona restringida.</p>
        <div className="mt-3 flex items-baseline gap-2.5 bg-gray-50/60 p-2 rounded-lg border border-gray-100">
          <span className="text-xs text-gray-400 font-bold line-through">S/ 245.00</span>
          <span className="text-xl font-extrabold text-sat-blue">S/ 41.20</span>
          <span className="text-[9px] font-black text-white bg-[#00B5A3] px-2 py-0.5 rounded tracking-wide uppercase">83% pronto pago</span>
        </div>
      </div>

      {/* Botones principales */}
      <div className="grid grid-cols-2 gap-3.5">
        <button onClick={handleAcompanameClick}
          className="bg-[#00B5A3] hover:bg-[#009e8f] active:scale-[0.98] text-white font-bold text-xs py-3 px-3 rounded-xl shadow-sm transition duration-200 flex items-center justify-center gap-1.5">
          <span className="text-sm">🤝</span><span>Acompáñame</span>
        </button>
        <button
          onMouseDown={startPushToTalk} onMouseUp={stopPushToTalk}
          onTouchStart={startPushToTalk} onTouchEnd={stopPushToTalk}
          className={`${isRecording ? 'bg-red-500 scale-[0.97]' : 'bg-[#003C71] hover:bg-[#002d54]'} active:scale-[0.98] text-white font-bold text-xs py-3 px-3 rounded-xl shadow-sm transition duration-200 flex items-center justify-center gap-1.5`}>
          {isRecording ? <MicOff className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
          <span>{isRecording ? 'Suelta para enviar' : 'Mantén y habla'}</span>
        </button>
      </div>

      {micError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 font-medium flex items-center gap-2">
          <span>⚠️</span><span>{micError}</span>
        </div>
      )}

      {/* Chat */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[320px]">
        <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sat-mint opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-sat-mint"></span>
            </span>
            <span className="text-[11px] font-bold text-sat-blue uppercase tracking-wide">Asistente Ana — SAT</span>
          </div>
          <span className="text-[9px] text-gray-400 font-bold">24/7</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className={`flex flex-col max-w-[85%] ${msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'}`}>
                <div className={`px-3.5 py-2.5 rounded-2xl text-xs font-medium leading-relaxed shadow-sm ${msg.sender === 'user' ? 'bg-sat-blue text-white rounded-tr-none' : 'bg-white text-[#1E1E1E] border border-gray-100 rounded-tl-none'}`}>
                  <div className="flex justify-between items-start gap-2">
                    <span>{msg.text}</span>
                    {msg.sender === 'assistant' && (
                      <button onClick={() => speakText(msg.text)} className="text-gray-400 hover:text-sat-blue transition p-0.5 rounded shrink-0" title="Escuchar">
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {msg.showPayButton && (
                    <div className="mt-2.5 pt-2 border-t border-gray-100 flex flex-col gap-2">
                      <button onClick={() => { setSelectedMethod(null); setIsProcessingPayment(false); setShowPaymentOptionsModal(true); }}
                        className="bg-[#00B5A3] hover:bg-[#009e8f] text-white font-black py-2.5 px-3.5 rounded-xl text-[11px] w-full flex items-center justify-center gap-1">
                        ✅ Sí, pagar ahora
                      </button>
                      <button onClick={() => { setShowDoubtsModal(true); setScheduleDate(''); }}
                        className="bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 font-bold py-2 px-3.5 rounded-xl text-[11px] w-full flex items-center justify-center gap-1">
                        🤷 Tengo dudas
                      </button>
                    </div>
                  )}
                </div>
                <span className="text-[8px] font-bold text-gray-400 mt-1 px-1">
                  {msg.timestamp instanceof Date ? msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
          {isChatLoading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex items-center gap-1.5 text-xs text-gray-400 font-bold bg-white border border-gray-100 px-3.5 py-2.5 rounded-2xl rounded-tl-none mr-auto w-fit">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00B5A3]" /><span>Ana está procesando...</span>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
          className="p-2 bg-white border-t border-gray-100 flex items-center gap-2">
          <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)}
            placeholder="Escribe tu consulta aquí..."
            className="flex-1 text-xs px-3.5 py-2.5 rounded-xl outline-none border bg-gray-50 border-gray-200 focus:border-[#00B5A3] focus:bg-white text-gray-900 transition" />
          <button type="submit" className="bg-sat-blue hover:bg-sat-blue-dark text-white w-9 h-9 rounded-xl transition flex items-center justify-center shrink-0">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Cerrar sesión */}
      <div className="pt-4 border-t border-gray-100/85">
        <button onClick={handleSignOut} disabled={loading}
          className="w-full py-3 px-4 bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-red-700 font-bold rounded-xl transition text-xs flex items-center justify-center gap-2 border border-gray-100">
          {loading ? <Loader2 className="animate-spin h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
          <span>Cerrar sesión segura</span>
        </button>
      </div>

      {/* ─── MODALES ─────────────────────────────────────────────────────────── */}

      {/* Notificación */}
      <AnimatePresence>
        {notification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl border border-gray-150 p-6 max-w-sm w-full text-center space-y-4">
              <div className="p-3 bg-sat-blue/5 text-sat-blue rounded-full w-fit mx-auto"><Volume2 className="h-6 w-6" /></div>
              <div><h4 className="font-extrabold text-sat-blue text-sm uppercase tracking-wide">Notificación SAT</h4>
                <p className="text-xs text-gray-600 leading-relaxed mt-1">{notification}</p></div>
              <button onClick={() => setNotification(null)} className="w-full py-2.5 bg-sat-blue hover:bg-sat-blue-dark text-white text-xs font-bold rounded-xl transition">Entendido</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Acompáñame — PASO 3 con avatar */}
      <AnimatePresence>
        {showAcompanameModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-gray-150 p-5 max-w-[420px] w-full flex flex-col space-y-4 text-left relative overflow-hidden">

              {/* Header con avatar animado */}
              <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
                <div className="relative shrink-0">
                  {/* Avatar: imagen de perfil que pulsa cuando habla */}
                  <div className={`w-14 h-14 rounded-full overflow-hidden border-2 ${voiceStatus === 'speaking' ? 'border-[#00B5A3] shadow-lg shadow-[#00B5A3]/30' : 'border-gray-200'} transition-all duration-300`}>
                    <img
                      src="https://api.dicebear.com/9.x/avataaars/svg?seed=Ana&backgroundColor=b6e3f4&clothingColor=003C71&mouth=smile&eyes=happy"
                      alt="Ana - Asistente SAT"
                      className="w-full h-full object-cover bg-blue-50"
                    />
                  </div>
                  {/* Indicador de estado */}
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center">
                    {voiceStatus === 'listening' ? (
                      <><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 border-2 border-white"></span></>
                    ) : voiceStatus === 'speaking' ? (
                      <><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00B5A3] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-[#00B5A3] border-2 border-white"></span></>
                    ) : voiceStatus === 'processing' ? (
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-400 border-2 border-white"></span>
                    ) : (
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-gray-300 border-2 border-white"></span>
                    )}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-black text-sat-blue leading-tight">Ana — Asistente SAT</h3>
                  <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                    {voiceStatus === 'speaking' ? '🔊 Hablando...' :
                      voiceStatus === 'listening' ? '🎤 Escuchando tu voz...' :
                      voiceStatus === 'processing' ? '⚙️ Procesando respuesta...' :
                      '💬 Toca el micrófono para hablar'}
                  </p>
                </div>
                <button onClick={handleCloseVoiceModal} className="p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 transition">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Ondas de voz animadas cuando habla Ana */}
              {voiceStatus === 'speaking' && (
                <div className="flex items-center justify-center gap-1 py-1">
                  {[...Array(7)].map((_, i) => (
                    <div key={i} className="w-1 bg-[#00B5A3] rounded-full animate-bounce"
                      style={{ height: `${12 + Math.random() * 20}px`, animationDelay: `${i * 0.1}s`, animationDuration: '0.6s' }} />
                  ))}
                </div>
              )}

              {/* Error de micrófono */}
              {micError && (
                <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-3 text-xs font-medium">
                  ⚠️ {micError}
                </div>
              )}

              {/* Co-navegación simulada */}
              <div className="bg-[#f0fdf9] border border-[#00B5A3]/30 rounded-xl p-3">
                <p className="text-[11.5px] font-bold text-sat-blue leading-relaxed">
                  🔍 Pantalla compartida activa — Ana está viendo tu trámite en tiempo real.
                </p>
                <div className="mt-2 bg-zinc-900 rounded-lg p-2 text-center">
                  <span className="text-[8px] font-mono text-[#00B5A3] animate-pulse tracking-widest uppercase">🖥️ CO-NAVEGACIÓN ACTIVA</span>
                  <p className="text-[9px] text-gray-400 mt-0.5">Multa L08: S/ 41.20 — Descuento 83%</p>
                </div>
              </div>

              {/* Historial de conversación de voz */}
              <div className="min-h-[140px] max-h-[180px] overflow-y-auto bg-slate-50 rounded-xl p-3 space-y-3">
                {voiceMessages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[9px] font-extrabold text-gray-400 mb-0.5 capitalize px-1">
                      {msg.sender === 'user' ? '🎤 Tú' : '🤖 Ana'}
                    </span>
                    <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs font-medium leading-relaxed ${msg.sender === 'user' ? 'bg-sat-blue text-white rounded-tr-none' : 'bg-white text-gray-800 border border-gray-150 rounded-tl-none'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                <div ref={voiceEndRef} />
              </div>

              {/* Botón push-to-talk en modal */}
              <button
                onMouseDown={handleVoicePushToTalk}
                onTouchStart={handleVoicePushToTalk}
                disabled={voiceStatus === 'speaking' || voiceStatus === 'processing'}
                className={`w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition duration-200 border
                  ${voiceStatus === 'speaking' || voiceStatus === 'processing'
                    ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                    : voiceStatus === 'listening'
                    ? 'bg-red-500 text-white border-transparent animate-pulse'
                    : 'bg-[#003C71] hover:bg-[#002d54] text-white border-transparent'}`}>
                {voiceStatus === 'listening' ? <><MicOff className="h-4 w-4" /> Suelta para enviar</> :
                  voiceStatus === 'speaking' ? <><Volume2 className="h-4 w-4" /> Ana está hablando...</> :
                  voiceStatus === 'processing' ? <><Loader2 className="h-4 w-4 animate-spin" /> Procesando...</> :
                  <><Mic className="h-4 w-4" /> Toca y habla con Ana</>}
              </button>

              {/* Acciones */}
              <div className="flex gap-2 pt-1 border-t border-gray-100">
                <button
                  onClick={() => { handleCloseVoiceModal(); setSelectedMethod(null); setIsProcessingPayment(false); setShowPaymentOptionsModal(true); }}
                  disabled={!canProceedToPayment}
                  className={`flex-1 font-extrabold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition border
                    ${canProceedToPayment ? 'bg-[#00B5A3] hover:bg-[#009e8f] text-white border-transparent cursor-pointer' : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'}`}>
                  {canProceedToPayment ? '💳 Proceder al pago' : '🔒 Proceder al pago'}
                </button>
                <button onClick={handleCloseVoiceModal}
                  className="px-4 py-3 bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold text-xs rounded-xl transition">
                  Salir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Opciones de pago */}
      <AnimatePresence>
        {showPaymentOptionsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-gray-150 p-6 max-w-sm w-full space-y-4 text-left relative">
              <button onClick={() => setShowPaymentOptionsModal(false)} disabled={isProcessingPayment}
                className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 transition">
                <X className="h-4 w-4" />
              </button>
              {isProcessingPayment ? (
                <div className="text-center py-12 space-y-5">
                  <Loader2 className="h-12 w-12 text-[#00B5A3] animate-spin mx-auto" />
                  <div>
                    <h3 className="text-sm font-extrabold text-sat-blue">Procesando pago seguro...</h3>
                    <p className="text-[11px] text-gray-400 mt-1">Conectando con {selectedMethod}...</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-center pb-2 border-b border-gray-100">
                    <div className="inline-flex p-2.5 bg-sat-blue/5 text-sat-blue rounded-full mb-1"><Shield className="h-5 w-5" /></div>
                    <h3 className="text-base font-black text-sat-blue">🔒 Portal de Pago Seguro</h3>
                    <p className="text-[11px] text-gray-500 font-medium mt-1">Multa <strong>L08</strong> — Monto: <strong className="text-sat-mint">S/ 41.20</strong></p>
                  </div>
                  <div className="space-y-2.5">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Selecciona tu medio de pago</span>
                    {[
                      { id: '📱 Yape', icon: '📱', name: 'Yape', desc: 'Billetera digital instantánea', badge: 'Gratis', color: 'purple' },
                      { id: '⚡ Plin', icon: '⚡', name: 'Plin', desc: 'Transferencia sin comisiones', badge: 'Seguro', color: 'teal' },
                      { id: '💳 Tarjeta', icon: '💳', name: 'Tarjeta Crédito/Débito', desc: 'Visa, Mastercard, AMEX', badge: 'E-commerce', color: 'blue' },
                      { id: '💵 Efectivo', icon: '💵', name: 'Pago en Efectivo', desc: 'Agentes, bancos autorizados', badge: 'Código CIP', color: 'amber' },
                    ].map(opt => (
                      <button key={opt.id} onClick={() => handleSelectPaymentMethod(opt.id)}
                        className={`w-full flex items-center justify-between p-3 bg-${opt.color}-50/50 hover:bg-${opt.color}-50 border border-${opt.color}-100 rounded-2xl transition text-left`}>
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{opt.icon}</span>
                          <div>
                            <span className="text-xs font-black text-gray-900 block">{opt.name}</span>
                            <span className="text-[10px] text-gray-500 font-medium block">{opt.desc}</span>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">{opt.badge}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 text-center font-medium">🔒 Conexión SSL 256-bit. SBS y SAT Lima.</p>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Pago Exitoso + QR */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 max-w-sm w-full space-y-5 text-left relative overflow-hidden">
              <button onClick={() => setShowPaymentModal(false)} className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 transition">
                <X className="h-4 w-4" />
              </button>
              <div className="text-center space-y-2">
                <div className="inline-flex p-3 bg-sat-mint/10 text-sat-mint rounded-full"><CheckCircle2 className="h-10 w-10" /></div>
                <h3 className="text-lg font-black text-sat-blue">¡Pago exitoso!</h3>
                <p className="text-[11px] text-gray-500 font-medium">Transacción procesada con validez legal</p>
              </div>
              <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 text-[11px] text-gray-700 space-y-2 font-medium">
                <div className="flex justify-between"><span className="text-gray-400">Concepto:</span><span className="font-bold text-sat-blue">Multa L08</span></div>
                <div className="flex justify-between"><span className="text-gray-400">Monto:</span><span className="font-bold text-sat-mint">S/ 41.20</span></div>
                <div className="flex justify-between"><span className="text-gray-400">Fecha:</span><span className="font-bold">{currentDateString}</span></div>
                <div className="flex justify-between pt-1 border-t border-gray-200/50"><span className="text-gray-400">Operación:</span><span className="font-mono font-bold">SAT-2026-051234</span></div>
              </div>
              <div className="border border-green-200 bg-emerald-50/60 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black text-emerald-800 uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                  <span>Comprobante QR — SAT Lima</span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-emerald-100 flex flex-col items-center gap-2">
                  <div id="qrcode" className="flex items-center justify-center" style={{ width: '100px', height: '100px' }}></div>
                  <p className="text-[9px] text-gray-400 text-center">Escanea para verificar en sat.gob.pe</p>
                </div>
              </div>
              <div className="space-y-2">
                <button onClick={() => { showAlert('El SAT ha validado el comprobante. Auténtico según Ley N° 31170.'); setShowPaymentModal(false); }}
                  className="w-full py-3 bg-[#00B5A3] hover:bg-[#009e8f] text-white rounded-xl text-xs font-bold transition flex items-center justify-center">✅ Verificar comprobante</button>
                <a href={getWhatsAppUrl()} target="_blank" rel="noopener noreferrer"
                  className="w-full py-3 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5">📲 Compartir por WhatsApp</a>
                <button onClick={() => setShowPaymentModal(false)}
                  className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition">Cerrar</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Dudas / Llamada */}
      <AnimatePresence>
        {showDoubtsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-gray-150 p-6 max-w-sm w-full space-y-4 text-left relative">
              <button onClick={() => setShowDoubtsModal(false)} className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 transition">
                <X className="h-4 w-4" />
              </button>
              <div className="text-center pb-2 border-b border-gray-100">
                <div className="inline-flex p-2.5 bg-[#00B5A3]/5 text-[#00B5A3] rounded-full mb-1"><Phone className="h-5 w-5 animate-pulse" /></div>
                <h3 className="text-base font-black text-sat-blue">Te ayudamos personalmente</h3>
                <p className="text-[12px] text-gray-600 font-semibold mt-1">Un asesor te llamará en menos de 2 minutos.</p>
              </div>
              <div className="space-y-2 pt-1">
                <button onClick={() => { showAlert('Un asesor del SAT te llamará en breve al número asociado a tu DNI.'); setShowDoubtsModal(false); }}
                  className="w-full py-3 bg-[#00B5A3] hover:bg-[#009e8f] text-white font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2">📞 Llámame ahora</button>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 mb-1.5">O agenda una llamada:</label>
                  <input type="datetime-local" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full bg-white border border-gray-200 text-xs p-2.5 rounded-xl outline-none focus:border-sat-blue transition"
                    min={new Date().toISOString().slice(0, 16)} />
                  {scheduleDate && (
                    <button onClick={() => {
                      const formatted = new Date(scheduleDate).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
                      showAlert(`Llamada agendada para ${formatted}.`);
                      setShowDoubtsModal(false);
                    }} className="w-full mt-2 py-2.5 bg-sat-blue hover:bg-sat-blue-dark text-white font-bold rounded-xl text-xs transition">
                      💾 Confirmar agenda
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[9.5px] text-gray-400 font-medium text-center">Atención exclusiva gratuita para contribuyentes del SAT Lima.</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
