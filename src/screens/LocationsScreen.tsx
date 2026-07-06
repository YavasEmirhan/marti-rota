import React, { useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, FlatList,
  TouchableOpacity, StatusBar, Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import * as Location from 'expo-location';
import { optimizeRoute } from '../services/mapsService';
import { getApiKeys } from '../services/configService';
import { TaskLocation, RootStackParamList } from '../types';
import { COLORS, PIN_COLORS, PIN_LABELS } from '../constants';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Locations'>;
  route: RouteProp<any, 'Locations'>;
};

export default function LocationsScreen({ navigation, route }: Props) {
  const { locations: initialLocations, startLat: initLat, startLng: initLng } = route.params as any;
  const [locations, setLocations] = useState<TaskLocation[]>(initialLocations);
  const [loading, setLoading] = useState(false);

  const geocodedCount = locations.filter((l) => l.geocoded).length;
  const totalPins = locations.reduce((s, l) => s + l.count, 0);

  function removeLocation(id: string) {
    Alert.alert('Kaldır', 'Bu konumu listeden kaldırmak istiyor musunuz?', [
      { text: 'İptal' },
      { text: 'Kaldır', style: 'destructive', onPress: () => setLocations((prev) => prev.filter((l) => l.id !== id)) },
    ]);
  }

  async function handleOptimize() {
    const valid = locations.filter((l) => l.geocoded);
    if (valid.length < 1) {
      Alert.alert('Hata', 'Optimize edilecek en az 1 geçerli konum gerekiyor.');
      return;
    }

    setLoading(true);
    try {
      let startLat = initLat ?? 41.0082;
      let startLng = initLng ?? 28.9784;

      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        startLat = loc.coords.latitude;
        startLng = loc.coords.longitude;
      } catch {}

      const { maps: mapsKey } = await getApiKeys();

      const optimizedRoute = await optimizeRoute(startLat, startLng, valid, mapsKey ?? '');

      navigation.navigate('Route', {
        route: optimizedRoute,
        startLocation: { lat: startLat, lng: startLng },
      });
    } catch (err: any) {
      Alert.alert('Hata', err.message ?? 'Rota hesaplanamadı.');
    } finally {
      setLoading(false);
    }
  }

  function renderItem({ item, index }: { item: TaskLocation; index: number }) {
    const pinColor = PIN_COLORS[item.color] ?? '#757575';
    const pinLabel = PIN_LABELS[item.color] ?? item.color;
    return (
      <View style={styles.card}>
        <View style={styles.cardLeft}>
          <View style={[styles.colorDot, { backgroundColor: pinColor }]}>
            <Text style={styles.colorDotText}>{index + 1}</Text>
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardAddress} numberOfLines={2}>{item.address}</Text>
            {item.lat != null && (
              <Text style={styles.cardLandmark}>📍 {item.lat.toFixed(5)}, {item.lng?.toFixed(5)}</Text>
            )}
            <View style={styles.cardMeta}>
              <View style={[styles.badge, { backgroundColor: pinColor + '22' }]}>
                <Text style={[styles.badgeText, { color: pinColor }]}>{pinLabel}</Text>
              </View>
              <Text style={styles.countText}>{item.count} scooter</Text>
              {!item.geocoded && (
                <View style={styles.warnBadge}>
                  <Text style={styles.warnBadgeText}>⚠️ Konum bulunamadı</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <TouchableOpacity onPress={() => removeLocation(item.id)} style={styles.removeBtn}>
          <Text style={styles.removeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Geri</Text>
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Tespit Edilen Görevler</Text>
          <Text style={styles.headerSub}>{locations.length} konum · {totalPins} scooter</Text>
        </View>
      </View>

      {/* Summary */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{locations.length}</Text>
          <Text style={styles.summaryLabel}>Konum</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalPins}</Text>
          <Text style={styles.summaryLabel}>Scooter</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, geocodedCount < locations.length && { color: COLORS.warning }]}>
            {geocodedCount}/{locations.length}
          </Text>
          <Text style={styles.summaryLabel}>Geocoded</Text>
        </View>
      </View>

      <FlatList
        data={locations}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.optimizeBtn, (loading || locations.length === 0) && styles.optimizeBtnDisabled]}
          onPress={handleOptimize}
          disabled={loading || locations.length === 0}
          activeOpacity={0.85}
        >
          <Text style={styles.optimizeBtnText}>
            {loading ? '⏳ Hesaplanıyor...' : `🗺️ ${geocodedCount} Konumu Optimize Et`}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, gap: 14 },
  backBtn: {},
  backText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff' },
  headerSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  summaryRow: { backgroundColor: COLORS.surface, flexDirection: 'row', paddingVertical: 14, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontWeight: '800', color: COLORS.primary },
  summaryLabel: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  divider: { width: 1, backgroundColor: '#E0E0E0' },
  list: { padding: 12, paddingBottom: 100, gap: 10 },
  card: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'flex-start', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4 },
  cardLeft: { flex: 1, flexDirection: 'row', gap: 12 },
  colorDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  colorDotText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  cardInfo: { flex: 1 },
  cardAddress: { fontSize: 14, fontWeight: '600', color: COLORS.text, lineHeight: 20, marginBottom: 4 },
  cardLandmark: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 6 },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  countText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  warnBadge: { backgroundColor: '#FFF3E0', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  warnBadgeText: { fontSize: 11, color: COLORS.warning },
  removeBtn: { padding: 6, marginLeft: 4 },
  removeBtnText: { fontSize: 16, color: '#BDBDBD', fontWeight: '700' },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: '#F0F0F0', elevation: 8 },
  optimizeBtn: { backgroundColor: COLORS.primary, borderRadius: 14, padding: 17, alignItems: 'center', elevation: 4, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  optimizeBtnDisabled: { backgroundColor: '#BDBDBD', shadowOpacity: 0 },
  optimizeBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
