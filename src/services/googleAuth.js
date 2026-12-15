import { useCallback } from "react";
import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import { exchangeCodeAsync, ResponseType } from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

const expoGo = isRunningInExpoGo();
const clientId = Platform.select({
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  default: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
})?.trim();

// Pilih hook sebelum render: provider Google memerlukan Client ID saat inisialisasi.
export const useGoogleAuth = expoGo || !clientId ? useUnavailableGoogleAuth : useConfiguredGoogleAuth;

function useUnavailableGoogleAuth() {
  return {
    isReady: false,
    async signInWithGoogle() {
      throw new Error(
        expoGo
          ? "Login Google tidak tersedia di Expo Go. Gunakan development build atau APK, atau masuk dengan email dan kata sandi."
          : "Google Client ID belum dikonfigurasi untuk aplikasi ini."
      );
    },
  };
}

WebBrowser.maybeCompleteAuthSession();

function useConfiguredGoogleAuth() {
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    clientId,
    // Tukar kode sekali di bawah agar pemanggil menunggu hasilnya.
    shouldAutoExchangeCode: false,
  });

  const signInWithGoogle = useCallback(async () => {
    if (!request) {
      throw new Error("Login Google belum siap. Coba lagi.");
    }

    const result = await promptAsync();
    if (result.type !== "success") {
      throw new Error("Login Google dibatalkan.");
    }

    let idToken;
    if (request.responseType === ResponseType.Code) {
      const code = result.params?.code;
      if (!code || !request.codeVerifier) {
        throw new Error("Otorisasi Google tidak lengkap. Silakan coba lagi.");
      }

      try {
        const tokens = await exchangeCodeAsync(
          {
            clientId: request.clientId,
            redirectUri: request.redirectUri,
            code,
            extraParams: { code_verifier: request.codeVerifier },
          },
          Google.discovery
        );
        idToken = tokens.idToken;
      } catch {
        throw new Error("Gagal menukar kode login Google. Silakan coba lagi.");
      }
    } else {
      // Web menerima ID token langsung dari Google.
      idToken = result.authentication?.idToken || result.params?.id_token;
    }

    if (typeof idToken !== "string" || !idToken.trim()) {
      throw new Error("Google ID Token tidak ditemukan.");
    }

    return idToken;
  }, [promptAsync, request]);

  return {
    signInWithGoogle,
    isReady: Boolean(request),
  };
}