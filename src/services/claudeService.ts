import * as FileSystem from 'expo-file-system/legacy';
import { CLAUDE_MODEL, VISION_PROMPT } from '../constants';
import { ClaudePixelResponse, PinColor } from '../types';

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';

export async function analyzeScreenshotPixels(
  imageUri: string,
  apiKey: string
): Promise<ClaudePixelResponse> {
  const base64 = await FileSystem.readAsStringAsync(imageUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const mediaType = imageUri.toLowerCase().includes('.png') ? 'image/png' : 'image/jpeg';

  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64 },
            },
            { type: 'text', text: VISION_PROMPT },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Claude API hatası (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  const content: string = data.content[0]?.text ?? '';

  let parsed: ClaudePixelResponse;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('JSON bulunamadı');
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Claude yanıtı çözümlenemedi: ' + content.slice(0, 300));
  }

  // Color normalization
  parsed.pins = parsed.pins.map((p) => ({ ...p, color: normalizeColor(p.color) }));

  if (!parsed.pins || parsed.pins.length === 0) {
    throw new Error('Haritada hiç scooter pini tespit edilemedi. Ekran görüntüsünü daha yakın çekin.');
  }
  if (!parsed.landmarks || parsed.landmarks.length < 2) {
    throw new Error('Haritada yeterli landmark bulunamadı (en az 2 gerekli). Daha fazla yer ismi görünen bir zoom seviyesinde deneyin.');
  }

  return parsed;
}

function normalizeColor(color: string): PinColor {
  const c = color.toLowerCase();
  if (c.includes('blue') || c.includes('mavi')) return 'blue';
  if (c.includes('pink') || c.includes('pembe') || c.includes('magenta')) return 'pink';
  if (c.includes('cyan') || c.includes('turkuaz') || c.includes('teal')) return 'cyan';
  if (c.includes('green') || c.includes('yeşil')) return 'green';
  return 'blue'; // default
}
