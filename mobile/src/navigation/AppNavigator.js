import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import AuthScreen from '../screens/AuthScreen';
import DashboardScreen from '../screens/DashboardScreen';
import KycScreen from '../screens/KycScreen';
import SettingsScreen from '../screens/SettingsScreen';
import TransferScreen from '../screens/TransferScreen';

const Stack = createNativeStackNavigator();
const initial = 'Auth';

export default function AppNavigator({ initialRouteName }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName || initial}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Group screenOptions={{ presentation: 'modal' }}>
        <Stack.Screen name="Auth" component={AuthScreen} />
      </Stack.Group>

      <Stack.Group>
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="Kyc" component={KycScreen} />
        <Stack.Screen name="Transfer" component={TransferScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Group>
    </Stack.Navigator>
  );
}

export { initial };
