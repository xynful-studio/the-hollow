import { Image } from "expo-image";
import { FlatList, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ScreenTitle } from "@/components/hollow/ScreenTitle";
import { useColumns } from "@/lib/layout";
import { radius, space, useThemeColors } from "@/lib/theme";

/** A card the player owns, as the collection shows it. */
interface OwnedCard {
  id: string;
  name: string;
  artUrl: string | null;
}

// Owned cards come from the player's account; none are loaded until sign-in and the card set are in place.
const ownedCards: OwnedCard[] = [];

export default function CollectionScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width } = useColumns(150);

  return (
    <FlatList
      key={columns}
      className="flex-1 bg-background"
      data={ownedCards}
      keyExtractor={(card) => card.id}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: space.item } : undefined}
      contentContainerStyle={{
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.margin,
        paddingBottom: Platform.OS === "web" ? clearance : space.group,
        gap: space.item,
      }}
      ListHeaderComponent={
        <View style={{ marginBottom: space.stack }}>
          <ScreenTitle>Collection</ScreenTitle>
        </View>
      }
      ListEmptyComponent={
        <Text style={{ fontSize: 17, lineHeight: 24, color: c.mutedForeground, marginTop: space.stack }}>
          Cards you own will gather here.
        </Text>
      }
      renderItem={({ item }) => (
        <View style={{ width, gap: space.stack }}>
          <View
            style={{
              width,
              aspectRatio: 5 / 7,
              borderRadius: radius.control,
              backgroundColor: c.card,
              overflow: "hidden",
            }}
          >
            {item.artUrl ? (
              <Image source={{ uri: item.artUrl }} contentFit="cover" transition={200} style={{ width: "100%", height: "100%" }} />
            ) : null}
          </View>
          <Text style={{ fontSize: 15, lineHeight: 20, color: c.foreground }}>{item.name}</Text>
        </View>
      )}
    />
  );
}
