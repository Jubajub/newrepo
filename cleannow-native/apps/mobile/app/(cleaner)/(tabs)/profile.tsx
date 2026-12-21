import { View } from "react-native";
import { AccountScreen } from "../../../src/components/AccountScreen";
import { Txt } from "../../../src/components/ui";
import { useSession } from "../../../src/store/session";
import { makeStyles, radius, space } from "../../../src/theme";

export default function CleanerAccount() {
  const styles = useStyles();
  const bio = useSession((s) => s.user?.cleanerProfile?.bio);
  return (
    <AccountScreen>
      {bio ? (
        <View style={styles.bio}>
          <Txt variant="smallStrong" color="muted">Ce que voient les clients</Txt>
          <Txt>{bio}</Txt>
        </View>
      ) : null}
    </AccountScreen>
  );
}

const useStyles = makeStyles((c) => ({
  bio: { gap: 4, padding: space.lg, borderRadius: radius.md, backgroundColor: c.sunken },
}));
