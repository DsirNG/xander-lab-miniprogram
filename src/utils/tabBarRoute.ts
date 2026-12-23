import { t } from '@/i18n'
export const TAB_ITEMS = [
  {
    key: 'chat',
    icon: 'chat',
    get label() {
      return t('ui.chat')
    },
  },
  {
    key: 'files',
    icon: 'files',
    get label() {
      return t('ui.files')
    },
  },
  {
    key: 'article',
    icon: 'article',
    get label() {
      return t('ui.blogs')
    },
  },
  {
    key: 'user',
    icon: 'user',
    get label() {
      return t('ui.meLabel')
    },
  },
] as const

export type TabKey = (typeof TAB_ITEMS)[number]['key']
export type TabItem = (typeof TAB_ITEMS)[number]
export const DEFAULT_FALLBACK_TAB: TabKey = 'article'

export function isWeappMinimalShell(): boolean {
  return process.env.TARO_ENV === 'weapp'
}

export function isTabAllowed(tab: TabKey, chatEnabled: boolean, weappMinimal = isWeappMinimalShell()): boolean {
  if (weappMinimal) return tab === 'article' || tab === 'user'
  return tab !== 'chat' || chatEnabled
}

export function getVisibleTabItems(
  chatEnabled: boolean,
  weappMinimal = isWeappMinimalShell(),
): readonly TabItem[] {
  if (weappMinimal) {
    return TAB_ITEMS.filter(item => item.key === 'article' || item.key === 'user')
  }
  return chatEnabled ? TAB_ITEMS : TAB_ITEMS.filter(item => item.key !== 'chat')
}
