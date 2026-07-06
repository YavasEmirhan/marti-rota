import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from './src/screens/HomeScreen';
import AnalyzingScreen from './src/screens/AnalyzingScreen';
import LocationsScreen from './src/screens/LocationsScreen';
import RouteScreen from './src/screens/RouteScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        initialRouteName="Home"
      >
        <Stack.Screen name="Home" component={HomeScreen as any} />
        <Stack.Screen name="Settings" component={SettingsScreen as any} />
        <Stack.Screen name="Analyzing" component={AnalyzingScreen as any} />
        <Stack.Screen name="Locations" component={LocationsScreen as any} />
        <Stack.Screen name="Route" component={RouteScreen as any} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
