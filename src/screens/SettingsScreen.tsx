import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, Alert, StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../constants';

const API_KEYS_STORAGE = 'marti_api_keys';

export default function SettingsScreen({ navigation }: any) {
  const [claudeKey, setClaudeKey] = useState('');
  const [mapsKey, setMapsKey] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(API_KEYS_STORAGE).then((v) => {
      if (v) {
        const { claude, maps } = JSON.parse(v);
        setClaudeKey(claude ?? '');
        setMapsKey(maps ?? '');
      }
    });
  }, []);

  async function save() {
    if (!claudeKey.trim() || !mapsKey.trim()) {
      Alert.alert('Hata', 'Her iki API anahtarını da girin.');
      return;
    }
    await AsyncStorage.setItem(
      API_KEYS_STORAGE,
      JSON.stringify({ claude: claudeKey.trim(), maps: mapsKey.trim() })
    );
    setSaved(true);
    setTimeout(() => { setSaved(false); navigation.goBack(); }, 1200);
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Geri</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>API Anahtarları</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>🔑 API Anahtarları Neden Gerekli?</Text>
          <Text style={styles.infoText}>
            • <Text style={{ fontWeight: '700' }}>Claude API</Text>: Haritadaki scooter pinlerini tespit eder{'\n'}
            • <Text style={{ fontWeight: '700' }}>Google Maps API</Text>: Adresleri koordinata çevirir ve rotayı hesaplar
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Claude API Key</Text>
          <Text style={styles.hint}>anthropic.com → API Keys</Text>
          <TextInput
            style={styles.input}
            value={claudeKey}
            onChangeText={setClaudeKey}
            placeholder="sk-ant-..."
            placeholderTextColor="#BDBDBD"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Google Maps API Key</Text>
          <Text style={styles.hint}>console.cloud.google.com → APIs & Services → Credentials</Text>
          <Text style={styles.hintSmall}>
            Aktif edilmesi gereken API'ler:{'\n'}
            • Maps SDK for Android{'\n'}
            • Geocoding API{'\n'}
            • Directions API
          </Text>
          <TextInput
            style={styles.input}
            value={mapsKey}
            onChangeText={setMapsKey}
            placeholder="AIza..."
            placeholderTextColor="#BDBDBD"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity style={[styles.saveBtn, saved && styles.saveBtnSuccess]} onPress={save}>
          <Text style={styles.saveBtnText}>{saved ? '✅ Kaydedildi!' : 'Kaydet'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16 },
  backBtn: { marginRight: 12 },
  backText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  content: { padding: 16, paddingBottom: 40 },
  infoCard: { backgroundColor: '#E8F5E9', borderRadius: 12, padding: 14, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: COLORS.primary },
  infoTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primaryDark, marginBottom: 6 },
  infoText: { fontSize: 13, color: COLORS.text, lineHeight: 20 },
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3 },
  label: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 2 },
  hint: { fontSize: 12, color: COLORS.primary, marginBottom: 4, fontWeight: '600' },
  hintSmall: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 8, lineHeight: 18 },
  input: { backgroundColor: COLORS.background, borderRadius: 8, padding: 12, fontSize: 14, color: COLORS.text, borderWidth: 1, borderColor: '#E0E0E0', fontFamily: 'monospace' },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8, elevation: 3, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6 },
  saveBtnSuccess: { backgroundColor: '#388E3C' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
