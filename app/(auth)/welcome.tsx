import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen } from '@/components/ui';
import { CoverDeck } from '@/components/welcome/CoverDeck';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <Screen scroll bottomInset contentContainerStyle={styles.page}>
      <CoverDeck />
      <View style={styles.text}>
        <AppText variant="display">Every book you own, on one shelf.</AppText>
        <AppText variant="body" tone="muted">
          Add your books, keep your place in what you are reading, and arrange shelves your way.
        </AppText>
        <Button label="Get started" fullWidth onPress={() => router.push('/sign-up')} />
        <Button label="Sign in" variant="ghost" fullWidth onPress={() => router.push('/sign-in')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'space-between', gap: 40 },
  text: { width: '100%', maxWidth: 430, alignSelf: 'center', gap: 12 },
});
