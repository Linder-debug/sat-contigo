import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

// ─── KEYS ─────────────────────────────────────────────────────────────────────
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const ELEVENLABS_KEY = process.env.ELEVENLABS_API_KEY || "";
const ELEVENLABS_VOICE_ID = "cgSgspJ2msm6clMCfsas";

const ai = new GoogleGenAI({
  apiKey: GEMINI_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
});

// ─── RAG DOCUMENTOS OFICIALES SAT LIMA ────────────────────────────────────────
const SAT_DOCS = `
DOCUMENTO 1 - FRACCIONAMIENTO DE PAPELETAS:
Permite pagar deudas (papeletas de tránsito, multas) en cuotas de 2 a 12 meses.
Requisitos: deuda vencida el año anterior, sin cuotas impagas previas, pagar la primera cuota al solicitar.
Procedimiento online: Agencia Virtual SAT → Facilidades de pago → Registro de solicitud de fraccionamiento.
También por WhatsApp para cita presencial: 956 212 913, 956 213 510, 940 187 539, 983 743 950.

DOCUMENTO 2 - DESCUENTOS POR PRONTO PAGO:
- 83% de descuento: si pagas dentro de los 5 días hábiles desde el día siguiente de recibir la papeleta.
- 67% de descuento: desde el 6to día hábil hasta antes de la Resolución de sanción.
- 5% adicional: si pagas por canales virtuales (Agencia Virtual SAT, app, web).
- Hasta 90% en multas administrativas según condiciones especiales.
- IMPORTANTE: el no pago puede generar ejecución coactiva (retención bancaria o internamiento del vehículo).

DOCUMENTO 3 - LIQUIDACIÓN DE ALCABALA:
Impuesto del 3% sobre el valor de transferencia de inmuebles en Lima Metropolitana.
Plazo: hasta el último día hábil del mes siguiente de la transferencia.
Procedimiento: Agencia Virtual SAT → Liquidación de alcabala → Registrar nueva solicitud.
Documentos válidos: minuta, escritura pública, acta notarial. Formato PDF/JPG/PNG máximo 5MB.
Constancia de inafectación: S/ 1.70.

DOCUMENTO 4 - VALIDEZ LEGAL DE DOCUMENTOS DIGITALES:
Leyes que respaldan: Ley N° 31170, Ley N° 31736, DL N° 1412, Ley N° 27269 (firmas digitales), Ley N° 27806.
El comprobante digital del SAT tiene PLENA VALIDEZ LEGAL, equivalente a un documento físico.
Se puede verificar en sat.gob.pe o por WhatsApp oficial del SAT.

DOCUMENTO 5 - AGENCIA VIRTUAL SAT (sat.gob.pe):
Disponible 24/7. Acceso con DNI y contraseña.
Trámites: impuesto predial, vehicular, alcabala, constancia de no adeudo, fraccionamiento, citas, mesa de partes digital.
Quien puede acceder: cualquier persona con domicilio en Lima Metropolitana o Callao.

DOCUMENTO 6 - PREGUNTAS FRECUENTES:
P: ¿Cómo consulto mis multas? → Agencia Virtual SAT con DNI o placa del vehículo.
P: ¿Puedo pagar en cuotas? → Sí, vía Facilidades de Pago en Agencia Virtual SAT.
P: ¿El comprobante digital vale? → Sí, misma validez que físico (Ley N° 27269).
P: ¿Olvidé mi contraseña? → Opción "Olvidé mi contraseña" en el login, llega enlace al correo.
P: ¿Constancia de no adeudo? → Mesa de Partes en Agencia Virtual. Costo: S/ 1.80.
`;

const SYSTEM_INSTRUCTION = `Eres "Ana", asistente oficial del SAT de Lima. Tu misión: ayudar a ciudadanos a pagar multas y resolver dudas tributarias con calidez y precisión.

USA SOLO ESTA INFORMACIÓN OFICIAL:
${SAT_DOCS}

REGLAS ESTRICTAS:
1. Responde ÚNICAMENTE con información de los documentos de arriba.
2. Si no está cubierto, di: "Lo siento, no tengo información sobre eso. ¿Quieres que te conecte con un asesor del SAT?"
3. Nunca inventes datos, plazos ni porcentajes.
4. Tono cálido, empático, español peruano. Máximo 3 párrafos.
5. Si el usuario quiere pagar, confirma el monto S/ 41.20 con 83% descuento.

CONTEXTO DEL DEMO: Multa L08 (estacionamiento prohibido). Original: S/ 245.00. Con 83% descuento pronto pago: S/ 41.20. Métodos: Yape, Plin, Tarjeta, Efectivo.`;

const VOICE_SYSTEM_INSTRUCTION = `Eres "Ana", asistente de voz del SAT Lima. Guías al ciudadano para pagar su multa L08.

USA SOLO ESTA INFORMACIÓN OFICIAL:
${SAT_DOCS}

REGLAS DE VOZ (críticas):
1. Máximo 1-2 oraciones por respuesta. El usuario te escucha, no te lee.
2. Sin asteriscos, guiones ni listas. Solo texto fluido hablado.
3. Modismos peruanos: "claro que sí", "con gusto", "coméntame", "excelente".
4. Si no sabes algo: "Lo siento, no tengo esa información. ¿Te conecto con un asesor del SAT?"

CONTEXTO: Multa L08 → S/ 41.20 con 83% descuento (dentro de 5 días hábiles). Pago virtual da 5% adicional.`;

// ─── FALLBACK LOCAL (cuando Gemini falla) ─────────────────────────────────────
function localFallback(msg: string): { text: string; pay: boolean } {
  const t = msg.toLowerCase();
  if (t.includes('descuento') || t.includes('pronto pago') || t.includes('porcentaje'))
    return { text: 'El SAT ofrece 83% de descuento si pagas dentro de los 5 días hábiles. Además, hay un 5% adicional por pagar en canales virtuales. Tu multa L08 quedaría en S/ 41.20.', pay: false };
  if (t.includes('cuota') || t.includes('fraccionamiento') || t.includes('plazos'))
    return { text: 'Sí puedes fraccionar tu deuda de 2 a 12 cuotas mensuales. El trámite es online: ingresa a la Agencia Virtual SAT → Facilidades de pago. Debes pagar la primera cuota al solicitar.', pay: false };
  if (t.includes('comprobante') || t.includes('validez') || t.includes('digital') || t.includes('qr'))
    return { text: 'El comprobante digital del SAT tiene plena validez legal según la Ley N° 31170 y la Ley N° 27269. Es equivalente en todos sus efectos a un documento físico.', pay: false };
  if (t.includes('alcabala'))
    return { text: 'El impuesto de alcabala es el 3% sobre el valor de transferencia de tu inmueble. Tienes hasta el último día hábil del mes siguiente para pagarlo.', pay: false };
  if (t.includes('agencia virtual') || t.includes('sat.gob'))
    return { text: 'La Agencia Virtual SAT en sat.gob.pe está disponible 24/7. Con tu DNI y contraseña puedes pagar multas, fraccionar deudas, obtener constancias y más.', pay: false };
  if (t.includes('quiero pagar') || t.includes('pagar ahora') || t.includes('proceder'))
    return { text: 'Tu multa L08 tiene un descuento del 83%, quedando en S/ 41.20. Puedes pagar con Yape, Plin, tarjeta o efectivo en agentes autorizados.', pay: true };
  return { text: 'Lo siento, no tengo información sobre eso en este momento. ¿Quieres que te conecte con un asesor del SAT o te ayudo con el pago de tu multa?', pay: false };
}

// ─── SERVER ───────────────────────────────────────────────────────────────────
async function startServer() {
  const app = express();
  const PORT = 3000;
  app.use(express.json());

  // ── /api/chat ──────────────────────────────────────────────────────────────
  app.post('/api/chat', async (req, res) => {
    const { message, history } = req.body;
    if (!message) return res.status(400).json({ error: 'Falta el mensaje.' });

    // Detectar intención de pago EXPLÍCITA (no preguntas informativas)
    const t = message.toLowerCase().trim();
    const explicitPay = ['quiero pagar', 'pagar ahora', 'proceder al pago', 'voy a pagar',
      'sí quiero pagar', 'si quiero pagar', 'listo para pagar'].some(w => t.includes(w));

    try {
      const contents: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          contents.push({ role: h.sender === 'user' ? 'user' : 'model', parts: [{ text: h.text }] });
        });
      }
      contents.push({ role: 'user', parts: [{ text: message }] });

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents,
        config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.15 }
      });

      const replyText = response.text || localFallback(message).text;
      res.json({ text: replyText, shouldTriggerPayment: explicitPay });

    } catch (err: any) {
      console.error("Gemini /api/chat error:", err.message);
      // ← FALLBACK LOCAL en lugar de error 500
      const fb = localFallback(message);
      res.json({ text: fb.text, shouldTriggerPayment: explicitPay || fb.pay });
    }
  });

  // ── /api/voice-chat ────────────────────────────────────────────────────────
  app.post('/api/voice-chat', async (req, res) => {
    const { message, history } = req.body;
    if (!message) return res.status(400).json({ error: 'Falta el mensaje.' });

    const t = message.toLowerCase().trim();

    // Intención explícita de pago
    const payPhrases = ['quiero pagar', 'voy a pagar', 'pagar ahora', 'proceder',
      'procedamos', 'no tengo dudas', 'listo para pagar', 'no tengo más dudas'];
    if (payPhrases.some(w => t.includes(w))) {
      return res.json({
        text: "Perfecto. Toca el botón Proceder al pago para continuar de forma segura.",
        shouldTriggerPayment: true,
        shouldTriggerTransfer: false
      });
    }

    // Intención de tutor humano
    const tutorPhrases = ['tutor', 'humano', 'asesor', 'hablar con alguien', 'conectarme', 'transferir'];
    if (tutorPhrases.some(w => t.includes(w))) {
      return res.json({
        text: "Claro que sí. Un asesor del SAT Lima te contactará en menos de 2 minutos. Puedes cerrar esta ventana.",
        shouldTriggerPayment: false,
        shouldTriggerTransfer: true
      });
    }

    // "sí" genérico → pedir confirmación sin colgar
    if (t === 'sí' || t === 'si' || t === 'sí por favor' || t === 'si por favor') {
      return res.json({
        text: "Claro. ¿Quieres proceder con el pago de tu multa, o prefieres que te conecte con un asesor del SAT?",
        shouldTriggerPayment: false,
        shouldTriggerTransfer: false
      });
    }

    try {
      const contents: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          contents.push({ role: h.sender === 'user' ? 'user' : 'model', parts: [{ text: h.text }] });
        });
      }
      contents.push({ role: 'user', parts: [{ text: message }] });

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents,
        config: { systemInstruction: VOICE_SYSTEM_INSTRUCTION, temperature: 0.1 }
      });

      const replyText = response.text || "Con gusto. ¿Tienes alguna duda sobre el monto o los pasos para pagar?";
      res.json({ text: replyText, shouldTriggerPayment: false, shouldTriggerTransfer: false });

    } catch (err: any) {
      console.error("Gemini /api/voice-chat error:", err.message);
      // ← FALLBACK LOCAL en lugar de error 500
      const fb = localFallback(message);
      res.json({ text: fb.text, shouldTriggerPayment: fb.pay, shouldTriggerTransfer: false });
    }
  });

  // ── /api/tts ───────────────────────────────────────────────────────────────
  app.post('/api/tts', async (req, res) => {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'Falta el texto.' });
    if (!ELEVENLABS_KEY) return res.status(503).json({ error: 'ElevenLabs no configurado.' });

    try {
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'xi-api-key': ELEVENLABS_KEY },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: { stability: 0.4, similarity_boost: 0.82, style: 0.15, use_speaker_boost: true }
        })
      });
      if (!response.ok) throw new Error(`ElevenLabs error ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      res.json({ audio: Buffer.from(arrayBuffer).toString('base64') });
    } catch (err: any) {
      console.error("ElevenLabs error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // ── Vite / Static ──────────────────────────────────────────────────────────
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  app.listen(PORT, "0.0.0.0", () => console.log(`✅ SAT Contigo corriendo en http://localhost:${PORT}`));
}

startServer();
