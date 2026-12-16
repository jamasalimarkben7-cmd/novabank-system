import { NavigationContainer } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { StatusBar } from 'react-native';
import { setAuthToken } from './src/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppNavigator from './src/navigation/AppNavigator';
import { initial } from './src/navigation/AppNavigator';

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const bootstrap = async () => {
      const token = await AsyncStorage.getItem('@bank:token');
      if (token) {
        await setAuthToken(token);
        setAuthed(true);
      }
      setReady(true);
    };
    bootstrap();
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f7fa" />
      <AppNavigator initialRouteName={authed ? 'Dashboard' : initial} />
    </NavigationContainer>
  );
}
