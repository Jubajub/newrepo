import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { Reviews } from "../../../src/components/booking/Reviews";
import { Avatar, Button, Failure, Footer, Header, IconButton, PersonName, Rating, Screen, Skeleton, Tag, Txt } from "../../../src/components/ui";
import { Heart } from "../../../src/components/ui/icons";
import { useCleaner, useToggleFavorite } from "../../../src/hooks/queries";
import { firstName, plural } from "../../../src/lib/format";
import { useOrderDraft } from "../../../src/store/orderDraft";
import { makeStyles, space } from "../../../src/theme";

export default function CleanerScreen() {
  const styles = useStyles();
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const query = useCleaner(id);
  const toggleFavorite = useToggleFavorite(id);
  const cleaner = query.data;

  if (!cleaner) {
    return (
      <Screen>
        <Header title="Prestataire" backTo="/order" />
        <View style={styles.content}>{query.isError ? <Failure error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton />}</View>
      </Screen>
    );
  }

  const { fullName, isFavorite, isAvailable } = cleaner;
  const choose = () => {
    // Hors ligne, seule une réservation planifiée est possible avec ce prestataire.
    useOrderDraft.getState().update({ preferred: { id, name: fullName }, ...(isAvailable ? {} : { later: true }) });
    router.navigate("/order");
  };

  return (
    <Screen>
      <Header
        title="Prestataire"
        backTo="/order"
        right={
          <IconButton
            icon={Heart}
            label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            color={isFavorite ? "danger" : "ink"}
            filled={isFavorite}
            onPress={() => toggleFavorite.mutate(!isFavorite)}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identity}>
          <Avatar name={fullName} size={76} />
          <View style={styles.flex}>
            <PersonName name={fullName} verified={cleaner.verified} />
            <Rating average={cleaner.ratingAvg} count={cleaner.ratingCount} />
            <Txt variant="small" color="muted">{plural(cleaner.completedJobsCount, "ménage terminé", "ménages terminés")}</Txt>
          </View>
          <Tag label={isAvailable ? "En ligne" : "Hors ligne"} tone={isAvailable ? "ok" : "neutral"} />
        </View>
        {cleaner.bio ? <Txt>{cleaner.bio}</Txt> : null}
        <Txt variant="heading">Avis récents</Txt>
        <Reviews reviews={cleaner.reviews} />
      </ScrollView>
      <Footer>
        <Button title={`Réserver avec ${firstName(fullName)}`} onPress={choose} />
      </Footer>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1, gap: 2 },
  content: { padding: space.lg, gap: space.lg },
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg },
}));
