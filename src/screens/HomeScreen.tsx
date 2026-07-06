import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  SafeAreaView, StatusBar, Image, ScrollView, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { COLORS } from '../constants';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Home'>;
};

export default function HomeScreen({ navigation }: Props) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [locationText, setLocationText] = useState('Konum alınıyor...');
  const [loadingLocation, setLoadingLocation] = useState(true);

  useEffect(() => {
    requestLocationPermission();
  }, []);

  async function requestLocationPermission() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const [address] = await Location.reverseGeocodeAsync(loc.coords);
        if (address) {
          const parts = [address.street, address.district, address.city].filter(Boolean);
          setLocationText(parts.join(', '));
        } else {
          setLocationText(`${loc.coords.latitude.toFixed(4)}, ${loc.coords.longitude.toFixed(4)}`);
        }
      } else {
        setLocationText('Konum izni verilmedi');
      }
    } catch {
      setLocationText('Konum alınamadı');
    } finally {
      setLoadingLocation(false);
    }
  }

  async function pickImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('İzin Gerekli', 'Galeriye erişim izni gerekiyor.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  }

  async function takePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('İzin Gerekli', 'Kamera erişim izni gerekiyor.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 1,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  }

  function handleAnalyze() {
    if (!selectedImage) {
      Alert.alert('Görüntü Seç', 'Lütfen önce bir ekran görüntüsü seçin.');
      return;
    }
    navigation.navigate('Analyzing', { imageUri: selectedImage });
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🛵 Martı Rota</Text>
        <Text style={styles.headerSubtitle}>Görev rotanızı optimize edin</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Location */}
        <View style={styles.locationCard}>
          <Text style={styles.locationLabel}>📍 Başlangıç Konumu</Text>
          {loadingLocation ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Text style={styles.locationText}>{locationText}</Text>
          )}
        </View>

        {/* Image picker */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Martı Ekran Görüntüsü</Text>
          <Text style={styles.sectionSubtitle}>
            Martı uygulamasındaki görev haritasının ekran görüntüsünü seçin
          </Text>

          {selectedImage ? (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: selectedImage }}
                style={styles.previewImage}
                resizeMode="contain"
              />
              <TouchableOpacity style={styles.changeImageBtn} onPress={pickImage}>
                <Text style={styles.changeImageText}>Değiştir</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.pickButton} onPress={pickImage}>
                <Text style={styles.pickButtonIcon}>🖼️</Text>
                <Text style={styles.pickButtonText}>Galeriden Seç</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pickButton} onPress={takePhoto}>
                <Text style={styles.pickButtonIcon}>📷</Text>
                <Text style={styles.pickButtonText}>Fotoğraf Çek</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Analyze button */}
        <TouchableOpacity
          style={[styles.analyzeButton, !selectedImage && styles.analyzeButtonDisabled]}
          onPress={handleAnalyze}
          activeOpacity={0.85}
        >
          <Text style={styles.analyzeButtonText}>🔍 Rotayı Optimize Et</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.primary,
    paddingVertical: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  headerSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  content: { padding: 16, paddingBottom: 40 },
  locationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  locationLabel: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4, fontWeight: '600' },
  locationText: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  sectionSubtitle: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 16 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  pickButton: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
  },
  pickButtonIcon: { fontSize: 28, marginBottom: 8 },
  pickButtonText: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  imageContainer: { alignItems: 'center' },
  previewImage: { width: '100%', height: 200, borderRadius: 12, marginBottom: 10 },
  changeImageBtn: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  changeImageText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  analyzeButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  analyzeButtonDisabled: { backgroundColor: '#BDBDBD', shadowOpacity: 0 },
  analyzeButtonText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
});
