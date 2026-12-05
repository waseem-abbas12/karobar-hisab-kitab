import { GoogleGenAI } from '@google/genai';
import type { ParsedParchiResult, SupportedLanguage } from '@karobar/shared';
import { config } from '../config.js';

export const PARCHI_SYSTEM_PROMPT = `You are a strict accounting and inventory OCR extractor for multi-business operations (Chakki, Godam, Merch/Market Ledger, Dukaan, or custom businesses).
Read the attached image (parchi, receipt, khata slip, or stock/counter photo).
Return ONLY valid JSON matching this exact structure (no markdown fences, no extra prose):
{
  "suggested_business_code": "chakki | godam | merch | dukaan | custom | null",
  "suggested_entry_type": "sale | purchase | expense | khata_receive | khata_give | stock_in | stock_out | adjustment",
  "party_name": "string or null",
  "amount": 0,
  "payment_method": "cash | bank | wallet | udhaar | none",
  "items": [
    { "name": "string", "qty": 0, "unit": "kg", "rate": 0, "amount": 0 }
  ],
  "reason_note": "string summarizing who, what, how, why",
  "confidence": 0.0
}
If a field is unreadable, set it to null or 0 and lower confidence.`;

const PARCHI_JSON_SCHEMA = {
  type: 'object',
  properties: {
    suggested_business_code: { type: ['string', 'null'] },
    suggested_entry_type: {
      type: 'string',
      enum: [
        'sale',
        'purchase',
        'expense',
        'khata_receive',
        'khata_give',
        'stock_in',
        'stock_out',
        'adjustment',
      ],
    },
    party_name: { type: ['string', 'null'] },
    amount: { type: 'number' },
    payment_method: {
      type: 'string',
      enum: ['cash', 'bank', 'wallet', 'udhaar', 'none'],
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          qty: { type: 'number' },
          unit: { type: 'string' },
          rate: { type: 'number' },
          amount: { type: 'number' },
        },
        required: ['name', 'qty', 'unit', 'rate', 'amount'],
      },
    },
    reason_note: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: [
    'suggested_business_code',
    'suggested_entry_type',
    'party_name',
    'amount',
    'payment_method',
    'items',
    'reason_note',
    'confidence',
  ],
};

export interface ParseParchiService {
  parseParchi(input: {
    imageBase64?: string;
    imageUrl?: string;
    mimeType?: string;
    businessCode?: string | null;
    language: SupportedLanguage;
  }): Promise<{ parsed: ParsedParchiResult; provider_mode: 'gemini_live' | 'pilot_fallback' }>;

  formatDailyReportWithAI?(input: {
    summaryJson: unknown;
    language: SupportedLanguage;
  }): Promise<string | null>;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export class GeminiParserService implements ParseParchiService {
  private hasLiveKey(): boolean {
    return Boolean(config.geminiApiKey && !config.geminiApiKey.includes('YOUR_GEMINI'));
  }

  async parseParchi(input: {
    imageBase64?: string;
    imageUrl?: string;
    mimeType?: string;
    businessCode?: string | null;
    language: SupportedLanguage;
  }): Promise<{ parsed: ParsedParchiResult; provider_mode: 'gemini_live' | 'pilot_fallback' }> {
    const mimeType = input.mimeType ?? 'image/jpeg';
    if (!ALLOWED_MIMES.has(mimeType)) {
      throw new Error(`Unsupported image MIME type: ${mimeType}`);
    }

    let base64Data = input.imageBase64?.replace(/^data:image\/\w+;base64,/, '') ?? '';
    if (!base64Data && input.imageUrl) {
      const imgResp = await fetch(input.imageUrl);
      if (!imgResp.ok) {
        throw new Error(`Failed to fetch image from URL: ${imgResp.status}`);
      }
      const arr = await imgResp.arrayBuffer();
      base64Data = Buffer.from(arr).toString('base64');
    }

    if (!base64Data) {
      throw new Error('Either imageBase64 or imageUrl is required');
    }

    // Enforce max ~4.5MB base64 payload (~3.3MB binary) to protect free-tier quotas
    if (base64Data.length > 6_000_000) {
      throw new Error('Image payload too large. Compress to <=1280px JPEG before uploading.');
    }

    if (!this.hasLiveKey()) {
      return {
        provider_mode: 'pilot_fallback',
        parsed: {
          suggested_business_code: input.businessCode ?? 'dukaan',
          suggested_entry_type: 'sale',
          party_name: null,
          amount: 0,
          payment_method: 'cash',
          items: [],
          reason_note:
            'GEMINI_API_KEY not set — pilot manual review ready. Fill or edit parchi fields below.',
          confidence: 0.4,
        },
      };
    }

    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const interaction = await ai.interactions.create({
      model: config.geminiVisionModel,
      system_instruction: PARCHI_SYSTEM_PROMPT,
      input: [
        {
          type: 'text',
          text: `Language context: ${input.language}. Business hint: ${input.businessCode ?? 'unknown'}. Extract structured JSON from this parchi.`,
        },
        {
          type: 'image',
          data: base64Data,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PARCHI_JSON_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text ?? '{}';
    const parsed = JSON.parse(rawText) as ParsedParchiResult;

    return {
      provider_mode: 'gemini_live',
      parsed: {
        suggested_business_code: parsed.suggested_business_code ?? input.businessCode ?? null,
        suggested_entry_type: parsed.suggested_entry_type ?? 'sale',
        party_name: parsed.party_name ?? null,
        amount: Number(parsed.amount ?? 0),
        payment_method: parsed.payment_method ?? 'cash',
        items: Array.isArray(parsed.items) ? parsed.items : [],
        reason_note: parsed.reason_note ?? '',
        confidence: Number(parsed.confidence ?? 0.5),
      },
    };
  }

  async formatDailyReportWithAI(input: {
    summaryJson: unknown;
    language: SupportedLanguage;
  }): Promise<string | null> {
    if (!this.hasLiveKey()) return null;

    try {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const prompt = `Format the provided daily business & team JSON summary into a crisp WhatsApp message in language "${input.language}" (default "rom_ur" = Roman Urdu).
Include:
1) Overall summary (Inflow, Expenses, Net Munafa/Bachat, Lena Hai / Dena Hai).
2) Per-Business breakdown (what happened, stock/movement, expenses, net munafa/bachat).
3) Per-Team / Staff summary (entries logged, amounts handled).
4) Today's scheduled collections & Late Payments with days overdue.
Keep formatting clean with bullet points and readable numbers.`;

      const interaction = await ai.interactions.create({
        model: config.geminiVisionModel,
        system_instruction: prompt,
        input: JSON.stringify(input.summaryJson),
        store: false,
      });

      return interaction.output_text?.trim() || null;
    } catch {
      return null;
    }
  }
}
