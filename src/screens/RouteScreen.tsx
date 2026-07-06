import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
  StatusBar, Linking, Alert, ScrollView, Platform,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { OptimizedRoute, RootStackParamList } from '../types';
import { COLORS, PIN_COLORS } from '../constants';
import { formatDistance, formatDuration, buildGoogleMapsUrl } from '../services/mapsService';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Route'>;
  route: RouteProp<RootStackParamList, 'Route'>;
};

export default function RouteScreen({ navigation, route }: Props) {
  const { route: optimizedRoute, startLocation } = route.params;
  const { orderedLocations, totalDistanceMeters, totalDurationSeconds, polylinePoints, legs } = optimizedRoute;
  const mapRef = useRef<MapView>(null);
  const [showList, setShowList] = useState(false);

  function fitMap() {
    const coords = [
      { latitude: startLocation.lat, longitude: startLocation.lng },
      ...orderedLocations
        .filter((l) => l.lat != null)
        .map((l) => ({ latitude: l.lat!, longitude: l.lng! })),
    ];
    mapRef.current?.fitToCoordinates(coords, {
      edgePadding: { top: 80, right: 60, bottom: 300, left: 60 },
      animated: true,
    });
  }

  async function openNavigation() {
    const url = buildGoogleMapsUrl(startLocation.lat, startLocation.lng, orderedLocations);
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      Linking.openURL(url);
    } else {
      Alert.alert('Hata', 'Google Maps açılamadı.');
    }
  }

  const polylineCoords = polylinePoints.map((p) => ({ latitude: p.lat, longitude: p.lng }));

  // Map center
  const centerLat = orderedLocations.reduce((s, l) => s + (l.lat ?? startLocation.lat), startLocation.lat) / (orderedLocations.length + 1);
  const centerLng = orderedLocations.reduce((s, l) => s + (l.lng ?? startLocation.lng), startLocation.lng) / (orderedLocations.length + 1);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={{
          latitude: centerLat,
          longitude: centerLng,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        onMapReady={fitMap}
      >
        {/* Starting point */}
        <Marker
          coordinate={{ latitude: startLocation.lat, longitude: startLocation.lng }}
          title="Başlangıç Konumum"
          pinColor="green"
        />

        {/* Task locations */}
        {orderedLocations.map((loc, index) =>
          loc.lat != null ? (
            <Marker
              key={loc.id}
              coordinate={{ latitude: loc.lat, longitude: loc.lng! }}
              title={`${index + 1}. Durak`}
              description={loc.address}
            >
              <View style={[styles.markerContainer, { backgroundColor: PIN_COLORS[loc.color] ?? COLORS.primary }]}>
                <Text style={styles.markerText}>{index + 1}</Text>
              </View>
            </Marker>
          ) : null
        )}

        {/* Route line (if Google Directions is available) */}
        {polylineCoords.length > 0 && (
          <Polyline
            coordinates={polylineCoords}
            strokeColor={COLORS.primary}
            strokeWidth={4}
          />
        )}

        {/* Straight lines if no polyline */}
        {polylineCoords.length === 0 && (
          <Polyline
            coordinates={[
              { latitude: startLocation.lat, longitude: startLocation.lng },
              ...orderedLocations
                .filter((l) => l.lat != null)
                .map((l) => ({ latitude: l.lat!, longitude: l.lng! })),
            ]}
            strokeColor={COLORS.primary}
            strokeWidth={3}
            lineDashPattern={[8, 4]}
          />
        )}
      </MapView>

      {/* Back button */}
      <TouchableOpacity style={styles.backFab} onPress={() => navigation.goBack()}>
        <Text style={styles.backFabText}>←</Text>
      </TouchableOpacity>

      {/* Bottom panel */}
      <View style={styles.bottomSheet}>
        {/* Summary row */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{orderedLocations.length}</Text>
            <Text style={styles.summaryLabel}>Durak</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{formatDistance(totalDistanceMeters)}</Text>
            <Text style={styles.summaryLabel}>Mesafe</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{formatDuration(totalDurationSeconds)}</Text>
            <Text style={styles.summaryLabel}>Süre</Text>
          </View>
        </View>

        {/* Stop list toggle */}
        <TouchableOpacity style={styles.listToggle} onPress={() => setShowList((v) => !v)}>
          <Text style={styles.listToggleText}>{showList ? '▼ Sırayı Gizle' : '▶ Durak Sırasını Gör'}</Text>
        </TouchableOpacity>

        {showList && (
          <ScrollView style={styles.stopList} showsVerticalScrollIndicator={false}>
            {orderedLocations.map((loc, index) => {
              const leg = legs[index];
              return (
                <View key={loc.id} style={styles.stopRow}>
                  <View style={[styles.stopNum, { backgroundColor: PIN_COLORS[loc.color] ?? COLORS.primary }]}>
                    <Text style={styles.stopNumText}>{index + 1}</Text>
                  </View>
                  <View style={styles.stopInfo}>
                    <Text style={styles.stopAddress} numberOfLines={1}>{loc.address}</Text>
                    <Text style={styles.stopMeta}>
                      {formatDistance(leg?.distanceMeters ?? 0)} · {loc.count} scooter
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* Navigation button */}
        <TouchableOpacity style={styles.navBtn} onPress={openNavigation} activeOpacity={0.85}>
          <Text style={styles.navBtnText}>🗺️ Google Maps'te Navigasyonu Başlat</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  map: { flex: 1 },
  backFab: {
    position: 'absolute', top: 50, left: 16,
    backgroundColor: '#fff', width: 40, height: 40,
    borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4,
  },
  backFabText: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  markerContainer: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
    elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 2,
  },
  markerText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  bottomSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8,
    elevation: 16, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 12,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  summaryItem: { alignItems: 'center' },
  summaryValue: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  summaryLabel: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: '#EEEEEE' },
  listToggle: { alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F5F5F5' },
  listToggleText: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
  stopList: { maxHeight: 200, marginBottom: 8 },
  stopRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F5F5F5', gap: 10 },
  stopNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  stopNumText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  stopInfo: { flex: 1 },
  stopAddress: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  stopMeta: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  navBtn: {
    backgroundColor: COLORS.primary, borderRadius: 14, padding: 16,
    alignItems: 'center', marginTop: 8, marginBottom: Platform.OS === 'ios' ? 12 : 4,
    elevation: 4, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
  },
  navBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
