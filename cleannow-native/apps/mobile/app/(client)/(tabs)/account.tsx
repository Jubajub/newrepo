import { router } from "expo-router";
import { View } from "react-native";
import { AccountScreen, PersonLink } from "../../../src/components/AccountScreen";
import { Rating, Txt } from "../../../src/components/ui";
import { useFavorites } from "../../../src/hooks/queries";

export default function ClientAccount() {
  const favorites = useFavorites().data ?? [];
  return (
    <AccountScreen>
      <View>
        <Txt variant="heading">Prestataires favoris</Txt>
        {favorites.length === 0 ? (
          <Txt color="muted">Touchez le cœur sur la fiche d'un prestataire pour le retrouver ici et le choisir en priorité.</Txt>
        ) : (
          favorites.map((c) => (
            <PersonLink key={c.userId} name={c.fullName} detail={<Rating average={c.ratingAvg} count={c.ratingCount} />} onPress={() => router.push(`/cleaner/${c.userId}`)} />
          ))
        )}
      </View>
    </AccountScreen>
  );
}
