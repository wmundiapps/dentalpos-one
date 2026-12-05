import React from 'react';
import { Text } from 'react-native';
import { LEGAL_FOOTER, useTheme } from './theme';

export function LegalFooter() {
  const t = useTheme();
  return <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center', padding: 12 }}>{LEGAL_FOOTER}</Text>;
}
