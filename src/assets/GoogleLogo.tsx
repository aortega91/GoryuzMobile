import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface GoogleLogoProps {
  size?: number;
}

/**
 * Google's multicolour "G", as Google's sign-in branding requires. The paths
 * are the ones zena's login uses (LoginScreen.tsx `GoogleIcon`). Brand
 * colours are fixed on purpose, so they don't come from the theme.
 */
function GoogleLogo({ size = 18 }: GoogleLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Path
        fill="#4285F4"
        d="M17.6 9.2c0-.6-.05-1.2-.15-1.8H9v3.4h4.8c-.2 1.1-.85 2.1-1.8 2.7v2.3h2.9c1.7-1.55 2.7-3.85 2.7-6.6z"
      />
      <Path
        fill="#34A853"
        d="M9 18c2.4 0 4.45-.8 5.9-2.15l-2.9-2.3c-.8.55-1.85.85-3 .85-2.3 0-4.25-1.55-4.95-3.65H1.05v2.35C2.5 16.05 5.5 18 9 18z"
      />
      <Path
        fill="#FBBC05"
        d="M4.05 10.75A5.4 5.4 0 013.75 9c0-.6.1-1.2.3-1.75V4.9H1.05A9 9 0 000 9c0 1.45.35 2.8 1.05 4.1l3-2.35z"
      />
      <Path
        fill="#EA4335"
        d="M9 3.6c1.3 0 2.5.45 3.4 1.3l2.55-2.55C13.45.9 11.4 0 9 0 5.5 0 2.5 1.95 1.05 4.9l3 2.35C4.75 5.15 6.7 3.6 9 3.6z"
      />
    </Svg>
  );
}

export default GoogleLogo;
