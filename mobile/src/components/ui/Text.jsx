import { Text as RNText } from 'react-native';

import { useTheme } from '../../theme';

/**
 * All text goes through this component so typography and colour stay consistent.
 * `variant` maps to the type scale, `tone` to a palette token.
 */
export function Text({ variant = 'body', tone = 'ink', align, style, children, ...rest }) {
  const { type, colors } = useTheme();

  return (
    <RNText
      style={[
        type[variant] ?? type.body,
        { color: colors[tone] ?? tone },
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
