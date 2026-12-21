import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { palette, radius, spacing } from '@/theme/tokens';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brandRow, compact && styles.brandRowCompact]}>
      <Image
        source={require('../../assets/icon-bg-removed.png')}
        style={compact ? styles.logoCompact : styles.logo}
        resizeMode="contain"
        accessible={false}
      />
      <View>
        <Text style={[styles.brandName, compact && styles.brandNameCompact]}>ECHO CLASS</Text>
        {!compact && <Text style={styles.brandTagline}>Smart classroom, clearer learning</Text>}
      </View>
    </View>
  );
}

interface AppButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}

export function AppButton({ label, onPress, loading, disabled, variant = 'primary' }: AppButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        inactive && styles.buttonDisabled,
        pressed && !inactive && styles.buttonPressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? palette.primary : palette.white} />
      ) : (
        <Text style={[styles.buttonText, variant === 'secondary' && styles.buttonTextSecondary]}>{label}</Text>
      )}
    </Pressable>
  );
}

interface FormFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function FormField({ label, error, style, ...props }: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label} aria-hidden>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#94A3B8"
        style={[styles.input, error && styles.inputError, style]}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: { alignItems: 'center', gap: spacing.md },
  brandRowCompact: { flexDirection: 'row', gap: spacing.sm },
  logo: { width: 72, height: 72 },
  logoCompact: { width: 40, height: 40 },
  brandName: { color: palette.text, fontSize: 24, fontWeight: '800', letterSpacing: 2 },
  brandNameCompact: { fontSize: 16 },
  brandTagline: { color: palette.textMuted, fontSize: 13, marginTop: 3, textAlign: 'center' },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonSecondary: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  buttonDanger: { backgroundColor: palette.error },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: palette.white, fontSize: 15, fontWeight: '700' },
  buttonTextSecondary: { color: palette.primary },
  field: { gap: 6 },
  label: { color: palette.text, fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    backgroundColor: palette.surface,
    color: palette.text,
    fontSize: 16,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: palette.error },
  fieldError: { color: palette.error, fontSize: 12 },
});

