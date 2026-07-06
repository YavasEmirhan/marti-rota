export const COLORS = {
  primary: '#00C853',
  primaryDark: '#009624',
  primaryLight: '#5EFC82',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  text: '#212121',
  textSecondary: '#757575',
  error: '#D32F2F',
  warning: '#F57C00',
  blue: '#1565C0',
  pink: '#C2185B',
  cyan: '#00838F',
  green: '#2E7D32',
};

export const PIN_COLORS: Record<string, string> = {
  blue: '#1565C0',
  pink: '#C2185B',
  cyan: '#00838F',
  green: '#2E7D32',
  mixed: '#FF6F00',
};

export const PIN_LABELS: Record<string, string> = {
  blue: 'Mavi',
  pink: 'Pembe',
  cyan: 'Turkuaz',
  green: 'Yeşil',
  mixed: 'Karışık',
};

// Sonnet: much better visual analysis than Haiku, doesn't skip pins
// Cost: 4 analyses per day → ~$2/month (4x more expensive than Haiku but error-free)
export const CLAUDE_MODEL = 'claude-sonnet-4-5';

// New approach: don't guess addresses, report pixel coordinates.
// We'll compute landmark GPS positions and perform the coordinate transform ourselves.
export const VISION_PROMPT = `This is a screenshot of the Martı scooter task map app.

Your job: report PIXEL COORDINATES (x from left edge, y from top edge) of:
1. Every scooter pin visible on the map
2. Every text label visible on the map (street names, neighborhoods, districts, hospitals, parks, shopping centers, universities, mosques, plazas — EVERYTHING readable)

Image coordinate system:
- x=0 is the LEFT edge, x increases to the RIGHT
- y=0 is the TOP edge, y increases DOWNWARD

Return ONLY this JSON, no other text:
{
  "image_width": <integer>,
  "image_height": <integer>,
  "landmarks": [
    {"name": "exact text as shown on map", "x": <integer>, "y": <integer>}
  ],
  "pins": [
    {"x": <integer>, "y": <integer>, "color": "blue", "count": 1}
  ]
}

Rules:
- Report EVERY SINGLE pin individually, even if overlapping. Count them carefully.
- Report EVERY readable text label on the map — the more landmarks, the more accurate the GPS calculation.
- Pin colors: blue (mavi/dark blue clusters), pink (pembe/magenta), cyan (turkuaz/light blue), green (yeşil)
- Pixel positions must be the CENTER of each pin/label
- Do NOT make up locations. Only report what you can see.`;
