import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PendingProfile {
  username: string;
  displayName: string;
}

const key = (uid: string) => `folio.pending-profile.${uid}`;

export async function savePendingProfile(uid: string, profile: PendingProfile): Promise<void> {
  await AsyncStorage.setItem(key(uid), JSON.stringify(profile));
}

export async function readPendingProfile(uid: string): Promise<PendingProfile | null> {
  const value = await AsyncStorage.getItem(key(uid));
  return value ? (JSON.parse(value) as PendingProfile) : null;
}

export async function clearPendingProfile(uid: string): Promise<void> {
  await AsyncStorage.removeItem(key(uid));
}
