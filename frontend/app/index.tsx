import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useApp } from '../src/store/AppContext';
import { colors } from '../src/theme';

export default function Index() {
  const { ready, onboardingComplete } = useApp();
  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.terracotta} />
      </View>
    );
  }
  if (!onboardingComplete) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)/review" />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
