import { AppText } from '@/components/ui';
import { FIREBASE_SETUP_MESSAGE, missingFirebaseKeys } from '@/lib/firebase/config';

import { AuthScaffold } from './AuthScaffold';
import { FormBanner } from './FormBanner';

/**
 * Shown instead of a sign-in form when the Firebase credentials are missing.
 *
 * An empty form would look like it works and then fail on submit, so every auth
 * screen replaces itself with the exact variables that need filling in.
 */
export function FirebaseSetupNotice({ message }: { message?: string | null }) {
  const missingKeys = missingFirebaseKeys();

  return (
    <AuthScaffold
      title="Connect your library"
      subtitle="Folio needs a Firebase project before readers can sign in."
      banner={
        <FormBanner
          tone="info"
          title="Setup required"
          message={message ?? FIREBASE_SETUP_MESSAGE}
        />
      }
    >
      <AppText variant="bodySmall" tone="muted">
        Create a Firebase web app, then add these values to your local .env:
      </AppText>

      {missingKeys.length > 0 ? (
        missingKeys.map((key) => (
          <AppText key={key} variant="caption" tone="subtle">
            {key}
          </AppText>
        ))
      ) : (
        <AppText variant="caption" tone="subtle">
          Restart the dev server after adding credentials.
        </AppText>
      )}
    </AuthScaffold>
  );
}
