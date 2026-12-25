<script lang="ts" setup>
import type { AIGroupResourceOption } from '../api';

import { computed, ref, watch } from 'vue';

import { $t } from '@vben/locales';

import { getAIGroupListApi, getAIGroupResourceOptionsApi } from '../api';

const props = defineProps<{
  inherited?: number[];
  resourceType?: number;
  selected?: number[];
  sharing?: boolean;
  title: string;
}>();
const emit = defineEmits<{
  share: [item: AIGroupResourceOption];
  'update:selected': [ids: number[]];
}>();

const pageSize = 30;
const page = ref(1);
const keyword = ref('');
const total = ref(0);
const items = ref<AIGroupResourceOption[]>([]);
const loading = ref(false);
const inheritedIds = computed(() => new Set(props.inherited));
const selectedIds = computed(() => new Set(props.selected));
const editableIds = computed(() =>
  items.value
    .map((item) => item.id)
    .filter((id) => !inheritedIds.value.has(id)),
);
const selectedCount = computed(
  () => editableIds.value.filter((id) => selectedIds.value.has(id)).length,
);

watch(keyword, () => {
  page.value = 1;
});

watch(
  [keyword, page],
  (_, __, onCleanup) => {
    let active = true;
    loading.value = true;
    items.value = [];
    const timer = setTimeout(
      async () => {
        try {
          const params = {
            name: keyword.value.trim() || undefined,
            page: page.value,
            size: pageSize,
          };
          const result =
            props.resourceType === undefined
              ? await getAIGroupListApi(params)
              : await getAIGroupResourceOptionsApi(props.resourceType, params);
          if (active) {
            items.value = result.items;
            total.value = result.total;
          }
        } finally {
          if (active) loading.value = false;
        }
      },
      keyword.value ? 250 : 0,
    );
    onCleanup(() => {
      active = false;
      clearTimeout(timer);
    });
  },
  { immediate: true },
);

function toggle(ids: number[], checked: boolean) {
  const next = new Set(selectedIds.value);
  for (const id of ids) {
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
  }
  emit('update:selected', [...next]);
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <div class="flex flex-wrap items-center gap-4">
      <a-input
        v-model:value="keyword"
        allow-clear
        class="min-w-32 flex-1"
        :placeholder="$t('ai-buddy-group.panel.searchPlaceholder', [title])"
      />
      <template v-if="!sharing">
        <a-checkbox
          :disabled="!editableIds.length"
          :checked="
            editableIds.length > 0 && selectedCount === editableIds.length
          "
          :indeterminate="
            selectedCount > 0 && selectedCount < editableIds.length
          "
          @update:checked="(value) => toggle(editableIds, value)"
        >
          {{ $t('ai-buddy-group.panel.selectFiltered') }}
        </a-checkbox>
        <span class="text-sm text-muted-foreground">
          {{ $t('ai-buddy-group.panel.selected', [selectedIds.size]) }}
        </span>
      </template>
    </div>
    <section
      class="min-h-0 flex-1 overflow-auto rounded-lg border border-border"
    >
      <div
        v-if="loading || !items.length"
        class="grid h-full place-items-center"
      >
        <a-spin v-if="loading" />
        <a-empty
          v-else
          :description="
            resourceType === undefined
              ? $t('ai-buddy-group.sharing.noGroups')
              : $t('ai-buddy-group.panel.noMatch')
          "
        />
      </div>
      <div
        v-for="item in items"
        :key="item.id"
        class="flex min-h-12 items-center justify-between gap-3 border-b border-border px-4 py-2 last:border-b-0"
      >
        <template v-if="sharing">
          <span class="flex-1 break-all">{{ item.name }}</span>
          <a-tag v-if="item.is_public" color="green">
            {{ $t('ai-buddy-group.sharing.publicTag') }}
          </a-tag>
          <a-button type="link" @click="emit('share', item)">
            {{ $t('ai-buddy-group.sharing.configure') }}
          </a-button>
        </template>
        <template v-else>
          <a-checkbox
            class="flex-1 break-all"
            :disabled="inheritedIds.has(item.id)"
            :checked="inheritedIds.has(item.id) || selectedIds.has(item.id)"
            @update:checked="(value) => toggle([item.id], value)"
          >
            {{ item.name }}
          </a-checkbox>
          <a-tag v-if="item.is_public" color="green">
            {{ $t('ai-buddy-group.sharing.publicTag') }}
          </a-tag>
          <a-tag v-if="inheritedIds.has(item.id)">
            {{ $t('ai-buddy-group.visibility.all') }}
          </a-tag>
          <a-tag v-else-if="selectedIds.has(item.id)" color="blue">
            {{ $t('ai-buddy-group.panel.added') }}
          </a-tag>
        </template>
      </div>
    </section>
    <a-pagination
      v-if="total > pageSize"
      class="self-end"
      :current="page"
      :page-size="pageSize"
      :show-size-changer="false"
      :total="total"
      @change="(value) => (page = value)"
    />
  </div>
</template>
