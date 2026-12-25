import type { AIGroupResult } from '../api';

import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeGridProps } from '#/adapter/vxe-table';

import { useAccess } from '@vben/access';
import { $t } from '@vben/locales';

export const AI_GROUP_VISIBILITY_OPTIONS = [
  { label: $t('ai-buddy-group.visibility.specified'), value: 2 },
  { label: $t('ai-buddy-group.visibility.all'), value: 0 },
  { label: $t('ai-buddy-group.visibility.none'), value: 1 },
];

export const querySchema: VbenFormSchema[] = [
  {
    component: 'Input',
    fieldName: 'name',
    label: $t('ai-buddy-group.field.name'),
  },
];

export const schema: VbenFormSchema[] = [
  {
    component: 'Input',
    fieldName: 'name',
    label: $t('ai-buddy-group.field.name'),
    rules: 'required',
  },
  {
    component: 'Textarea',
    componentProps: {
      autoSize: { minRows: 4, maxRows: 6 },
      placeholder: $t('ai-buddy-group.field.descriptionPlaceholder'),
    },
    fieldName: 'description',
    label: $t('ai-buddy-group.field.description'),
  },
];

export function useColumns(
  onActionClick?: OnActionClickFn<AIGroupResult>,
): VxeGridProps['columns'] {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      field: 'seq',
      title: $t('common.table.id'),
      type: 'seq',
      width: 60,
    },
    { field: 'name', title: $t('ai-buddy-group.field.name'), width: 180 },
    {
      field: 'description',
      title: $t('ai-buddy-group.field.description'),
      align: 'left',
      minWidth: 220,
    },
    {
      field: 'created_time',
      title: $t('common.table.created_time'),
      width: 168,
    },
    {
      field: 'operation',
      title: $t('common.table.operation'),
      align: 'center',
      fixed: 'right',
      width: 280,
      cellRender: {
        attrs: {
          nameField: 'name',
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          { code: 'edit', show: () => hasAccessByCodes(['ai:group:edit']) },
          { code: 'config', text: $t('ai-buddy-group.action.config') },
          { code: 'config_user', text: $t('ai-buddy-group.action.configUser') },
          'delete',
        ],
      },
    },
  ];
}
