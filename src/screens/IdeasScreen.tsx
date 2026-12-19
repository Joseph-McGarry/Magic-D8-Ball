import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Button, Card, IconButton, Row, Screen, SectionLabel, T, Toggle, type IconName } from "../components/ui";
import { allIdeas, computePool, useAppStore } from "../state/store";
import { CATEGORIES, categoryIcon } from "../data/categories";
import { useTheme } from "../theme/ThemeProvider";
import { fonts, palette, radii, space } from "../theme/palette";
import { withAlpha } from "../theme/themes";
import { haptic } from "../audio/haptics";

export default function IdeasScreen() {
  const theme = useTheme();
  const filters = useAppStore((s) => s.filters);
  const history = useAppStore((s) => s.history);
  const customIdeas = useAppStore((s) => s.customIdeas);
  const toggleCategory = useAppStore((s) => s.toggleCategory);
  const setAllCategories = useAppStore((s) => s.setAllCategories);
  const setIncludeCustomIdeas = useAppStore((s) => s.setIncludeCustomIdeas);
  const addCustomIdea = useAppStore((s) => s.addCustomIdea);
  const deleteCustomIdea = useAppStore((s) => s.deleteCustomIdea);
  const [draft, setDraft] = useState("");

  const all = useMemo(() => allIdeas(customIdeas), [customIdeas]);
  const pool = useMemo(() => computePool(all, filters, history), [all, filters, history]);
  const perCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of pool) counts[i.category] = (counts[i.category] ?? 0) + 1;
    return counts;
  }, [pool]);
  const enabledCount = CATEGORIES.filter((c) => filters.categoriesEnabled[c]).length;

  const submit = () => {
    if (!draft.trim()) return;
    addCustomIdea(draft);
    setDraft("");
    haptic.success();
  };

  return (
    <Screen title="Idea pool" subtitle="Choose what the ball can say.">
      <Card glow style={styles.hero}>
        <View>
          <T variant="label">In the ball right now</T>
          <T style={styles.count} testID="pool-count">
            {pool.length}
          </T>
          <T variant="caption">ideas floating in the liquid</T>
        </View>
        <Ionicons name="water" size={56} color={withAlpha(theme.glow, 0.35)} />
      </Card>

      <SectionLabel
        right={
          <Pressable accessibilityRole="button" onPress={() => setAllCategories(enabledCount < CATEGORIES.length)} hitSlop={8}>
            <T variant="label" style={{ color: theme.glow }}>
              {enabledCount < CATEGORIES.length ? "Select all" : "Clear all"}
            </T>
          </Pressable>
        }
      >
        {`Categories · ${enabledCount}/${CATEGORIES.length}`}
      </SectionLabel>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => {
          const on = !!filters.categoriesEnabled[c];
          return (
            <Pressable
              key={c}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={c}
              onPress={() => {
                haptic.tap();
                toggleCategory(c);
              }}
              style={({ pressed }) => [
                styles.tile,
                on && { borderColor: withAlpha(theme.glow, 0.6), backgroundColor: withAlpha(theme.glow, 0.12) },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
            >
              <Ionicons name={categoryIcon(c) as IconName} size={20} color={on ? theme.glow : palette.faint} />
              <T variant="heading" style={[styles.tileTitle, !on && { color: palette.faint }]} numberOfLines={2}>
                {c}
              </T>
              <T variant="caption">{on ? `${perCategory[c] ?? 0} ideas` : "Off"}</T>
            </Pressable>
          );
        })}
      </View>

      <SectionLabel>Your own ideas</SectionLabel>
      <Card>
        <Row
          icon="create"
          title="Include my ideas"
          subtitle={`${customIdeas.length} saved`}
          right={<Toggle label="Include my ideas" value={filters.includeCustomIdeas} onChange={setIncludeCustomIdeas} />}
          last
        />
        <View style={styles.addRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submit}
            returnKeyType="done"
            placeholder="Our idea: sunset picnic on the roof"
            placeholderTextColor={palette.faint}
            style={styles.input}
            accessibilityLabel="New idea"
          />
          <Button label="Add" icon="add" size="sm" onPress={submit} disabled={!draft.trim()} />
        </View>
        {customIdeas.map((ci, i) => (
          <Row
            key={ci.id}
            title={ci.title}
            last={i === customIdeas.length - 1}
            right={<IconButton icon="close" label={`Delete ${ci.title}`} onPress={() => deleteCustomIdea(ci.id)} size={34} />}
          />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  count: { fontFamily: fonts.bold, fontSize: 56, lineHeight: 62, color: palette.text, letterSpacing: -2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "48.5%",
    minHeight: 104,
    padding: space.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.glass,
    justifyContent: "space-between",
  },
  tileTitle: { fontSize: 15, marginTop: space.sm },
  addRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: space.md, marginBottom: space.sm },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.hairline,
    backgroundColor: "rgba(228,228,252,0.05)",
    color: palette.text,
    paddingHorizontal: space.lg,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
