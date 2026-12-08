export interface GmailMessageInfo {
  id: string;
  snippet: string;
  subject: string;
  from: string;
  date: string;
}

interface ThreadMessage {
  id: string;
  threadId: string;
}

// Client-side Base64url Encoder for MIME raw messages
function buildRawEmail(to: string, subject: string, htmlBody: string): string {
  const boundary = "boundary_sat_contigo_2026";
  const parts = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    htmlBody,
    `--${boundary}--`
  ];
  const str = parts.join("\r\n");
  
  // Safe base64url encoding supporting UTF-8 characters
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Fetch profile info of the authenticated Gmail user
 */
export async function getGmailProfile(token: string): Promise<{ emailAddress: string }> {
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    throw new Error("No se pudo obtener el perfil de Gmail. Verifica los permisos.");
  }
  return res.json();
}

/**
 * Fetch list of messages matching querying for SAT or tickets
 */
export async function listGmailMessages(token: string, query: string = "SAT OR multas OR papeletas OR tributos"): Promise<ThreadMessage[]> {
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=8&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    throw new Error("Error al listar correos de Gmail.");
  }
  const data = await res.json();
  return data.messages || [];
}

/**
 * Fetch details of a specific message
 */
export async function getGmailMessageDetails(token: string, messageId: string): Promise<GmailMessageInfo> {
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    throw new Error(`Error al obtener detalles del correo ${messageId}`);
  }
  const msg = await res.json();
  
  const headers = msg.payload?.headers || [];
  const subject = headers.find((h: any) => h.name.toLowerCase() === 'subject')?.value || '(Sin asunto)';
  const from = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || 'Desconocido';
  const date = headers.find((h: any) => h.name.toLowerCase() === 'date')?.value || '';
  
  return {
    id: msg.id,
    snippet: msg.snippet || '',
    subject,
    from,
    date
  };
}

/**
 * Send an HTML email via the Gmail API
 */
export async function sendGmailMessage(token: string, toEmail: string, subject: string, htmlContent: string): Promise<any> {
  const raw = buildRawEmail(toEmail, subject, htmlContent);
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ raw })
  });
  
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData?.error?.message || "No se pudo enviar el correo por Gmail.");
  }
  return res.json();
}

/**
 * Helper to craft a beautiful transaction receipt email body
 */
export function generateReceiptHtml(nombre: string, operation: string, amount: string, date: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Comprobante de Pago SAT</title>
    </head>
    <body style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f6f9fc; margin: 0; padding: 20px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); border: 1px solid #eef2f6;">
        <!-- Header -->
        <tr>
          <td style="background: linear-gradient(135deg, #003C71 0%, #002d54 100%); padding: 30px 40px; text-align: left;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">SAT Contigo</h1>
            <p style="color: #00B5A3; margin: 5px 0 0 0; font-size: 11px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase;">Servicio de Administración Tributaria</p>
          </td>
        </tr>
        
        <!-- Body -->
        <tr>
          <td style="padding: 40px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <div style="display: inline-block; background-color: #e6f7f6; color: #00B5A3; border-radius: 50%; padding: 15px; margin-bottom: 12px;">
                <svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="display: block;">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
              </div>
              <h2 style="color: #003C71; margin: 0; font-size: 20px; font-weight: 800;">¡Pago Procesado con Éxito!</h2>
              <p style="color: #6c737f; margin: 5px 0 0 0; font-size: 13px;">Estimado(a) ${nombre}, su multa ha quedado cancelada.</p>
            </div>
            
            <!-- Details Card -->
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; border-radius: 12px; padding: 20px; border: 1px solid #e2e8f0; margin-bottom: 30px; font-size: 13px; color: #334155;">
              <tr>
                <td style="padding-bottom: 10px; color: #64748b; font-weight: bold;">Tributo / Concepto:</td>
                <td style="padding-bottom: 10px; text-align: right; color: #0f172a; font-weight: bold;">Multa L08 - Estacionamiento Pr.</td>
              </tr>
              <tr>
                <td style="padding-bottom: 10px; color: #64748b; font-weight: bold;">Código de Operación:</td>
                <td style="padding-bottom: 10px; text-align: right; color: #003C71; font-family: monospace; font-weight: bold;">${operation}</td>
              </tr>
              <tr>
                <td style="padding-bottom: 10px; color: #64748b; font-weight: bold;">Fecha del Proceso:</td>
                <td style="padding-bottom: 10px; text-align: right; color: #0f172a; font-weight: bold;">${date}</td>
              </tr>
              <tr style="border-top: 1px solid #e2e8f0;">
                <td style="padding-top: 10px; color: #64748b; font-weight: bold; font-size: 14px;">Monto Cancelado:</td>
                <td style="padding-top: 10px; text-align: right; color: #00B5A3; font-weight: 800; font-size: 16px;">S/ ${amount}</td>
              </tr>
            </table>

            <!-- Legal Warning Block -->
            <div style="background-color: #f0fdfa; border-left: 4px solid #00B5A3; padding: 15px; border-radius: 8px; margin-bottom: 30px;">
              <span style="display: block; font-weight: bold; color: #0f172a; font-size: 12px; margin-bottom: 4px;">Validez Oficial Asegurada</span>
              <p style="color: #0d9488; margin: 0; font-size: 11px; line-height: 1.5;">
                De acuerdo con la <strong>Ley N° 31170</strong> del Estado Peruano, esta constancia digital tiene pleno valor probatorio y acredita que no cuenta con adeudos pendientes por este concepto en el sistema centralizado del SAT Lima.
              </p>
            </div>

            <div style="text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.5;">
              <p style="margin: 0;">Este es un mensaje institucional automatizado enviado mediante la integración segura de Gmail del SAT Contigo.</p>
              <p style="margin: 5px 0 0 0;">© 2026 Superintendencia de Administración Tributaria (SAT). Todos los derechos reservados.</p>
            </div>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}
