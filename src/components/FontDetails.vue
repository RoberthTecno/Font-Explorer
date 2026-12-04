<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useLibrary } from "../composables/useLibrary";
import SampleChips from "./SampleChips.vue";
import { sampleFor } from "../data/sampleTexts";
import { locale, t, td } from "../i18n";
import { charSetLabel } from "../i18n/labels";
import type { AnalysisStatus } from "../types/font";
import { faceCoverage, faceStatus, familyStyles, familyWeights, weightLabel } from "../services/analysis";
import { faceMatchesCoverage, hasCoverageFilters } from "../services/filters";
import { DETAIL_MAX_BYTES, descOf, ensureFace, previewStyle } from "../services/fontFaces";
import type { CharCategory, FaceInfo, FamilyFile } from "../types/scan";

const { selectedFont: font, selectedId, charSets, filters, toggleFavorite, tags, tagsOf, createTag, addTagToFont,
  removeTagFromFont, previewText } = useLibrary();

// ---------- Etiquetas ----------
const fontTags = computed(() => (font.value ? tagsOf(font.value.id) : []));
const unassigned = computed(() => tags.value.filter((t) => !fontTags.value.some((x) => x.id === t.id)));
const pick = ref("");
const newTag = ref("");
const tagError = ref("");
async function guard(action: () => Promise<unknown>) {
  try { await action(); tagError.value = ""; } catch (e) { tagError.value = (e as Error).message; }
}
const addPicked = () => guard(async () => { if (font.value && pick.value) await addTagToFont(font.value.id, Number(pick.value)); pick.value = ""; });
const createAndAdd = () => guard(async () => {
  if (!font.value) return;
  const t = await createTag(newTag.value);
  await addTagToFont(font.value.id, t.id);
  newTag.value = "";
});

// ---------- Variantes ----------
interface FaceRow { key: string; file: FamilyFile; face: FaceInfo }
const faces = computed<FaceRow[]>(() =>
  (font.value?.scanned?.files ?? []).flatMap((file) =>
    file.faces.map((face) => ({ key: `${file.path}:${face.faceIndex}`, file, face })),
  ),
);
const coverageFilterOn = computed(() => hasCoverageFilters(filters.value));
const meets = (r: FaceRow) => coverageFilterOn.value && faceMatchesCoverage(r.face, filters.value, charSets.value);

// ---------- Preview editable ----------
const defaultText = () => sampleFor(locale.value); // texto de ejemplo en el idioma de la interfaz
const sample = ref("");
const size = ref(40);

const faceKey = ref("");
watch(() => font.value?.id, () => {
  sample.value = previewText.value || defaultText();
  const rows = faces.value;
  const regular = rows.find((r) => r.face.weightClass === 400 && !r.face.isItalic && !r.face.isOblique);
  // Si hay filtros de cobertura activos, se preselecciona la variante que los cumple.
  faceKey.value = (rows.find(meets) ?? regular ?? rows[0])?.key ?? "";
}, { immediate: true });

const current = computed(() => faces.value.find((r) => r.key === faceKey.value) ?? null);
const coverage = computed(() => (current.value ? faceCoverage(current.value.face, charSets.value) : []));

const styleName = (f: FaceInfo) => (f.isItalic ? t("style.italic") : f.isOblique ? t("style.oblique") : t("style.normal"));
const descFor = (r: FaceRow) => descOf(r.file, r.face);
// Cada variante se dibuja con su archivo real; mientras carga (o si falla) se usa familia + peso + estilo.
const faceCss = (r: FaceRow | null, px?: number) => previewStyle(font.value?.cssFamily ?? "", r ? descFor(r) : null, px);
watch(faces, (rows) => rows.forEach((r) => void ensureFace(descFor(r), DETAIL_MAX_BYTES)), { immediate: true });
const css = computed(() => faceCss(current.value));

// ---------- Resúmenes ----------
const categories: { id: CharCategory; title: "det.cat.latin" | "det.cat.spanish" | "det.cat.symbols" }[] = [
  { id: "latin", title: "det.cat.latin" },
  { id: "spanish", title: "det.cat.spanish" },
  { id: "symbols", title: "det.cat.symbols" },
];
const weights = computed(() => (font.value?.scanned ? familyWeights(font.value.scanned).map(weightLabel) : []));
const styles = computed(() => {
  if (!font.value?.scanned) return [];
  const s = familyStyles(font.value.scanned);
  return [t("style.normal"), ...(s.italic ? [t("style.italic")] : []), ...(s.oblique ? [t("style.oblique")] : [])];
});
const axes = computed(() =>
  faces.value.flatMap((r) => r.face.axes).filter((a, i, all) => all.findIndex((b) => b.tag === a.tag) === i),
);
const internalNames = computed(() => [...new Set(faces.value.map((r) => r.face.fullName).filter((n): n is string => !!n))]);

const spanishSummary = computed(() => {
  const sp = coverage.value.filter((c) => c.set.category === "spanish");
  if (!sp.length) return "";
  const missing = sp.flatMap((c) => c.missing);
  return missing.length ? t("det.spanishMissing", { chars: missing.join(" ") }) : t("det.spanishComplete");
});
const symbolSummary = computed(() => {
  const sy = coverage.value.filter((c) => c.set.category === "symbols");
  const total = sy.reduce((n, c) => n + c.present.length + c.missing.length, 0);
  const have = sy.reduce((n, c) => n + c.present.length, 0);
  return total ? t("det.symbolsSummary", { have, total }) : "";
});
const statusLabel = (s: AnalysisStatus) => td(s === "full" ? "status.fullShort" : `status.${s}`);
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
</script>

<template>
  <aside v-if="font" class="details" :aria-label="t('det.aria')">
    <header class="details__head">
      <h2>{{ font.familyName }}</h2>
      <span class="details__actions">
        <button class="btn" :aria-pressed="font.isFavorite" @click="toggleFavorite(font.id)">
          {{ font.isFavorite ? t('det.favorite') : t('det.addFav') }}
        </button>
        <button class="icon-btn" :aria-label="t('det.close')" @click="selectedId = null">✕</button>
      </span>
    </header>

    <p v-if="!font.scanned" class="details__note">{{ t('det.notAnalyzed') }}</p>

    <template v-else>
      <h3>{{ t('det.preview') }}</h3>
      <div class="preview">
        <input v-model="sample" class="preview__text" :aria-label="t('preview.aria')" :placeholder="t('det.typeText')" />
        <SampleChips @pick="sample = $event" />
        <label class="preview__size"><span class="muted">{{ t('det.size') }}</span><input v-model.number="size" type="range" min="16" max="120" :aria-label="t('top.previewSize')" /><output>{{ size }}</output></label>
      </div>
      <ul class="variants" :aria-label="t('det.variants')">
        <li v-for="r in faces" :key="r.key" class="variant" :class="{ 'variant--match': meets(r), 'variant--sel': r.key === faceKey }" @click="faceKey = r.key">
          <span class="variant__meta">
            {{ r.face.subfamilyName }} · {{ weightLabel(r.face.weightClass) }} · {{ styleName(r.face) }}<template v-if="r.face.isVariable"> · {{ t('det.variableTag') }}</template>
            <strong v-if="meets(r)" class="variant__ok"> ✓ {{ t('det.meetsFilters') }}</strong>
          </span>
          <span class="variant__sample" :style="faceCss(r, size)">{{ sample || defaultText() }}</span>
        </li>
      </ul>

      <h3>{{ t('det.summary') }}</h3>
      <dl class="details__facts">
        <dt>{{ t('det.weights') }}</dt><dd>{{ weights.join(", ") }}</dd>
        <dt>{{ t('det.styles') }}</dt><dd>{{ styles.join(", ") }}</dd>
        <dt>{{ t('det.variable') }}</dt>
        <dd>
          <template v-if="font.isVariable">{{ t('det.yes') }} — <span v-for="a in axes" :key="a.tag" class="axis">{{ a.tag }} {{ a.minValue }}–{{ a.maxValue }}</span></template>
          <template v-else>{{ t('det.no') }}</template>
        </dd>
        <dt>{{ t('det.spanish') }}</dt><dd>{{ spanishSummary }}</dd>
        <dt>{{ t('det.symbols') }}</dt><dd>{{ symbolSummary }}</dd>
        <dt v-if="internalNames.length">{{ t('det.names') }}</dt><dd v-if="internalNames.length">{{ internalNames.join(" · ") }}</dd>
      </dl>
    </template>

    <h3>{{ t('tags.title') }}</h3>
    <div class="details__tags">
      <span v-for="tag in fontTags" :key="tag.id" class="tagchip">
        {{ tag.name }}
        <button :aria-label="t('det.removeTag', { name: tag.name })" @click="guard(() => removeTagFromFont(font!.id, tag.id))">✕</button>
      </span>
      <span v-if="!fontTags.length" class="muted">{{ t('tags.none') }}</span>
    </div>
    <div class="details__addtag">
      <select v-if="unassigned.length" v-model="pick" :aria-label="t('det.addTagAria')" @change="addPicked">
        <option value="" disabled>{{ t('det.addTag') }}</option>
        <option v-for="tag in unassigned" :key="tag.id" :value="tag.id">{{ tag.name }}</option>
      </select>
      <input v-model="newTag" :placeholder="t('ctx.newTag')" :aria-label="t('det.newTagAria')" @keyup.enter="createAndAdd" />
    </div>
    <p v-if="tagError" class="scan__err" role="alert">{{ tagError }}</p>

    <template v-if="font.scanned">
      <h3>{{ t('det.files') }}</h3>
      <ul class="details__files">
        <li v-for="f in font.scanned.files" :key="f.path">
          <strong>{{ f.fileName }}</strong>
          <span class="muted"> · {{ f.format }} · {{ kb(f.size) }} · {{ f.source === 'user' ? t('det.installedForUser') : t('det.system') }}</span>
          <span class="scan__path">{{ f.path }}</span>
        </li>
      </ul>

      <h3>{{ t('det.coverage') }}</h3>
      <label class="details__face">
        <span>{{ t('det.variant') }}</span>
        <select v-model="faceKey">
          <option v-for="r in faces" :key="r.key" :value="r.key">
            {{ meets(r) ? "✓ " : "" }}{{ r.face.subfamilyName }} — {{ weightLabel(r.face.weightClass) }}, {{ styleName(r.face) }}{{ r.face.isVariable ? ", variable" : "" }}
          </option>
        </select>
      </label>
      <p v-if="current" class="muted">{{ t('det.glyphs', { count: current.face.glyphCount }) }} · {{ statusLabel(faceStatus(current.face, charSets)) }}</p>

      <section v-for="cat in categories" :key="cat.id" class="cov">
        <h4>{{ t(cat.title) }}</h4>
        <div v-for="c in coverage.filter((x) => x.set.category === cat.id)" :key="c.set.id" class="cov__row">
          <div class="cov__label">{{ charSetLabel(c.set) }} <span class="muted">{{ c.present.length }}/{{ c.present.length + c.missing.length }}</span></div>
          <div class="cov__chars">
            <span v-for="ch in c.present" :key="ch" class="glyph" :style="css">{{ ch }}</span>
            <span v-for="ch in c.missing" :key="ch" class="glyph glyph--missing" :title="t('det.missingTitle')">{{ ch }}</span>
          </div>
        </div>
      </section>
      <p class="muted">{{ t('det.coverageNote') }}</p>
    </template>
  </aside>
</template>
