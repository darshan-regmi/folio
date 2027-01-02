import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, RoundButton } from '@/components/ui';
import { useProfile } from '@/features/profile/api';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** Who is reading, and the way to search. */
export function TopBar() {
  const router = useRouter();
  const profile = useProfile();
  const name = profile.data?.displayName || profile.data?.username || 'Reader';

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open your profile"
        onPress={() => router.push('/profile')}
        style={styles.who}
      >
        <Avatar username={profile.data?.username ?? ''} size={36} />
        <AppText variant="body" numberOfLines={1} style={styles.text}>
          {greeting(new Date().getHours())}, {name}!
        </AppText>
      </Pressable>
      <RoundButton
        label="Search your books"
        symbol={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
        onPress={() => router.push('/search')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  text: { flex: 1 },
});
