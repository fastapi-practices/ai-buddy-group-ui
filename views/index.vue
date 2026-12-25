<script lang="ts" setup>
import type { VbenFormProps } from '@vben/common-ui';

import type {
  AIGroupCreateParams,
  AIGroupDetailResult,
  AIGroupResourceOption,
  AIGroupResourceParams,
  AIGroupResourceScopeType,
  AIGroupResult,
  AIResourceGroupResult,
} from '../api';

import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SysUserResult } from '#/api';

import { computed, h, reactive, ref } from 'vue';

import {
  Page,
  useVbenDrawer,
  useVbenModal,
  VbenButton,
  VbenHelpTooltip,
} from '@vben/common-ui';
import { MaterialSymbolsAdd } from '@vben/icons';
import { $t } from '@vben/locales';

import { message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getSysUserListApi } from '#/api';

import {
  bindAIGroupUserApi,
  createAIGroupApi,
  deleteAIGroupApi,
  getAIGroupDetailApi,
  getAIGroupListApi,
  getAIGroupUserApi,
  getAIResourceGroupsApi,
  unbindAIGroupUserApi,
  updateAIGroupApi,
  updateAIGroupResourceApi,
  updateAIResourceGroupsApi,
} from '../api';
import AssignmentList from './assignment-list.vue';
import {
  AI_GROUP_VISIBILITY_OPTIONS,
  querySchema,
  schema,
  useColumns,
} from './data';

type ResourceIdsKey =
  | 'expert_ids'
  | 'knowledge_ids'
  | 'mcp_ids'
  | 'model_ids'
  | 'provider_ids'
  | 'skill_ids';

interface SelectOption {
  label: string;
  value: number;
}

interface UserSelectOption extends SelectOption {
  username: string;
}

interface UserListResponse {
  items: SysUserResult[];
  total_pages?: number;
}

interface ResourceSection {
  type: number;
  icon: string;
  idsKey: ResourceIdsKey;
  title: string;
}

const formOptions: VbenFormProps = {
  collapsed: true,
  showCollapseButton: true,
  submitButtonOptions: {
    content: $t('common.form.query'),
  },
  schema: querySchema,
};

const gridOptions: VxeTableGridOptions<AIGroupResult> = {
  rowConfig: {
    keyField: 'id',
  },
  checkboxConfig: {
    highlight: true,
  },
  height: 'auto',
  exportConfig: {},
  printConfig: {},
  toolbarConfig: {
    custom: true,
    export: true,
    print: true,
    refresh: { code: 'query' },
    zoom: true,
  },
  columns: useColumns(onActionClick),
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const pageData = await getAIGroupListApi({
          page: page.currentPage,
          size: page.pageSize,
          ...formValues,
        });
        return pageData;
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

const sharing = ref(false);
let shareRequest = 0;
const activeResourceKey = ref<ResourceIdsKey>('provider_ids');
const sharedResource = ref<
  AIResourceGroupResult & { option: AIGroupResourceOption; type: number }
>();
const resourceScopes = reactive<
  Record<ResourceIdsKey, AIGroupResourceScopeType>
>({
  expert_ids: 2,
  knowledge_ids: 2,
  mcp_ids: 2,
  model_ids: 2,
  provider_ids: 2,
  skill_ids: 2,
});
const userKeyword = ref('');
const userOptions = ref<UserSelectOption[]>([]);
const usersLoading = ref(false);
const usersLoadingMore = ref(false);
const userPage = ref(1);
const userTotalPages = ref(1);
const initialUserIds = ref<number[]>([]);
const selectedUserIds = ref<number[]>([]);

const formState = reactive<AIGroupResourceParams>({});
const currentGroup = ref<AIGroupDetailResult>();

const resourceSections = computed<ResourceSection[]>(() => [
  {
    icon: 'icon-[lucide--server] -mb-1 size-5',
    idsKey: 'provider_ids',
    type: 0,
    title: $t('ai-buddy-group.resource.provider'),
  },
  {
    icon: 'icon-[lucide--brain] -mb-1 size-5',
    idsKey: 'model_ids',
    type: 1,
    title: $t('ai-buddy-group.resource.model'),
  },
  {
    icon: 'icon-[lucide--terminal-square] -mb-1 size-5',
    idsKey: 'mcp_ids',
    type: 2,
    title: $t('ai-buddy-group.resource.mcp'),
  },
  {
    icon: 'icon-[lucide--star] -mb-1 size-5',
    idsKey: 'expert_ids',
    type: 3,
    title: $t('ai-buddy-group.resource.expert'),
  },
  {
    icon: 'icon-[lucide--book-open] -mb-1 size-5',
    idsKey: 'knowledge_ids',
    type: 4,
    title: $t('ai-buddy-group.resource.knowledge'),
  },
  {
    icon: 'icon-[lucide--puzzle] -mb-1 size-5',
    idsKey: 'skill_ids',
    type: 5,
    title: $t('ai-buddy-group.resource.skill'),
  },
]);

const resourceTabItems = computed(() =>
  resourceSections.value.map((section) => ({
    icon: () => h('span', { class: section.icon }),
    key: section.idsKey,
    label: section.title,
  })),
);

function onRefresh() {
  gridApi.query();
}

function resetFormState(data?: AIGroupDetailResult) {
  for (const { idsKey } of resourceSections.value) {
    formState[idsKey] = data?.[idsKey];
    resourceScopes[idsKey] = data?.[idsKey] === null ? 0 : 2;
  }
  activeResourceKey.value = 'provider_ids';
}

function changedResources(): AIGroupResourceParams {
  const changes: AIGroupResourceParams = {};
  for (const { idsKey } of resourceSections.value) {
    if (currentGroup.value?.[idsKey] !== formState[idsKey]) {
      changes[idsKey] = formState[idsKey];
    }
  }
  return changes;
}

function validateResourceForm() {
  if (!currentGroup.value?.id) {
    message.warning($t('ai-buddy-group.message.selectGroupFirst'));
    return false;
  }
  return true;
}

function getSectionScope(section: ResourceSection) {
  return resourceScopes[section.idsKey];
}

function updateSectionScope(
  section: ResourceSection,
  value: AIGroupResourceScopeType,
) {
  resourceScopes[section.idsKey] = value;
  if (value === 0) {
    formState[section.idsKey] = null;
  } else if (value === 1) {
    formState[section.idsKey] = [];
  } else if (!Array.isArray(formState[section.idsKey])) {
    formState[section.idsKey] = [];
  }
}

function getSectionIds(section: ResourceSection) {
  return formState[section.idsKey] ?? [];
}

function setSectionIds(section: ResourceSection, ids: number[]) {
  formState[section.idsKey] = ids;
}

function normalizeUserIds(ids: number[]) {
  return [...new Set(ids)];
}

function getUserListItems(response: unknown) {
  return (response as UserListResponse).items ?? [];
}

function getUserTotalPages(response: unknown) {
  return Math.max((response as UserListResponse).total_pages ?? 1, 1);
}

function appendUserOptions(items: SysUserResult[]) {
  const optionMap = new Map(
    userOptions.value.map((item) => [item.value, item]),
  );
  for (const item of items) {
    optionMap.set(item.id, {
      label: item.nickname || item.username,
      username: item.username,
      value: item.id,
    });
  }
  userOptions.value = [...optionMap.values()];
}

async function loadUserOptions(reset = true) {
  if (reset) {
    userPage.value = 1;
    userTotalPages.value = 1;
    userOptions.value = [];
    usersLoading.value = true;
  } else if (
    usersLoading.value ||
    usersLoadingMore.value ||
    userPage.value >= userTotalPages.value
  ) {
    return;
  } else {
    usersLoadingMore.value = true;
  }

  try {
    const size = 200;
    const username = userKeyword.value.trim() || undefined;
    const nextPage = reset ? 1 : userPage.value + 1;
    const response = await getSysUserListApi({
      page: nextPage,
      size,
      username,
    });
    userPage.value = nextPage;
    userTotalPages.value = getUserTotalPages(response);
    appendUserOptions(getUserListItems(response));
  } finally {
    if (reset) {
      usersLoading.value = false;
    } else {
      usersLoadingMore.value = false;
    }
  }
}

function onUserListScroll(event: Event) {
  const target = event.target as HTMLElement;
  const distanceToBottom =
    target.scrollHeight - target.scrollTop - target.clientHeight;
  if (distanceToBottom <= 24) {
    loadUserOptions(false);
  }
}

async function openUserDrawer(row: AIGroupResult) {
  currentGroup.value = row;
  userKeyword.value = '';
  await loadUserOptions();
  const users = await getAIGroupUserApi(row.id);
  initialUserIds.value = users.map((item) => item.user_id);
  selectedUserIds.value = [...initialUserIds.value];
  userDrawerApi
    .setData(row)
    .setState({
      title: $t('ai-buddy-group.userDrawer.title'),
    })
    .open();
}

function openSharingDrawer() {
  sharing.value = true;
  activeResourceKey.value = 'provider_ids';
  drawerApi
    .setState({ title: $t('ai-buddy-group.sharing.title'), footer: false })
    .open();
}

async function openSharingModal(type: number, resource: AIGroupResourceOption) {
  const request = ++shareRequest;
  const grants = await getAIResourceGroupsApi(type, resource.id);
  if (request !== shareRequest) return;
  sharedResource.value = { option: resource, ...grants, type };
  sharingModalApi.setState({ title: resource.name }).open();
}

async function openConfigDrawer(row: AIGroupResult) {
  const detail = await getAIGroupDetailApi(row.id);
  sharing.value = false;
  currentGroup.value = detail;
  resetFormState(detail);
  drawerApi
    .setData(detail)
    .setState({
      footer: true,
      title: $t('ai-buddy-group.drawer.title'),
    })
    .open();
}

async function onActionClick({
  code,
  row,
}: OnActionClickParams<AIGroupResult>) {
  switch (code) {
    case 'config': {
      await openConfigDrawer(row);
      break;
    }
    case 'config_user': {
      await openUserDrawer(row);
      break;
    }
    case 'delete': {
      await deleteAIGroupApi([row.id]);
      message.success({
        content: $t('ui.actionMessage.deleteSuccess', [row.name]),
        key: 'action_process_msg',
      });
      onRefresh();
      break;
    }
    case 'edit': {
      modalApi.setData(row).open();
      break;
    }
  }
}

const [Form, formApi] = useVbenForm({
  layout: 'vertical',
  showDefaultActions: false,
  schema,
});

const editingGroupId = ref<number>();
const [Modal, modalApi] = useVbenModal({
  class: 'w-1/3',
  destroyOnClose: true,
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }

    modalApi.lock();
    try {
      const values = await formApi.getValues<AIGroupCreateParams>();
      const data = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
      };
      if (editingGroupId.value) {
        await updateAIGroupApi(editingGroupId.value, data);
      } else {
        await createAIGroupApi(data);
      }
      message.success($t('ui.actionMessage.operationSuccess'));
      await modalApi.close();
      onRefresh();
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(isOpen) {
    if (!isOpen) return;
    const group = modalApi.getData<Partial<AIGroupResult>>();
    editingGroupId.value = group?.id;
    await formApi.resetForm();
    if (group?.id) {
      await formApi.setValues({
        name: group.name,
        description: group.description ?? '',
      });
    }
  },
});

const [Drawer, drawerApi] = useVbenDrawer({
  cancelText: $t('ai-buddy-group.drawer.cancel'),
  class: 'ai-group-resource-drawer',
  confirmText: $t('ai-buddy-group.drawer.save'),
  contentClass: 'h-full overflow-hidden p-0',
  destroyOnClose: true,
  footerClass: 'px-5 py-3',
  header: true,
  title: $t('ai-buddy-group.drawer.title'),
  async onConfirm() {
    if (!validateResourceForm()) {
      return;
    }

    const groupId = currentGroup.value?.id;
    if (!groupId) {
      return;
    }

    drawerApi.lock();
    try {
      const payload = changedResources();
      if (!Object.keys(payload).length) {
        await drawerApi.close();
        return;
      }
      await updateAIGroupResourceApi(groupId, payload);
      message.success($t('ui.actionMessage.operationSuccess'));
      await drawerApi.close();
      onRefresh();
    } finally {
      drawerApi.unlock();
    }
  },
  onClosed() {
    currentGroup.value = undefined;
    shareRequest++;
    resetFormState();
  },
});

const [SharingModal, sharingModalApi] = useVbenModal({
  class: 'w-[min(620px,95vw)]',
  destroyOnClose: true,
  async onConfirm() {
    const resource = sharedResource.value;
    if (!resource) return;
    sharingModalApi.lock();
    try {
      await updateAIResourceGroupsApi(resource.type, resource.option.id, {
        group_ids: resource.group_ids,
        is_public: resource.is_public,
      });
      resource.option.is_public = resource.is_public;
      message.success($t('ui.actionMessage.operationSuccess'));
      await sharingModalApi.close();
    } finally {
      sharingModalApi.unlock();
    }
  },
  onClosed() {
    sharedResource.value = undefined;
  },
});

const [UserDrawer, userDrawerApi] = useVbenDrawer({
  cancelText: $t('ai-buddy-group.userDrawer.cancel'),
  class: 'ai-group-user-drawer',
  confirmText: $t('ai-buddy-group.userDrawer.save'),
  contentClass: 'h-full overflow-hidden p-0',
  destroyOnClose: true,
  footerClass: 'px-5 py-3',
  header: true,
  title: $t('ai-buddy-group.userDrawer.title'),
  async onConfirm() {
    if (!currentGroup.value?.id) {
      message.warning($t('ai-buddy-group.message.selectGroupFirst'));
      return;
    }

    const selectedIds = normalizeUserIds(selectedUserIds.value);
    const previousIds = new Set(initialUserIds.value);
    const selectedIdSet = new Set(selectedIds);
    const addUserIds = selectedIds.filter((id) => !previousIds.has(id));
    const removeUserIds = initialUserIds.value.filter(
      (id) => !selectedIdSet.has(id),
    );

    userDrawerApi.lock();
    try {
      if (addUserIds.length > 0) {
        await bindAIGroupUserApi(currentGroup.value.id, {
          user_ids: addUserIds,
        });
      }
      if (removeUserIds.length > 0) {
        await unbindAIGroupUserApi(currentGroup.value.id, {
          user_ids: removeUserIds,
        });
      }
      message.success($t('ui.actionMessage.operationSuccess'));
      await userDrawerApi.close();
      onRefresh();
    } finally {
      userDrawerApi.unlock();
    }
  },
  onClosed() {
    currentGroup.value = undefined;
    userKeyword.value = '';
    initialUserIds.value = [];
    selectedUserIds.value = [];
    userOptions.value = [];
  },
});
</script>

<template>
  <Page auto-content-height>
    <Grid>
      <template #toolbar-actions>
        <VbenButton @click="() => modalApi.setData(null).open()">
          <MaterialSymbolsAdd class="size-5" />
          {{ $t('ai-buddy-group.action.add') }}
        </VbenButton>
        <VbenButton
          v-access:code="['ai:group:edit']"
          variant="outline"
          class="ms-2"
          @click="openSharingDrawer"
        >
          <span class="icon-[lucide--share-2] size-4"></span>
          {{ $t('ai-buddy-group.sharing.title') }}
        </VbenButton>
      </template>
    </Grid>

    <Modal
      content-class="px-4 py-4 md:px-5 md:py-5"
      :title="
        editingGroupId
          ? $t('ai-buddy-group.modal.editTitle')
          : $t('ai-buddy-group.modal.addTitle')
      "
    >
      <Form />
    </Modal>

    <Drawer>
      <a-card
        class="resource-config-card h-full overflow-y-auto rounded-[var(--radius)]"
        variant="borderless"
      >
        <a-tabs
          v-model:active-key="activeResourceKey"
          animated
          class="resource-config-tabs h-full"
          tab-placement="start"
          :items="resourceTabItems"
          :tab-bar-style="{ width: '20%', 'margin-top': '20px' }"
        >
          <template #contentRender="{ item }">
            <template v-for="section in resourceSections" :key="section.idsKey">
              <main
                v-if="
                  item.key === section.idsKey &&
                  activeResourceKey === section.idsKey
                "
                class="box-border flex h-full min-h-0 min-w-0 flex-col pt-6 pr-6 pb-6"
              >
                <header v-if="!sharing" class="mb-4 flex items-center">
                  <a-radio-group
                    button-style="solid"
                    :options="AI_GROUP_VISIBILITY_OPTIONS"
                    option-type="button"
                    :value="getSectionScope(section)"
                    @update:value="
                      (value) => updateSectionScope(section, value)
                    "
                  />
                  <VbenHelpTooltip
                    v-if="section.type === 1"
                    trigger-class="size-3.5 ml-1"
                  >
                    {{ $t('ai-buddy-group.sharing.modelHint') }}
                  </VbenHelpTooltip>
                </header>

                <section class="relative min-h-0 flex-1 overflow-hidden">
                  <div
                    v-if="!sharing && getSectionScope(section) === 0"
                    class="absolute inset-0 flex items-center justify-center text-center text-sm font-medium text-muted-foreground"
                  >
                    {{ $t('ai-buddy-group.panel.allVisibleHint') }}
                  </div>

                  <div
                    v-else-if="!sharing && getSectionScope(section) === 1"
                    class="absolute inset-0 flex items-center justify-center text-center text-sm font-medium text-muted-foreground"
                  >
                    {{ $t('ai-buddy-group.panel.noneVisibleHint') }}
                  </div>

                  <AssignmentList
                    v-else
                    :key="section.idsKey"
                    :resource-type="section.type"
                    :selected="getSectionIds(section)"
                    :sharing="sharing"
                    :title="section.title"
                    @update:selected="(ids) => setSectionIds(section, ids)"
                    @share="
                      (resource) => openSharingModal(section.type, resource)
                    "
                  />
                </section>
              </main>
            </template>
          </template>
        </a-tabs>
      </a-card>
    </Drawer>

    <SharingModal>
      <div
        v-if="sharedResource"
        class="flex h-[min(540px,65vh)] flex-col gap-3"
      >
        <div class="flex items-center">
          <a-checkbox v-model:checked="sharedResource.is_public">
            {{ $t('ai-buddy-group.sharing.public') }}
          </a-checkbox>
          <VbenHelpTooltip trigger-class="size-3.5 ml-1">
            {{ $t('ai-buddy-group.sharing.publicHint') }}
            <div v-if="sharedResource.type === 1">
              {{ $t('ai-buddy-group.sharing.modelHint') }}
            </div>
          </VbenHelpTooltip>
        </div>
        <p
          v-if="sharedResource.all_group_ids.length"
          class="text-sm text-muted-foreground"
        >
          {{
            $t('ai-buddy-group.sharing.inherited', [
              sharedResource.all_group_ids.length,
            ])
          }}
        </p>
        <div class="min-h-0 flex-1">
          <AssignmentList
            v-model:selected="sharedResource.group_ids"
            :inherited="sharedResource.all_group_ids"
            :title="$t('ai-buddy-group.field.name')"
          />
        </div>
      </div>
    </SharingModal>

    <UserDrawer>
      <div class="box-border flex h-full min-h-0 flex-col gap-4 p-5">
        <div
          class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
        >
          <a-input-search
            v-model:value="userKeyword"
            allow-clear
            class="min-w-0 flex-1"
            :loading="usersLoading"
            :placeholder="$t('ai-buddy-group.userDrawer.searchPlaceholder')"
            @search="() => loadUserOptions(true)"
          />
          <div
            class="flex shrink-0 items-center gap-3 text-xs text-muted-foreground"
          >
            <span>
              {{
                $t('ai-buddy-group.userDrawer.selected', [
                  selectedUserIds.length,
                ])
              }}
            </span>
          </div>
        </div>

        <section
          class="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-muted/20"
        >
          <div
            v-if="usersLoading"
            class="flex h-full min-h-[360px] items-center justify-center"
          >
            <a-spin />
          </div>

          <div
            v-else-if="userOptions.length === 0"
            class="flex h-full min-h-[360px] items-center justify-center"
          >
            <a-empty :description="$t('ai-buddy-group.userDrawer.empty')" />
          </div>

          <a-checkbox-group
            v-else
            v-model:value="selectedUserIds"
            class="block h-full w-full"
          >
            <div
              class="h-full w-full overflow-y-auto"
              @scroll="onUserListScroll"
            >
              <div class="w-full space-y-2 p-3">
                <div
                  v-for="user in userOptions"
                  :key="user.value"
                  class="flex w-full items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 transition-colors"
                  :class="
                    selectedUserIds.includes(user.value)
                      ? 'bg-muted/35'
                      : 'bg-card/70 hover:border-primary/40 hover:bg-accent/55'
                  "
                >
                  <a-checkbox :value="user.value">
                    <span class="inline-flex min-w-0 items-baseline gap-2">
                      <span class="break-all text-sm text-foreground">
                        {{ user.label }}
                      </span>
                      <span
                        v-if="user.username !== user.label"
                        class="shrink-0 text-xs text-muted-foreground"
                      >
                        {{ user.username }}
                      </span>
                    </span>
                  </a-checkbox>
                  <div class="flex shrink-0 items-center gap-2">
                    <a-tag v-if="selectedUserIds.includes(user.value)">
                      {{ $t('ai-buddy-group.userDrawer.bound') }}
                    </a-tag>
                    <a-tag v-else color="blue">
                      {{ $t('ai-buddy-group.userDrawer.available') }}
                    </a-tag>
                  </div>
                </div>
                <div
                  v-if="usersLoadingMore"
                  class="flex items-center justify-center py-3"
                >
                  <a-spin size="small" />
                </div>
              </div>
            </div>
          </a-checkbox-group>
        </section>
      </div>
    </UserDrawer>
  </Page>
</template>

<style lang="scss">
.ai-group-resource-drawer {
  width: min(1080px, calc(100vw - 48px)) !important;
  max-width: none !important;
}

.ai-group-user-drawer {
  width: min(760px, calc(100vw - 48px)) !important;
  max-width: none !important;
}

.ai-group-resource-drawer .ant-drawer-body {
  height: 100%;
}

.ai-group-resource-drawer .resource-config-card > .ant-card-body {
  height: 100%;
  min-height: 100%;
  padding: 0;
}

.ai-group-resource-drawer .resource-config-tabs > .ant-tabs-nav {
  height: 100%;
  margin: 0;
}

.ai-group-resource-drawer .resource-config-tabs > .ant-tabs-nav::before {
  top: 0;
  bottom: 0;
}

.ai-group-resource-drawer
  .resource-config-tabs
  > .ant-tabs-nav
  > .ant-tabs-nav-wrap {
  height: 100%;
}

.ai-group-resource-drawer .resource-config-tabs > .ant-tabs-content-holder {
  min-width: 0;
  height: 100%;
}

.ai-group-resource-drawer
  .resource-config-tabs
  > .ant-tabs-content-holder
  > .ant-tabs-content,
.ai-group-resource-drawer
  .resource-config-tabs
  > .ant-tabs-content-holder
  > .ant-tabs-content
  > .ant-tabs-tabpane {
  height: 100%;
}
</style>
