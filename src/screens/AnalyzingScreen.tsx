import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, Animated, StatusBar,
} from 'react-native';
import * as Location from 'expo-location';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { analyzeScreenshotPixels } from '../services/claudeService';
import { processPixelData, optimizeRoute } from '../services/mapsService';
import { getApiKeys } from '../services/configService';
import { RootStackParamList } from '../types';
import { COLORS } from '../constants';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Analyzing'>;
  route: RouteProp<RootStackParamList, 'Analyzing'>;
};

const STEPS = [
  { label: 'Harita taranıyor...', sublabel: 'Claude AI pin konumlarını piksel olarak okuyor' },
  { label: 'Koordinatlar hesaplanıyor...', sublabel: 'Landmark\'lar geocode ediliyor, GPS dönüşümü yapılıyor' },
  { label: 'Rota optimize ediliyor...', sublabel: 'Google Maps en kısa sırayı hesaplıyor' },
  { label: 'Hazır!', sublabel: 'Rotanız hazırlandı' },
];

export default function AnalyzingScreen({ navigation, route }: Props) {
  const { imageUri } = route.params;
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [detailText, setDetailText] = useState('');
  const dotAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(dotAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      ])
    ).start();
    runAnalysis();
  }, []);

  async function runAnalysis() {
    try {
      const { claude: claudeKey, maps: mapsKey } = await getApiKeys();
      if (!claudeKey || !mapsKey) {
        throw new Error('API anahtarları bulunamadı.');
      }

      // Get location
      let startLat = 41.0082;
      let startLng = 28.9784;
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        startLat = loc.coords.latitude;
        startLng = loc.coords.longitude;
      } catch {}

      // ── Step 1: Claude pixel analysis ────────────────────────────────
      setCurrentStep(0);
      setDetailText('Ekran görüntüsü gönderiliyor...');
      const pixelData = await analyzeScreenshotPixels(imageUri, claudeKey);
      setDetailText(`${pixelData.pins.length} pin, ${pixelData.landmarks.length} landmark tespit edildi`);

      // ── Step 2: Landmark geocoding + coordinate transform ───────────────
      setCurrentStep(1);
      setDetailText('Landmark\'lar geocode ediliyor...');
      const { locations, accuracyMeters } = await processPixelData(pixelData, mapsKey);

      const accuracyText = accuracyMeters > 0
        ? `~${Math.round(accuracyMeters)}m doğruluk`
        : '';
      setDetailText(`${locations.length} konum hazır ${accuracyText}`);

      // ── Step 3: Route optimization ────────────────────────────────────
      setCurrentStep(2);
      setDetailText('En kısa rota hesaplanıyor...');
      const optimizedRoute = await optimizeRoute(startLat, startLng, locations, mapsKey);
      setDetailText(`Toplam ${(optimizedRoute.totalDistanceMeters / 1000).toFixed(1)} km`);

      setCurrentStep(3);
      await new Promise((r) => setTimeout(r, 600));

      navigation.replace('Route', {
        route: optimizedRoute,
        startLocation: { lat: startLat, lng: startLng },
      });
    } catch (err: any) {
      setError(err.message ?? 'Beklenmeyen hata oluştu.');
    }
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>❌</Text>
          <Text style={styles.errorTitle}>Hata Oluştu</Text>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorButtons}>
            <Text style={styles.retryBtn}
              onPress={() => { setError(null); setCurrentStep(0); runAnalysis(); }}>
              Tekrar Dene
            </Text>
            <Text style={styles.backBtn} onPress={() => navigation.goBack()}>
              Geri Dön
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <View style={styles.content}>
        <Text style={styles.logo}>🛵</Text>
        <Text style={styles.title}>Analiz Ediliyor</Text>

        <View style={styles.stepsContainer}>
          {STEPS.map((step, index) => {
            const isDone = index < currentStep;
            const isActive = index === currentStep;
            return (
              <View key={index} style={styles.stepRow}>
                <View style={[
                  styles.stepDot,
                  isDone && styles.stepDotDone,
                  isActive && styles.stepDotActive,
                ]}>
                  <Text style={styles.stepDotText}>{isDone ? '✓' : index + 1}</Text>
                </View>
                <View style={styles.stepTextContainer}>
                  <Text style={[
                    styles.stepLabel,
                    isDone && styles.stepLabelDone,
                    isActive && styles.stepLabelActive,
                  ]}>
                    {step.label}
                  </Text>
                  {isActive && (
                    <Text style={styles.stepSublabel}>
                      {detailText || step.sublabel}
                    </Text>
                  )}
                </View>
                {isActive && (
                  <Animated.Text style={[styles.spinner, { opacity: dotAnim }]}>⏳</Animated.Text>
                )}
              </View>
            );
          })}
        </View>

        <Text style={styles.hint}>
          İlk analiz ~20-30 saniye sürebilir
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  logo: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 36 },
  stepsContainer: { width: '100%', gap: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  stepDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E0E0E0', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  stepDotActive: { backgroundColor: COLORS.primary },
  stepDotDone: { backgroundColor: COLORS.primaryDark },
  stepDotText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  stepTextContainer: { flex: 1, paddingTop: 4 },
  stepLabel: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary },
  stepLabelActive: { color: COLORS.text },
  stepLabelDone: { color: COLORS.primaryDark },
  stepSublabel: { fontSize: 12, color: COLORS.primary, marginTop: 3, fontWeight: '500' },
  spinner: { fontSize: 18, marginTop: 4 },
  hint: { fontSize: 12, color: COLORS.textSecondary, marginTop: 40, textAlign: 'center' },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  errorIcon: { fontSize: 52, marginBottom: 16 },
  errorTitle: { fontSize: 20, fontWeight: '800', color: COLORS.error, marginBottom: 12 },
  errorText: { fontSize: 14, color: COLORS.text, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  errorButtons: { flexDirection: 'row', gap: 16 },
  retryBtn: { backgroundColor: COLORS.primary, color: '#fff', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, fontWeight: '700', fontSize: 15, overflow: 'hidden' },
  backBtn: { backgroundColor: '#EEEEEE', color: COLORS.text, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, fontWeight: '700', fontSize: 15, overflow: 'hidden' },
});
