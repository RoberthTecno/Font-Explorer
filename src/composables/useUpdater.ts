// Estado de las actualizaciones. Reutiliza `checkForUpdates` de services/updateService.ts tal cual:
// aquí solo se decide CUÁNDO revisar y CÓMO avisar (sin ventanas emergentes).
import { computed, ref } from "vue";
import { isTauri } from "../services/fontService";
import { checkForUpdates } from "../services/updateService";
import { t } from "../i18n";

type CheckResult = Awaited<ReturnType<typeof checkForUpdates>>;
type Available = Extract<CheckResult, { available: true }>;
export type UpdateStatus = "idle" | "checking" | "uptodate" | "available" | "installing" | "installed" | "error";

const status = ref<UpdateStatus>("idle");
const latestVersion = ref<string | null>(null);
const currentVersion = ref("");
const errorMessage = ref("");
const panelOpen = ref(false);
const toastVisible = ref(false);
let pending: Available | null = null;
let wantManual = false; // el usuario abrió el panel mientras corría la revisión silenciosa
let toastTimer: ReturnType<typeof setTimeout> | undefined;

const messageOf = (e: unknown) => (typeof e === "string" ? e : (e as Error)?.message ?? "Unknown error");

async function loadCurrentVersion() {
  if (!isTauri || currentVersion.value) return;
  try {
    const { getVersion } = await import("@tauri-apps/api/app");
    currentVersion.value = await getVersion();
  } catch { /* se deja vacío */ }
}

function showToast() {
  toastVisible.value = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastVisible.value = false; }, 12000);
}

/** manual = lo pidió el usuario (muestra "al día" y errores); silenciosa = solo avisa si hay una nueva. */
async function runCheck(manual: boolean) {
  if (!isTauri || status.value === "checking" || status.value === "installing") return;
  status.value = "checking";
  errorMessage.value = "";
  void loadCurrentVersion();
  try {
    const r = await checkForUpdates();
    const isManual = manual || wantManual;
    if (r.available) {
      pending = r;
      latestVersion.value = r.version;
      status.value = "available";
      if (!isManual) showToast();
    } else {
      pending = null;
      latestVersion.value = null;
      status.value = isManual ? "uptodate" : "idle";
    }
  } catch (e) {
    pending = null;
    console.warn("Update check failed:", e);
    if (manual || wantManual) { status.value = "error"; errorMessage.value = messageOf(e); }
    else status.value = "idle";
  } finally {
    wantManual = false;
  }
}

/** Al abrir la app: revisa en silencio si el usuario no lo desactivó. */
const startupCheck = async (enabled: boolean) => { if (enabled) await runCheck(false); };

/** Abre el panel; si no hay nada sabido todavía, revisa (el usuario lo pidió). */
function openPanel() {
  panelOpen.value = true;
  if (status.value === "checking") wantManual = true;
  else if (status.value !== "available" && status.value !== "installing" && status.value !== "installed") void runCheck(true);
}
const closePanel = () => { panelOpen.value = false; };
const checkNow = () => runCheck(true);
const dismissToast = () => { toastVisible.value = false; };

async function installNow() {
  if (!pending || status.value !== "available") return;
  status.value = "installing";
  try {
    await pending.install(); // en Windows la app se cierra aquí mismo para instalar
    status.value = "installed";
  } catch (e) {
    status.value = "error";
    errorMessage.value = messageOf(e);
  }
}

const statusText = computed(() => {
  switch (status.value) {
    case "checking": return t("upd.st.checking");
    case "uptodate": return t("upd.st.uptodate");
    case "available": return t("upd.st.available", { version: latestVersion.value ?? "" });
    case "installing": return t("upd.st.installing");
    case "installed": return t("upd.st.installed");
    case "error": return errorMessage.value || t("upd.st.error");
    default: return "—";
  }
});

export function useUpdater() {
  return {
    status, latestVersion, currentVersion, errorMessage, panelOpen, toastVisible, statusText,
    startupCheck, openPanel, closePanel, checkNow, installNow, dismissToast, loadCurrentVersion,
  };
}
