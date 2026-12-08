import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/colors";
import { SPACING, RADIUS, CARD_SHADOW } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import ThemeSelector from "../../components/ThemeSelector";

const MENU_ITEMS = [
  { icon: "cube-outline", label: "Inventori", route: "AdminInventory" },
  { icon: "bar-chart-outline", label: "Laporan Penjualan", route: "AdminSalesReport" },
  { icon: "storefront-outline", label: "Cabang Toko", route: "AdminStores" },
  { icon: "star-outline", label: "Review", route: "AdminReviews" },
  { icon: "pricetag-outline", label: "Voucher", route: "AdminVouchers" },
  { icon: "sparkles-outline", label: "AI Insight", route: "AdminAIInsight" },
  { icon: "bicycle-outline", label: "Ekspedisi Pengiriman", route: "AdminCouriers" },
  { icon: "call-outline", label: "Kontak & Sosial Media", route: "AdminContacts" },
];

export default function AdminMoreScreen({ navigation }) {
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isSmallScreen = width < 365;

  const safeTopPadding =
    insets.top > 0
      ? insets.top
      : Platform.OS === "android"
      ? StatusBar.currentHeight || 24
      : 44;
  const displayName = user?.full_name || user?.name || "Admin";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <View style={[styles.container, { paddingTop: safeTopPadding }]}>
      <ScrollView
        bounces={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 40) }}
      >
        <View style={styles.header}>
          <View
            style={[
              styles.avatarPlaceholder,
              isSmallScreen && { width: 64, height: 64, borderRadius: 32 },
            ]}
          >
            <Text style={[styles.avatarInitial, isSmallScreen && { fontSize: 22 }]}>
              {initial}
            </Text>
          </View>
          <Text style={styles.userName} numberOfLines={1}>
            {displayName}
          </Text>
          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark" size={12} color={COLORS.primary} />
            <Text style={styles.roleBadgeText}>ADMINISTRATOR</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          {MENU_ITEMS.map((item, index) => (
            <Pressable
              key={item.route}
              style={[styles.menuItem, index < MENU_ITEMS.length - 1 && styles.menuItemBorder]}
              onPress={() => navigation.navigate(item.route)}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name={item.icon} size={19} color={COLORS.textMuted} />
                <Text style={styles.menuItemText} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textFaint} />
            </Pressable>
          ))}
        </View>

        <ThemeSelector style={{ marginHorizontal: SPACING.lg, marginTop: SPACING.lg }} />

        <Pressable
          style={styles.logoutButton}
          onPress={async () => {
            await logout();
            navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
          }}
        >
          <Ionicons name="log-out-outline" size={18} color={COLORS.primary} />
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { alignItems: "center", paddingTop: SPACING.lg, paddingBottom: SPACING.xl, paddingHorizontal: SPACING.lg },
  avatarPlaceholder: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  avatarInitial: { color: COLORS.onPrimary, fontSize: 26, fontWeight: "700" },
  userName: { color: COLORS.text, fontSize: 16, fontWeight: "700", marginTop: 12 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.primary, borderRadius: RADIUS.full, paddingVertical: 5, paddingHorizontal: 12, marginTop: 8 },
  roleBadgeText: { color: COLORS.primary, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  menuCard: { marginHorizontal: SPACING.lg, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW },
  menuItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, gap: 8 },
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  menuItemLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  menuItemText: { color: COLORS.text, fontSize: 14, flex: 1 },
  logoutButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: SPACING.lg, marginTop: SPACING.lg, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary },
  logoutText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
});