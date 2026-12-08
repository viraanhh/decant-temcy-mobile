import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../constants/colors";
import { getProductById } from "../services/productService";
import { getReviewsByProduct } from "../services/reviewService";
import { getSimilarProducts } from "../services/recommendationService";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useWishlist } from "../context/WishlistContext";
import ProductImage from "../components/ProductImage";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount || 0);
}

function SimilarProductCard({ product, onPress, cardWidth }) {
  const lowestPrice = Math.min(...product.variants.map((v) => v.price));
  return (
    <Pressable style={[styles.similarCard, { width: cardWidth }]} onPress={onPress}>
      <ProductImage
        filename={product.image_filename}
        style={[styles.similarImagePlaceholder, { height: Math.round(cardWidth * 0.65) }]}
        iconSize={20}
      />
      <Text style={styles.similarBrand} numberOfLines={1}>{product.brand}</Text>
      <Text style={styles.similarName} numberOfLines={1}>
        {product.product_name}
      </Text>
      <Text style={styles.similarPrice} numberOfLines={1}>{formatRupiah(lowestPrice)}</Text>
    </Pressable>
  );
}

export default function ProductDetailScreen({ route, navigation }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isSmallScreen = width < 365;
  const heroImageHeight = Math.min(Math.max(Math.round(width * 0.72), 240), 360);
  const similarCardWidth = Math.min(Math.max(Math.round(width * 0.34), 120), 156);
  const contentMaxWidth = Math.min(width, 680);

  const { productId } = route.params;

  const [product, setProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [similarProducts, setSimilarProducts] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  const [isCartModalVisible, setIsCartModalVisible] = useState(false);
  const [cartModalMessage, setCartModalMessage] = useState("");
  const [isSuccessAdd, setIsSuccessAdd] = useState(false);
  const [modalType, setModalType] = useState("cart");

  const [isLoginPromptVisible, setIsLoginPromptVisible] = useState(false);
  const [loginPromptConfig, setLoginPromptConfig] = useState({
    icon: "person-circle-outline",
    title: "Masuk dulu ya",
    message: "Fitur ini hanya untuk pengguna yang sudah login.",
  });

  const { cart, addToCart } = useCart();
  const { user } = useAuth();
  const { isWishlisted, toggleWishlist } = useWishlist();

  useEffect(() => {
    let mounted = true;

    async function loadProduct() {
      try {
        setIsLoading(true);
        const [productData, reviewsResult, similar] = await Promise.all([
          getProductById(productId),
          getReviewsByProduct(productId),
          getSimilarProducts(productId),
        ]);

        if (!mounted) return;

        setProduct(productData);
        setReviews(reviewsResult.reviews);
        setAvgRating(reviewsResult.avgRating);
        setTotalReviews(reviewsResult.totalReviews);
        setSimilarProducts(similar);

        const stockMl = Number(productData?.stock_ml) || 0;
        if (productData?.variants?.length > 0) {
          const firstAvailableVariant =
            productData.variants.find((v) => stockMl >= v.size_ml) ||
            productData.variants[0];
          setSelectedVariant(firstAvailableVariant);
        }
      } catch (error) {
        console.error("Failed to load product detail:", error);
        if (mounted) {
          Alert.alert("Gagal", "Data produk gagal dimuat.");
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadProduct();
    return () => { mounted = false; };
  }, [productId]);

  const showPopup = (success, message, type = "cart") => {
    setIsSuccessAdd(success);
    setCartModalMessage(message);
    setModalType(type);
    setIsCartModalVisible(true);
  };

  const showLoginPrompt = (type) => {
    setLoginPromptConfig({
      icon: type === "cart" ? "cart-outline" : "heart-outline",
      title: type === "cart" ? "Masuk untuk belanja" : "Simpan ke wishlist",
      message: type === "cart"
        ? "Login dulu supaya produk masuk ke keranjangmu."
        : "Masuk dulu untuk menyimpan parfum favoritmu.",
    });
    setIsLoginPromptVisible(true);
  };

  const handleShare = async () => {
    await Clipboard.setStringAsync(`https://decanttemcy.com/product/${product.id}`);
    showPopup(true, "Link produk berhasil disalin ke clipboard!", "share");
  };

  const handleAddToCart = async () => {
    if (!selectedVariant) return showPopup(false, "Pilih ukuran decant.");
    if (!user) return showLoginPrompt("cart");

    try {
      setIsAdding(true);
      const result = await addToCart(product, selectedVariant, quantity);

      if (result && !result.success) {
        return showPopup(false, result.message || "Gagal ditambahkan ke keranjang.", "cart");
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showPopup(true, "Berhasil ditambahkan ke keranjang!", "cart");
    } catch (error) {
      const errorMsg = error?.response?.data?.message || "Terjadi kesalahan saat menambahkan produk.";
      const cleanMsg = errorMsg.replace(/^\[AxiosError:\s*|\]$/gi, "").replace(/^Error:\s*/i, "");
      showPopup(false, cleanMsg, "cart");
    } finally {
      setIsAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) return showLoginPrompt("wishlist");
    try {
      const wasWishlisted = isWishlisted(product.id);
      await toggleWishlist(product.id);
      showPopup(true, wasWishlisted ? "Produk dihapus dari Wishlist." : "Produk ditambahkan ke Wishlist!", wasWishlisted ? "wishlist_remove" : "wishlist_add");
    } catch {
      showPopup(false, "Gagal memperbarui Wishlist.");
    }
  };

  const mlInCart = useMemo(() => {
    if (!cart?.items || !product) return 0;
    return cart.items
      .filter((item) => item.product_id === product.id)
      .reduce((sum, item) => sum + (item.size_ml * item.quantity), 0);
  }, [cart, product]);

  const rawStockMl = Number(product?.stock_ml) || 0;
  const availableStockMl = Math.max(0, rawStockMl - mlInCart);
  const isEnoughStockSelected = availableStockMl >= (selectedVariant?.size_ml || 0);

  const maxQty = selectedVariant && selectedVariant.size_ml > 0
    ? Math.floor(availableStockMl / selectedVariant.size_ml)
    : 1;

  if (isLoading || !product) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  const wishlistActive = isWishlisted(product.id);
  const totalPrice = (selectedVariant?.price || 0) * quantity;
  const bottomBarPaddingBottom = Math.max(insets.bottom + 8, 12);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 96 + bottomBarPaddingBottom },
        ]}
      >
        <View style={[styles.innerWrapper, { maxWidth: contentMaxWidth }]}>
          <ProductImage
            filename={product.image_filename}
            style={[styles.imagePlaceholder, { height: heroImageHeight }]}
            iconSize={48}
          />

          <View style={styles.content}>
            <View style={styles.headerRow}>
              <Text style={[styles.brand, { flex: 1, paddingRight: 8 }]} numberOfLines={1}>
                {product.brand}
              </Text>
              <View style={styles.actionIconGroup}>
                <Pressable onPress={handleShare} style={styles.actionIconButton} hitSlop={10}>
                  <Ionicons name="share-social-outline" size={22} color={COLORS.text} />
                </Pressable>
                <Pressable onPress={handleWishlist} style={styles.actionIconButton} hitSlop={10}>
                  <Ionicons name={wishlistActive ? "heart" : "heart-outline"} size={24} color={wishlistActive ? "#FF4B4B" : COLORS.text} />
                </Pressable>
              </View>
            </View>

            <Text style={[styles.name, isSmallScreen && { fontSize: 19, lineHeight: 25 }]}>
              {product.product_name}
            </Text>

            <View style={styles.ratingRow}>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={14} color={COLORS.warning} />
                <Text style={styles.ratingBadgeText}>{avgRating.toFixed(1)}</Text>
              </View>
              <Text style={styles.totalReviewsText}>({totalReviews} ulasan)</Text>
              {!!product.concentration && (
                <View style={styles.concentrationBadge}>
                  <Text style={styles.concentrationText}>{product.concentration}</Text>
                </View>
              )}
            </View>

            {!!product.inspirator && (
              <View style={styles.inspiratorBox}>
                <Ionicons name="sparkles-outline" size={16} color={COLORS.primary} />
                <Text style={styles.inspiratorText}>
                  Terinspirasi dari: <Text style={{ fontWeight: "700", color: COLORS.text }}>{product.inspirator}</Text>
                </Text>
              </View>
            )}

            <View style={styles.divider} />

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Pilih Ukuran Decant</Text>
                <Text style={styles.stockBadge}>Sisa Stok: {availableStockMl} ml</Text>
              </View>

              <View style={styles.variantRow}>
                {product.variants?.map((variant) => {
                  const isSelected = selectedVariant?.size_ml === variant.size_ml;
                  const isEnoughStock = availableStockMl >= variant.size_ml;

                  return (
                    <Pressable
                      key={variant.size_ml}
                      onPress={() => {
                        setSelectedVariant(variant);
                        setQuantity(1);
                      }}
                      disabled={!isEnoughStock}
                      style={[
                        styles.variantChip,
                        isSelected && styles.variantChipActive,
                        !isEnoughStock && styles.variantChipDisabled,
                      ]}
                    >
                      <Text style={[styles.variantChipText, isSelected && styles.variantChipTextActive, !isEnoughStock && styles.variantChipTextDisabled]}>
                        {variant.size_ml} ml
                      </Text>
                      <Text
                        style={[
                          styles.variantPriceText,
                          isSmallScreen && { fontSize: 12 },
                          isSelected && styles.variantPriceTextActive,
                          !isEnoughStock && styles.variantPriceTextDisabled,
                        ]}
                        numberOfLines={1}
                      >
                        {formatRupiah(variant.price)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {!isEnoughStockSelected && (
                <Text style={styles.outOfStockText}>
                  ⚠️ Sisa stok ({availableStockMl} ml) tidak mencukupi.
                </Text>
              )}

              <View style={styles.qtyContainer}>
                <Text style={styles.qtyLabel}>Jumlah Pembelian</Text>
                <View style={styles.qtyRow}>
                  <Pressable
                    style={[styles.qtyButton, quantity <= 1 && styles.qtyButtonDisabled]}
                    onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                  >
                    <Text style={styles.qtyButtonText}>−</Text>
                  </Pressable>
                  <Text style={styles.qtyValue}>{quantity}</Text>
                  <Pressable
                    style={[styles.qtyButton, quantity >= maxQty && styles.qtyButtonDisabled]}
                    onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    disabled={quantity >= maxQty}
                  >
                    <Text style={styles.qtyButtonText}>+</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            {(product.top_notes || product.middle_notes || product.base_notes) && (
              <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>Aroma (Fragrance Notes)</Text>
                <View style={styles.notesCard}>
                  {product.top_notes && (
                    <View style={styles.noteRow}>
                      <Text style={styles.noteIcon}>🍃</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.noteLabel}>TOP NOTES</Text>
                        <Text style={styles.noteValue}>{product.top_notes}</Text>
                      </View>
                    </View>
                  )}
                  {product.middle_notes && (
                    <View style={[styles.noteRow, styles.noteRowBorder]}>
                      <Text style={styles.noteIcon}>🌸</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.noteLabel}>MIDDLE NOTES</Text>
                        <Text style={styles.noteValue}>{product.middle_notes}</Text>
                      </View>
                    </View>
                  )}
                  {product.base_notes && (
                    <View style={[styles.noteRow, styles.noteRowBorder]}>
                      <Text style={styles.noteIcon}>🪵</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.noteLabel}>BASE NOTES</Text>
                        <Text style={styles.noteValue}>{product.base_notes}</Text>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            )}

            {!!product.main_accords && (
              <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>Karakter Utamanya (Main Accords)</Text>
                <View style={styles.accordRow}>
                  {product.main_accords.split(",").map((accord, i) => (
                    <View key={i} style={styles.accordChip}>
                      <Text style={styles.accordChipText}>{accord.trim()}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {!!product.description && (
              <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>Deskripsi Produk</Text>
                <Text style={styles.descriptionText}>{product.description}</Text>
              </View>
            )}

            {(product.pros || product.cons) && (
              <View style={[styles.prosConsRow, isSmallScreen && { flexDirection: "column" }]}>
                {product.pros && (
                  <View style={[styles.prosConsBox, styles.prosBox]}>
                    <Text style={styles.prosTitle}>✓ Kelebihan</Text>
                    <Text style={styles.prosConsText}>{product.pros}</Text>
                  </View>
                )}
                {product.cons && (
                  <View style={[styles.prosConsBox, styles.consBox]}>
                    <Text style={styles.consTitle}>✕ Kekurangan</Text>
                    <Text style={styles.prosConsText}>{product.cons}</Text>
                  </View>
                )}
              </View>
            )}

            {similarProducts.length > 0 && (
              <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>Produk Serupa</Text>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={similarProducts}
                  keyExtractor={(item) => `similar-${item.id}`}
                  contentContainerStyle={{ gap: 12, paddingVertical: 4 }}
                  renderItem={({ item }) => (
                    <SimilarProductCard
                      product={item}
                      cardWidth={similarCardWidth}
                      onPress={() => navigation.push("ProductDetail", { productId: item.id })}
                    />
                  )}
                />
              </View>
            )}

            <View style={styles.sectionContainer}>
              <Text style={styles.sectionTitle}>Ulasan Pembeli ({reviews.length})</Text>
              {reviews.length === 0 ? (
                <View style={styles.emptyReviewBox}>
                  <Ionicons name="chatbox-ellipses-outline" size={32} color={COLORS.textFaint} />
                  <Text style={styles.noReview}>Belum ada ulasan untuk produk ini.</Text>
                </View>
              ) : (
                reviews.map((review) => (
                  <View key={review.id} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewUser}>{review.userName}</Text>
                      <Text style={styles.reviewStars}>
                        {"★".repeat(review.rating || 0)}{"☆".repeat(5 - (review.rating || 0))}
                      </Text>
                    </View>
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                    {!!review.createdAt && <Text style={styles.reviewDate}>{review.createdAt}</Text>}
                  </View>
                ))
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: bottomBarPaddingBottom },
        ]}
      >
        <View style={[styles.bottomBarInner, { maxWidth: contentMaxWidth }]}>
          <View style={styles.bottomPriceContainer}>
            <Text style={styles.bottomPriceLabel}>Total Harga</Text>
            <Text
              style={[styles.bottomPriceValue, isSmallScreen && { fontSize: 17 }]}
              numberOfLines={1}
            >
              {formatRupiah(totalPrice)}
            </Text>
          </View>
          <Pressable
            style={[
              styles.addButton,
              isSmallScreen && { minWidth: 124, paddingHorizontal: 14 },
              (!isEnoughStockSelected || isAdding) && styles.addButtonDisabled,
            ]}
            onPress={handleAddToCart}
            disabled={!isEnoughStockSelected || isAdding}
          >
            {isAdding ? (
              <ActivityIndicator color={COLORS.onPrimary} size="small" />
            ) : (
              <View style={styles.addButtonContent}>
                <Ionicons name="cart-outline" size={20} color={COLORS.onPrimary} />
                <Text style={styles.addButtonText}>Keranjang</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <Modal visible={isCartModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name={isSuccessAdd ? "checkmark-circle" : "warning"} size={52} color={isSuccessAdd ? COLORS.success || "#3DBA6C" : COLORS.warning} />
            </View>
            <Text style={styles.modalTitle}>{isSuccessAdd ? "Berhasil" : "Perhatian"}</Text>
            <Text style={styles.modalMessage}>{cartModalMessage}</Text>
            <View style={styles.modalActionRow}>
              <Pressable style={[styles.modalBtn, styles.modalBtnSecondary]} onPress={() => setIsCartModalVisible(false)}>
                <Text style={styles.modalBtnSecondaryText}>Tutup</Text>
              </Pressable>
              {isSuccessAdd && modalType === "cart" && (
                <Pressable style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={() => { setIsCartModalVisible(false); navigation.navigate("MainTabs", { screen: "Keranjang" }); }}>
                  <Text style={styles.modalBtnPrimaryText}>Lihat Keranjang</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={isLoginPromptVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.loginPromptCard}>
            <View style={styles.loginPromptIconWrap}>
              <Ionicons name={loginPromptConfig.icon} size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.loginPromptTitle}>{loginPromptConfig.title}</Text>
            <Text style={styles.loginPromptMessage}>{loginPromptConfig.message}</Text>
            <View style={styles.loginPromptActions}>
              <Pressable style={[styles.loginPromptBtn, styles.loginPromptCancel]} onPress={() => setIsLoginPromptVisible(false)}>
                <Text style={styles.loginPromptCancelText}>Nanti saja</Text>
              </Pressable>
              <Pressable style={[styles.loginPromptBtn, styles.loginPromptConfirm]} onPress={() => { setIsLoginPromptVisible(false); navigation.navigate("Login"); }}>
                <Text style={styles.loginPromptConfirmText}>Masuk</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => { setIsLoginPromptVisible(false); navigation.navigate("Register"); }} hitSlop={8} style={{ marginTop: 14 }}>
              <Text style={styles.loginPromptRegisterText}>Belum punya akun? <Text style={styles.loginPromptRegisterLink}>Daftar</Text></Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centerContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: "center", justifyContent: "center" },
  scrollContent: { alignItems: "center" },
  innerWrapper: { width: "100%" },
  imagePlaceholder: { backgroundColor: COLORS.surfaceLight, alignItems: "center", justifyContent: "center", width: "100%" },
  content: { padding: 20 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: COLORS.primary, fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8 },
  actionIconGroup: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 0 },
  actionIconButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  name: { color: COLORS.text, fontSize: 22, fontWeight: "700", lineHeight: 28, marginTop: 6 },
  ratingRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 8, gap: 8 },
  ratingBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: `${COLORS.warning}15`, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  ratingBadgeText: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  totalReviewsText: { color: COLORS.textMuted, fontSize: 13 },
  concentrationBadge: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 4 },
  concentrationText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600" },
  inspiratorBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: `${COLORS.primary}10`, borderWidth: 1, borderColor: `${COLORS.primary}30`, padding: 12, borderRadius: 10, marginTop: 14 },
  inspiratorText: { color: COLORS.textMuted, fontSize: 13, flex: 1 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 20 },
  sectionContainer: { marginTop: 8, marginBottom: 16 },
  sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8 },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700", marginBottom: 12, letterSpacing: 0.3 },
  sectionCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  stockBadge: { color: COLORS.primary, fontSize: 12, fontWeight: "600", flexShrink: 0 },
  variantRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  variantChip: { flex: 1, minWidth: "30%", borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, backgroundColor: COLORS.background, alignItems: "center" },
  variantChipActive: { backgroundColor: `${COLORS.primary}15`, borderColor: COLORS.primary, borderWidth: 1.5 },
  variantChipDisabled: { opacity: 0.4 },
  variantChipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: "500" },
  variantChipTextActive: { color: COLORS.primary, fontWeight: "700" },
  variantChipTextDisabled: { color: COLORS.textFaint },
  variantPriceText: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginTop: 2 },
  variantPriceTextActive: { color: COLORS.primary },
  variantPriceTextDisabled: { color: COLORS.textFaint },
  outOfStockText: { color: COLORS.primary, fontSize: 12, marginTop: 10, fontWeight: "500" },
  qtyContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: COLORS.border },
  qtyLabel: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  qtyButton: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.background, alignItems: "center", justifyContent: "center" },
  qtyButtonDisabled: { opacity: 0.3 },
  qtyButtonText: { color: COLORS.text, fontSize: 18, fontWeight: "600" },
  qtyValue: { color: COLORS.text, fontSize: 16, fontWeight: "700", minWidth: 20, textAlign: "center" },
  notesCard: { backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 4 },
  noteRowBorder: { borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 10, paddingTop: 10 },
  noteIcon: { fontSize: 20 },
  noteLabel: { color: COLORS.textFaint, fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  noteValue: { color: COLORS.text, fontSize: 13, marginTop: 2, lineHeight: 18 },
  accordRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  accordChip: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  accordChipText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "500" },
  descriptionText: { color: COLORS.textMuted, fontSize: 14, lineHeight: 22 },
  prosConsRow: { flexDirection: "row", gap: 12, marginVertical: 12 },
  prosConsBox: { flex: 1, borderRadius: 10, borderWidth: 1, padding: 12 },
  prosBox: { backgroundColor: `${COLORS.success || "#3DBA6C"}10`, borderColor: `${COLORS.success || "#3DBA6C"}30` },
  consBox: { backgroundColor: `${COLORS.primary}10`, borderColor: `${COLORS.primary}30` },
  prosTitle: { color: COLORS.success || "#3DBA6C", fontSize: 12, fontWeight: "700", marginBottom: 6 },
  consTitle: { color: COLORS.primary, fontSize: 12, fontWeight: "700", marginBottom: 6 },
  prosConsText: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18 },
  similarCard: { backgroundColor: COLORS.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  similarImagePlaceholder: { borderRadius: 8, backgroundColor: COLORS.surfaceLight, alignItems: "center", justifyContent: "center", width: "100%" },
  similarBrand: { color: COLORS.textMuted, fontSize: 10, marginTop: 6, fontWeight: "500" },
  similarName: { color: COLORS.text, fontSize: 12, fontWeight: "600", marginTop: 2 },
  similarPrice: { color: COLORS.primary, fontSize: 12, fontWeight: "700", marginTop: 4 },
  emptyReviewBox: { alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  noReview: { color: COLORS.textMuted, fontSize: 13, textAlign: "center" },
  reviewCard: { backgroundColor: COLORS.surface, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 10 },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  reviewUser: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  reviewStars: { color: COLORS.warning, fontSize: 12, letterSpacing: 1 },
  reviewComment: { color: COLORS.textMuted, fontSize: 13, marginTop: 6, lineHeight: 18 },
  reviewDate: { color: COLORS.textFaint, fontSize: 11, marginTop: 6 },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    alignItems: "center",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  bottomBarInner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bottomPriceContainer: { flex: 1, marginRight: 16 },
  bottomPriceLabel: { color: COLORS.textMuted, fontSize: 11 },
  bottomPriceValue: { color: COLORS.primary, fontSize: 20, fontWeight: "800", marginTop: 2 },
  addButton: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 14, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", minWidth: 150, flexShrink: 0 },
  addButtonDisabled: { opacity: 0.5 },
  addButtonContent: { flexDirection: "row", alignItems: "center", gap: 8 },
  addButtonText: { color: COLORS.onPrimary, fontWeight: "700", fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 },
  modalContent: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 24, width: "100%", maxWidth: 340, alignItems: "center", elevation: 5 },
  modalIconContainer: { marginBottom: 12 },
  modalTitle: { color: COLORS.text, fontSize: 18, fontWeight: "700", marginBottom: 6 },
  modalMessage: { color: COLORS.textMuted, fontSize: 14, textAlign: "center", marginBottom: 20, lineHeight: 20 },
  modalActionRow: { flexDirection: "row", gap: 10, width: "100%" },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  modalBtnSecondary: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  modalBtnSecondaryText: { color: COLORS.text, fontWeight: "600", fontSize: 14 },
  modalBtnPrimary: { backgroundColor: COLORS.primary },
  modalBtnPrimaryText: { color: COLORS.onPrimary, fontWeight: "700", fontSize: 14 },
  loginPromptCard: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 24, width: "100%", maxWidth: 340, alignItems: "center", elevation: 8 },
  loginPromptIconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: `${COLORS.primary}18`, justifyContent: "center", alignItems: "center", marginBottom: 16 },
  loginPromptTitle: { color: COLORS.text, fontSize: 18, fontWeight: "700", marginBottom: 8, textAlign: "center" },
  loginPromptMessage: { color: COLORS.textMuted, fontSize: 14, textAlign: "center", marginBottom: 22, lineHeight: 22 },
  loginPromptActions: { flexDirection: "row", gap: 12, width: "100%" },
  loginPromptBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  loginPromptCancel: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  loginPromptCancelText: { color: COLORS.text, fontWeight: "600", fontSize: 14 },
  loginPromptConfirm: { backgroundColor: COLORS.primary },
  loginPromptConfirmText: { color: COLORS.onPrimary, fontWeight: "700", fontSize: 14 },
  loginPromptRegisterText: { color: COLORS.textMuted, fontSize: 12 },
  loginPromptRegisterLink: { color: COLORS.primary, fontWeight: "700" },
});