<script setup lang="ts">
import { ref } from "vue";
import Icon from "./Icon.vue";
import { useLibrary } from "../composables/useLibrary";
import { t } from "../i18n";

const { sortedTags, section, createTag, renameTag, deleteTag } = useLibrary();
const vFocus = { mounted: (el: HTMLElement) => el.focus() };

const creating = ref(false);
const newName = ref("");
const editingId = ref<number | null>(null);
const editName = ref("");
const confirmId = ref<number | null>(null);
const error = ref("");

async function run(action: () => Promise<unknown>, done: () => void) {
  try { await action(); error.value = ""; done(); } catch (e) { error.value = (e as Error).message; }
}
const submitNew = () => run(() => createTag(newName.value), () => { newName.value = ""; creating.value = false; });
const submitEdit = () => run(() => renameTag(editingId.value!, editName.value), () => { editingId.value = null; });
const confirmDelete = (id: number) => run(() => deleteTag(id), () => { confirmId.value = null; });
function startEdit(id: number, name: string) { editingId.value = id; editName.value = name; confirmId.value = null; error.value = ""; }
function cancelAll() { creating.value = false; editingId.value = null; confirmId.value = null; error.value = ""; }
</script>

<template>
  <div class="taglist">
    <div class="taglist__head">
      <h2 class="sidebar__heading">{{ t('tags.title') }}</h2>
      <button class="icon-btn icon-btn--sm" :aria-label="t('tags.new')" @click="creating = true; error = ''"><Icon name="plus" :size="15" /></button>
    </div>
    <input v-if="creating" v-model="newName" v-focus class="taglist__input" :placeholder="t('tags.namePlaceholder')" :aria-label="t('tags.newNameAria')"
      @keyup.enter="submitNew" @keyup.esc="cancelAll" />
    <p v-if="error" class="taglist__error" role="alert">{{ error }}</p>

    <ul class="nav nav--scroll">
      <li v-for="tag in sortedTags" :key="tag.id" class="tagrow">
        <input v-if="editingId === tag.id" v-model="editName" v-focus class="taglist__input" :aria-label="t('tags.nameAria')"
          @keyup.enter="submitEdit" @keyup.esc="cancelAll" />
        <div v-else-if="confirmId === tag.id" class="tagrow__confirm" role="alertdialog">
          <span>{{ t('tags.deleteConfirm', { name: tag.name }) }}</span>
          <button class="btn" @click="confirmDelete(tag.id)">{{ t('tags.delete') }}</button>
          <button class="btn" @click="cancelAll">{{ t('tags.keep') }}</button>
        </div>
        <template v-else>
          <button class="nav__item" :class="{ active: section.kind === 'tag' && section.id === tag.id }" @click="section = { kind: 'tag', id: tag.id }">
            <Icon name="tag" /><span>{{ tag.name }}</span>
          </button>
          <span class="tagrow__actions">
            <button class="icon-btn icon-btn--sm" :aria-label="t('tags.renameAria', { name: tag.name })" @click="startEdit(tag.id, tag.name)"><Icon name="edit" :size="14" /></button>
            <button class="icon-btn icon-btn--sm" :aria-label="t('tags.deleteAria', { name: tag.name })" @click="confirmId = tag.id; editingId = null"><Icon name="close" :size="14" /></button>
          </span>
        </template>
      </li>
    </ul>
    <p v-if="!sortedTags.length && !creating" class="taglist__empty">{{ t('tags.empty') }}</p>
  </div>
</template>
