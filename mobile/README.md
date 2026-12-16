# NovaBank - Mobile Client

React Native (Expo) mobile application for NovaBank Digital Banking.

## Tech Stack
- Expo SDK 58 (React Native)
- JavaScript
- React Navigation (stack)
- Axios (HTTP client)
- @react-native-async-storage/async-storage (secure local storage)

## Configuration
Edit `mobile/src/config/api.js` to set `API_BASE_URL`:
- Android Emulator: `http://10.0.2.2:4000/api`
- iOS Simulator / Web: `http://localhost:4000/api`
- Physical device (LAN): `http://<YOUR_COMPUTER_IP>:4000/api`

## Screens
1. **Auth** (Login & Register) — `POST /api/auth/register`, `POST /api/auth/login`
2. **Dashboard** — balance, account number, KYC badge, quick actions, recent transactions
3. **KYC (Didit)** — start Didit session, sandbox simulate approval
4. **Transfer** — Cash-In (Xendit checkout) and Send Money (atomic transfer)

## Run
```bash
npm install
npx expo start
# or
npm run web
```

## Backend
Requires the Express backend running on `http://localhost:4000` (see `../backend`).
