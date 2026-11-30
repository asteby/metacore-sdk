export { NotificationsDropdown, linkActions } from './dropdown'
export { useAppBadge, useNotifications } from './hooks'
export {
  showNotificationToast,
  installUnifiedToasts,
  type ShowNotificationToastOptions,
  type PersistNotificationInput,
  type InstallUnifiedToastsOptions,
  type ToastActionButton,
} from './toast'
export {
  subscribeNotificationSSE,
  useNotificationSSE,
  type NotificationStreamOptions,
} from './sse'
export {
  resolveNotificationVisual,
  resolveAvatarChoice,
  type AvatarChoice,
  resolveNotificationIcon,
  resolveNotificationTone,
  moduleLabelFromMeta,
  parseNotificationMeta,
  registerModuleLabel,
  registerModuleLabels,
  humanizeModuleKey,
  toPascalCase,
  type NotificationMeta,
  type NotificationTone,
} from './visual'
export {
  formatNotificationBodyHtml,
  enhancePlainNotificationText,
  sanitizeNotificationHtml,
  formatQtyDisplay,
} from './rich-text'
export type {
  NotificationId,
  NotificationItem,
  NotificationLinkAction,
  NotificationListResult,
  NotificationType,
  NotificationsApiClient,
  NotificationWsPayload,
  NotificationsDropdownLabels,
  NotificationsDropdownProps,
} from './types'
export {
  NotificationPreferencesPanel,
  RoleNotificationCeilingPanel,
  useNotificationPreferences,
  useRoleNotificationCeilings,
  createNotificationPreferencesClient,
  type NotificationPreferencesClient,
  type NotificationPreferencesLabels,
  type NotificationRuleInfo,
  type NotificationRuleGroup,
  type NotificationChoice,
  type NotificationChoiceMode,
  type MyNotificationCatalog,
  type RoleCeilingData,
} from './preferences'
