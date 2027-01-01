import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { TmdbLogo } from '@/components/TmdbLogo';
import { colors, space } from '@/theme';

function openPage(url: string) {
  Linking.openURL(url).catch(() => Alert.alert('Could not open the page', 'Visit ' + url + ' in a browser.'));
}

export function AppInfo() {
  return (
    <View style={styles.section}>
      <View style={styles.links}>
        <Pressable accessibilityRole="link" style={styles.target} onPress={() => openPage('https://wigg.app/privacy.html')}>
          <Text style={styles.link}>Privacy policy</Text>
        </Pressable>
        <Pressable accessibilityRole="link" style={styles.target} onPress={() => openPage('https://wigg.app/support.html')}>
          <Text style={styles.link}>Help and support</Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Credits</Text>
      <Pressable accessibilityRole="link" accessibilityLabel="TMDB" style={styles.target}
        onPress={() => openPage('https://www.themoviedb.org')}>
        <TmdbLogo />
      </Pressable>
      <Text style={styles.credit}>This product uses the TMDB API but is not endorsed or certified by TMDB.</Text>
      <Text style={styles.credit}>Game data from IGDB. Book data from Open Library.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.ink, paddingTop: space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  target: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { color: colors.yellow, fontSize: 15, fontWeight: '600' },
  heading: { color: colors.ink, fontSize: 17, fontWeight: '600', marginTop: space.sm },
  credit: { color: colors.ink, opacity: 0.8, fontSize: 14, lineHeight: 20 },
});
