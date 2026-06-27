import { Platform } from 'react-native';

const PUBLIC_API_BASE_URL = 'http://103.198.138.236:3030';
const ANDROID_DEBUG_API_BASE_URL = 'http://127.0.0.1:3000';

export const API_BASE_URL =
  __DEV__ && Platform.OS === 'android' ? ANDROID_DEBUG_API_BASE_URL : PUBLIC_API_BASE_URL;
