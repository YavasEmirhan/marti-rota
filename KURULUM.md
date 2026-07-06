# Martı Rota — Setup Guide

## 1. Install Expo Go on Your Phone

Install the **Expo Go** app on your Android phone:
→ Play Store → search "Expo Go" → Install

---

## 2. Get API Keys

### Claude API Key (for image analysis)
1. Go to https://console.anthropic.com
2. Create an account (a credit card is required, but you get $5 in free credit)
3. "API Keys" → "Create Key"
4. Copy it: starts with `sk-ant-...`

### Google Maps API Key (for geocoding + routing)
1. Go to https://console.cloud.google.com
2. Create a new project (e.g. "marti-rota")
3. "APIs & Services" → "Enable APIs" → enable the following:
   - **Maps SDK for Android**
   - **Geocoding API**
   - **Directions API**
4. "Credentials" → "Create Credentials" → "API Key"
5. Copy it: starts with `AIza...`

> **Cost**: Google gives $200/month in free credit. That's enough for personal use (you won't pay anything). For Claude, 20 uses per day = ~$1/month.

---

## 3. Add Your API Keys to app.json

`app.json` is gitignored (it holds your real API keys), so copy the template first:

```bash
cp app.json.example app.json
```

Then open `app.json` and replace the placeholders with your real keys:

```json
"googleMaps": {
  "apiKey": "YOUR_GOOGLE_MAPS_API_KEY_HERE"  ← enter it here
}
```

...and further down, in `extra`:

```json
"extra": {
  "claudeApiKey": "YOUR_CLAUDE_API_KEY_HERE",
  "googleMapsApiKey": "YOUR_GOOGLE_MAPS_API_KEY_HERE"
}
```

---

## 4. Run the App

```bash
cd /Users/emihanyavas/marti-rota
npx expo start
```

A QR code will appear in the terminal.

**Open Expo Go on your phone → scan the QR code → the app opens!**

---

## 5. Enter the API Keys Inside the App

- Tap the "⚙️ Set API Keys" button on the home screen
- Enter your Claude API Key and Google Maps API Key
- Tap "Save"

---

## 6. Usage

1. Open the task map in the Martı app
2. Take a screenshot (power + volume down button)
3. Open the Martı Rota app
4. "Choose from Gallery" → select the screenshot you just took
5. Tap the "Optimize Route" button
6. Claude analyzes the map → Google Maps calculates the route
7. "Start Navigation in Google Maps" → follow the stops in order!

---

## If You Want an APK (to install directly on a phone)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

This command builds the APK in the cloud, gives you a link, and you download it from there to install on your phone.
