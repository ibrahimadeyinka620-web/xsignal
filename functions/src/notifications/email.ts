import { Resend } from 'resend';
import { APP_BASE_URL, RESEND_FROM_EMAIL } from '../config';
import { BuiltNotificationPayload } from './logic';

export interface EmailSendResult {
  sent: boolean;
  skippedReason?: string;
  id?: string;
  attempts: number;
}

export interface EmailTransport {
  send: (params: {
    from: string;
    to: string[];
    subject: string;
    text: string;
    html: string;
  }) => Promise<{ data?: { id?: string } | null; error?: { message?: string; statusCode?: number } | null }>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildNotificationEmailContent(
  payload: BuiltNotificationPayload,
  baseUrl = APP_BASE_URL
): { subject: string; text: string; html: string } {
  const safeBase = baseUrl.replace(/\/+$/, '');
  const actionUrl = `${safeBase}${payload.linkPath}`;
  const subject = `[Campus Signal] ${payload.title}`;
  const text = `${payload.title}\n\n${payload.body}\n\nOpen in Campus Signal: ${actionUrl}\n\nYou received this email because email notifications are enabled in your Campus Signal Profile preferences.`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #181B22; line-height: 1.55;">
      <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #B45309; margin: 0 0 8px;">Campus Signal · OAU</p>
      <h1 style="font-size: 20px; margin: 0 0 12px; color: #162A4C;">${escapeHtml(payload.title)}</h1>
      <p style="font-size: 15px; margin: 0 0 20px;">${escapeHtml(payload.body)}</p>
      <p style="margin: 0 0 24px;">
        <a href="${escapeHtml(actionUrl)}" style="display: inline-block; background: #162A4C; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: 600; font-size: 14px;">Open in Campus Signal</a>
      </p>
      <hr style="border: none; border-top: 1px solid #E5DFD3; margin: 20px 0;" />
      <p style="font-size: 12px; color: #545A68; margin: 0;">You received this message because email notifications are enabled in your Campus Signal profile settings.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

export function createResendTransport(apiKey: string): EmailTransport {
  const client = new Resend(apiKey);
  return {
    send: async (params) => {
      const response = await client.emails.send(params);
      return {
        data: response.data ?? null,
        error: response.error
          ? {
              message: response.error.message,
              statusCode: (response.error as { statusCode?: number }).statusCode,
            }
          : null,
      };
    },
  };
}

function isRetryableStatus(statusCode?: number): boolean {
  if (!statusCode) return true;
  return statusCode === 429 || statusCode >= 500;
}

export async function sendTransactionalNotificationEmail(options: {
  toEmail: string;
  payload: BuiltNotificationPayload;
  apiKey?: string;
  transport?: EmailTransport;
  fromEmail?: string;
  baseUrl?: string;
  maxAttempts?: number;
  delayMs?: (attempt: number) => Promise<void>;
}): Promise<EmailSendResult> {
  const apiKey = (options.apiKey || '').trim();
  const transport =
    options.transport || (apiKey ? createResendTransport(apiKey) : null);

  if (!transport) {
    return {
      sent: false,
      skippedReason: 'missing_resend_api_key',
      attempts: 0,
    };
  }

  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const content = buildNotificationEmailContent(options.payload, options.baseUrl);
  const from = options.fromEmail || RESEND_FROM_EMAIL;
  const wait =
    options.delayMs ??
    ((attempt) =>
      new Promise<void>((resolve) =>
        setTimeout(resolve, 150 * Math.pow(2, attempt - 1))
      ));

  let attempts = 0;
  let lastError = 'Unknown email delivery error';

  while (attempts < maxAttempts) {
    attempts += 1;
    try {
      const result = await transport.send({
        from,
        to: [options.toEmail],
        subject: content.subject,
        text: content.text,
        html: content.html,
      });

      if (!result.error) {
        return {
          sent: true,
          id: result.data?.id,
          attempts,
        };
      }

      lastError = result.error.message || 'Resend API returned an error';
      if (attempts >= maxAttempts || !isRetryableStatus(result.error.statusCode)) {
        break;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempts >= maxAttempts) {
        break;
      }
    }

    await wait(attempts);
  }

  return {
    sent: false,
    skippedReason: lastError,
    attempts,
  };
}
