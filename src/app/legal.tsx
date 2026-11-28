import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Screen, useNightStatus } from '@/components/screen';
import { Night } from '@/constants/night';
import { LICENSE_GROUPS, OPEN_SOURCE, countProjects, type LicenseGroupId } from '@/data/licenses';
import { en, type SettingsCopy } from '@/i18n/messages';
import { fill } from '@/i18n/translate';
import { getCatalogId, useCopy } from '@/lib/settings-copy';

type Item = { icon?: IconName; title: string; body: string };
type Hero = { icon: IconName; title: string; body: string };
type Page =
  | { kind: 'plain'; title: string; body: string }
  | { kind: 'list'; title: string; hero: Hero; items: Item[]; numbered: boolean; footer: string; footerIcon?: IconName; sample: string }
  | { kind: 'licenses'; title: string; hero: Hero; note: string; sample: string };

export default function LegalScreen() {
  useNightStatus();
  const insets = useSafeAreaInsets();
  const text = useCopy();
  const params = useLocalSearchParams<{ doc?: string }>();
  const doc = typeof params.doc === 'string' ? params.doc : 'privacy';
  const page = pageFor(doc, text);
  const sample = page.kind === 'plain' ? page.body : page.sample;
  const english = pageFor(doc, en);
  const englishSample = english.kind === 'plain' ? english.body : english.sample;
  const showingEnglish = getCatalogId() !== 'en' && sample === englishSample;

  return (
    <Screen tone="night">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 36,
          paddingHorizontal: 16,
        }}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={text.close} onPress={() => router.back()} style={styles.back}>
            <Icon name="back" size={18} color={Night.text} />
          </Pressable>
          <Text style={styles.title} numberOfLines={2}>
            {page.title}
          </Text>
          <View style={styles.backSpacer} />
        </View>

        {showingEnglish ? <Text style={styles.note}>{text.legalEnglishNote}</Text> : null}

        {page.kind === 'plain' ? (
          <View style={styles.card}>
            <Text style={styles.plainBody}>{page.body}</Text>
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <View style={styles.heroGlow}>
                <View style={styles.heroBadge}>
                  <Icon name={page.hero.icon} size={30} color="#FFFFFF" />
                </View>
              </View>
              <Text style={styles.heroTitle}>{page.hero.title}</Text>
              <Text style={styles.heroBody}>{page.hero.body}</Text>
              {page.kind === 'licenses' ? (
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{fill(text.licensesCount, { count: countProjects() })}</Text>
                </View>
              ) : null}
            </View>

            {page.kind === 'list' ? (
              <>
                <View style={[styles.card, styles.cardGap]}>
                  {page.items.map((item, index) => (
                    <View key={item.title}>
                      <View style={styles.item}>
                        {page.numbered ? (
                          <View style={styles.badge}>
                            <Text style={styles.number}>{index + 1}</Text>
                          </View>
                        ) : item.icon ? (
                          <View style={styles.badge}>
                            <Icon name={item.icon} size={18} color={Night.accent} />
                          </View>
                        ) : null}
                        <View style={styles.itemCopy}>
                          <Text style={styles.itemTitle}>{item.title}</Text>
                          <Text style={styles.itemBody}>{item.body}</Text>
                        </View>
                      </View>
                      {index === page.items.length - 1 ? null : <View style={styles.line} />}
                    </View>
                  ))}
                </View>
                <View style={styles.footer}>
                  {page.footerIcon ? <Icon name={page.footerIcon} size={18} color={Night.accent} /> : null}
                  <Text style={[styles.footerText, page.footerIcon ? styles.footerLeft : null]}>{page.footer}</Text>
                </View>
              </>
            ) : (
              <>
                {LICENSE_GROUPS.map((id) => (
                  <View key={id}>
                    <Text style={styles.section}>{groupTitle(id, text)}</Text>
                    <View style={styles.card}>
                      {OPEN_SOURCE[id].map((project, index) => (
                        <View key={project.name}>
                          <Pressable
                            accessibilityRole="link"
                            accessibilityLabel={`${project.name}, ${project.license}`}
                            onPress={() => void Linking.openURL(`https://www.npmjs.com/package/${project.name}`).catch(() => undefined)}
                            style={({ pressed }) => [styles.project, pressed && styles.pressed]}>
                            <Text style={styles.projectName} numberOfLines={1}>
                              {project.name}
                            </Text>
                            <View style={styles.license}>
                              <Text style={styles.licenseText}>{project.license}</Text>
                            </View>
                            <Icon name="arrow" size={14} color={Night.faint} />
                          </Pressable>
                          {index === OPEN_SOURCE[id].length - 1 ? null : <View style={styles.line} />}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
                <Text style={[styles.footerText, styles.licensesNote]}>{page.note}</Text>
              </>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function groupTitle(id: LicenseGroupId, text: SettingsCopy) {
  if (id === 'framework') return text.licensesGroupFramework;
  if (id === 'device') return text.licensesGroupDevice;
  return text.licensesGroupData;
}

function pageFor(doc: string, text: SettingsCopy): Page {
  if (doc === 'terms') {
    return {
      kind: 'list',
      title: text.termsOfService,
      hero: { icon: 'doc', title: text.termsHeroTitle, body: text.termsHeroBody },
      numbered: true,
      items: [
        { title: text.termsPersonalTitle, body: text.termsPersonalBody },
        { title: text.termsBackupTitle, body: text.termsBackupBody },
        { title: text.termsAsIsTitle, body: text.termsAsIsBody },
        { title: text.termsSharingTitle, body: text.termsSharingBody },
        { title: text.termsReviewsTitle, body: text.termsReviewsBody },
        { title: text.termsChangesTitle, body: text.termsChangesBody },
      ],
      footer: text.termsFooter,
      sample: text.termsPersonalBody,
    };
  }
  if (doc === 'security') {
    return {
      kind: 'list',
      title: text.securityPolicy,
      hero: { icon: 'shield', title: text.securityHeroTitle, body: text.securityHeroBody },
      numbered: false,
      items: [
        { icon: 'storage', title: text.securityLocalTitle, body: text.securityLocalBody },
        { icon: 'lock', title: text.securityLockTitle, body: text.securityLockBody },
        { icon: 'shield', title: text.securityPermTitle, body: text.securityPermBody },
        { icon: 'calendar', title: text.securityCalendarTitle, body: text.securityCalendarBody },
        { icon: 'eyeOff', title: text.securityHideTitle, body: text.securityHideBody },
        { icon: 'share', title: text.securityShareTitle, body: text.securityShareBody },
        { icon: 'trash', title: text.securityDeleteTitle, body: text.securityDeleteBody },
      ],
      footer: text.securityReport,
      footerIcon: 'info',
      sample: text.securityLocalBody,
    };
  }
  if (doc === 'licenses') {
    return {
      kind: 'licenses',
      title: text.acknowledgments,
      hero: { icon: 'globe', title: text.licensesHeroTitle, body: text.licensesIntro },
      note: text.licensesNote,
      sample: text.licensesNote,
    };
  }
  if (doc === 'website') return { kind: 'plain', title: text.visitSite, body: text.websiteBody };
  if (doc === 'hiring') return { kind: 'plain', title: text.weAreHiring, body: text.hiringBody };
  return { kind: 'plain', title: text.privacyPolicy, body: text.privacyBody };
}

const styles = StyleSheet.create({
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3A3A3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSpacer: {
    width: 36,
    height: 36,
  },
  title: {
    flex: 1,
    color: Night.text,
    fontSize: 17,
    fontWeight: 700,
    textAlign: 'center',
  },
  note: {
    marginTop: 18,
    color: Night.muted,
    fontSize: 14,
    fontWeight: 600,
    textAlign: 'center',
  },
  hero: {
    marginTop: 20,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  heroGlow: {
    padding: 8,
    borderRadius: 44,
    backgroundColor: Night.accentSoft,
  },
  heroBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Night.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    marginTop: 16,
    color: Night.text,
    fontSize: 28,
    fontWeight: 800,
    textAlign: 'center',
  },
  heroBody: {
    marginTop: 8,
    color: Night.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  pill: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Night.row,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Night.line,
  },
  pillText: {
    color: Night.text,
    fontSize: 13,
    fontWeight: 600,
  },
  card: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: Night.row,
    overflow: 'hidden',
  },
  cardGap: {
    marginTop: 26,
  },
  plainBody: {
    padding: 16,
    color: Night.text,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
  },
  item: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  itemCopy: {
    flex: 1,
    gap: 4,
  },
  itemTitle: {
    color: Night.text,
    fontSize: 16,
    fontWeight: 700,
  },
  itemBody: {
    color: Night.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Night.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    color: Night.accent,
    fontSize: 15,
    fontWeight: 800,
  },
  line: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    backgroundColor: '#3A3A3A',
  },
  footer: {
    marginTop: 18,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  footerText: {
    flex: 1,
    color: Night.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  footerLeft: {
    marginLeft: 10,
    textAlign: 'left',
  },
  section: {
    marginTop: 28,
    marginLeft: 4,
    color: Night.muted,
    fontSize: 13,
    fontWeight: 700,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  project: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  projectName: {
    flex: 1,
    color: Night.text,
    fontSize: 15,
    fontWeight: 600,
  },
  license: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Night.accentSoft,
  },
  licenseText: {
    color: Night.accent,
    fontSize: 12,
    fontWeight: 700,
  },
  licensesNote: {
    flex: 0,
    marginTop: 24,
    paddingHorizontal: 8,
  },
  pressed: {
    opacity: 0.72,
  },
});
