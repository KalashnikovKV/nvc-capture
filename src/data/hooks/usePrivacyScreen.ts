import { useEffect, useState } from 'react';

import { acceptedTermsVersion } from '../captureTerms';

/** The Privacy screen: which version of the capture terms this phone accepted. */
export function usePrivacyScreen() {
  const [acceptedVersion, setAcceptedVersion] = useState<string | null>(null);

  useEffect(() => {
    void acceptedTermsVersion().then(setAcceptedVersion);
  }, []);

  return { acceptedVersion };
}
