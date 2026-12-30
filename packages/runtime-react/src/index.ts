// Public surface — keep names stable. `ActionMetadata` is intentionally
// re-exported once from `./types` (the mirror used by runtime-react internally)
// and NOT re-exported from `./action-modal-dispatcher` here to avoid a
// duplicate-symbol conflict; consumers who want the canonical SDK type
// should import from `@asteby/metacore-sdk` directly.
export * from './types'
export * from './table-virtualization'
export {
    LicenseGate,
    LicenseExpiryBanner,
    LicenseStatusBadge,
    isLicenseOperable,
    isLicenseBlocking,
    isLicenseReadOnly,
    isPresetEntitled,
    isTrialExpired,
    deriveLicenseView,
    isLicenseCloned,
    sellerContactLine,
    CLONE_NOTICE,
    LICENSE_MESSAGES,
    registerLicenseMessages,
    type LicenseGateProps,
    type LicenseExpiryBannerProps,
    type LicenseStatusBadgeProps,
    type LicenseState,
    type LicenseStatus,
    type LicenseSeller,
    type LicenseOnExpiry,
    type LicenseBranding,
    type LicenseView,
    type LicenseCondition,
    type LicenseSeverity,
    type LicenseLang,
} from './license'
export * from './options-context'
export {
    extractServerError,
    extractFieldErrors,
    localizeFieldIssue,
    localizeFieldErrorMap,
    toastServerError,
    toastServerSuccess,
    type ExtractedError,
    type Translate,
    type FieldIssue,
} from './server-error'
export {
    parseRuleString,
    fieldValidationOf,
    checkValue,
    validateValues,
    bagHasErrors,
    exemptUnchangedRuleIssues,
    type ValidationSpec,
} from './validator'
export { VALIDATION_CATALOGS, validationCatalog, validationMessageKey } from './validation-catalog'
export {
    labelForValidationPath,
    labelsForValidationFields,
    formatFieldErrorsDescription,
    clearFieldErrorTree,
    lineItemErrorsFor,
} from './field-validation-ui'
export * from './dynamic-table'
// The board loads on first use; only its pure helpers travel in the index.
export { DynamicKanban } from './lazy-heavy'
export type { DynamicKanbanProps } from './dynamic-kanban'
export {
    deriveStages,
    groupByStage,
    isTransitionAllowed,
    applyOptimisticMove,
    applyStageOverrides,
    laneDeltasFromOverrides,
    applyLaneCurrencyOnMove,
    selectCardColumns,
    isCardOverdue,
    refLaneSource,
    withGroupBy,
    withRefLanes,
    visibleCardFields,
    isEmptyCardValue,
    nextLaneCoordinates,
    UNASSIGNED_LANE,
} from './kanban-helpers'
export { PortalDragOverlay, type PortalDragOverlayProps } from './portal-drag-overlay'
export {
    useStageAutomations,
    StageAutomationsButton,
    isTagColumn,
    automationFieldOptions,
    groupAutomationsByStage,
    activeAutomationCount,
    type StageAutomation,
    type StageAutomationAction,
    type StageAutomationActionType,
    type NewStageAutomation,
    type UseStageAutomationsResult,
    type StageAutomationsButtonProps,
} from './stage-automations'
export {
    useCustomStages,
    splitCustomStages,
    mergeLaneStages,
    resolveSmartLanes,
    smartLaneParams,
    cardMatchesStageFilters,
    customStageFilterFields,
    isCustomStageDraftValid,
    slugifyStageKey,
    emptyCustomStageFilter,
    AddStageColumn,
    CustomStageLaneMenu,
    CustomStageDialog,
    CustomStageDeleteDialog,
    StageConditionBuilder,
    StageConfigDialog,
    stageFilterOpSymbol,
    SmartLane,
    CUSTOM_STAGE_COLORS,
    CUSTOM_STAGE_FILTER_OPS,
    type CustomStage,
    type NewCustomStage,
    type CustomStageType,
    type CustomStageFilter,
    type CustomStageFilterOp,
    type UseCustomStagesResult,
    type StageConfigTarget,
    type StageConfigKind,
    type StageConditionBuilderProps,
    type StageConfigDialogProps,
} from './custom-stages'
export {
    useStageLayout,
    type StageLayout,
    type UseStageLayoutResult,
} from './stage-layout'
export {
    useStageOverrides,
    type StageOverridePatch,
    type UseStageOverridesResult,
} from './stage-overrides'
export {
    DynamicView,
    resolveViewRenderer,
    resolveViewKind,
    readViewFromSearch,
    resolveActiveView,
    type DynamicViewProps,
} from './dynamic-view'
export {
    useDynamicFilters,
    type UseDynamicFiltersOptions,
    type UseDynamicFiltersResult,
} from './use-dynamic-filters'
export { useDebouncedValue, SEARCH_DEBOUNCE_MS } from './use-debounced-value'
export {
    useOptimisticMutation,
    type UseOptimisticMutationOptions,
    type UseOptimisticMutationResult,
} from './use-optimistic-mutation'
export { useFlipAnimation, type UseFlipAnimationOptions } from './use-flip-animation'
export {
    usePersistedQuery,
    createPersistedSnapshot,
    type UsePersistedQueryOptions,
    type PersistedSnapshot,
    type PersistedSnapshotOptions,
    type PersistedEntry,
} from './use-persisted-query'
export {
    motionDuration,
    motionEasing,
    prefersReducedMotion,
    MOTION_DEFAULTS,
    type MotionDuration,
    type MotionEasing,
} from './motion'
export {
    useResource,
    useMutation,
    type ResourceState,
    type MutationState,
} from './use-resource'
export * from './dynamic-form'
export {
    FilePickButton,
    type FilePickButtonProps,
} from './file-pick-button'
export * from './barcode-scanner'
// Listed by name: hosts that re-export this package pay for every symbol, so the
// internals of these modules stay internal.
export { DEFAULT_SECTION_KEY, getFieldSection, groupFieldsBySection } from './form-layout'
export type { FieldGroup, FormAssist, FormLayout, FormSection } from './form-layout'
export { FieldSection, WizardProgress } from './form-layout-ui'
// Setup/health: only the documented public components and their types live at
// the root; helpers (flow-model, connector-form-model, messages…) come from the
// `@asteby/metacore-runtime-react/setup` subpath so they do not pollute this namespace.
// Componentes: envoltorios perezosos (setup-lazy) para que el chunk compartido no cargue ./setup.
export {
    SetupFlow,
    SetupFormStep,
    RecordsTable,
    HealthCard,
    StepStatusBadge,
    AddonConfigSurface,
    ConnectorBlocks,
} from './setup-lazy'
export {
    type ConnectorBlocksProps,
    type ConnectorFormBlock,
    type BlockResult,
    type SetupFlowProps,
    type SetupCustomStepProps,
    type SetupFormStepProps,
    type RecordsTableProps,
    type HealthCardProps,
    type StepStatusBadgeProps,
    type AddonConfigSurfaceProps,
    type AddonConfigAddon,
    type AddonConfigNotifier,
    type AddonSettingDef,
    type ConnectorEntry,
    type ConnectorCredentialField,
    type ConnectorFormLayout,
} from './setup'
export type * from './setup/types'
export { FieldGrid, FieldCell, FieldLabel } from './field-grid'
export {
    ActionModalDispatcher,
    FEDERATED_ACTION_MODAL_TIMEOUT_MS,
    resolveFieldDefault,
    type ActionModalProps,
    type FieldDefaultContext,
} from './action-modal-dispatcher'
export { todayInZone, isTodayToken } from './calendar-date'
export { setFederatedActionLoader, type FederatedActionLoader } from './federated-action-loader'
export {
    ModelActionToolbar,
    useModelActions,
    type ModelActionToolbarProps,
    type ActionPlacement,
} from './model-action-toolbar'
export {
    resolveListPrimaryAction,
    actionReplacesCreate,
    type ListPrimaryActionInput,
    type ListPrimaryActionResult,
    type ListActionRef,
    type CreateMode,
} from './list-primary-action'
export {
    emitRecordMutation,
    emitRecordMutationSettled,
    subscribeRecordMutations,
    RECORD_MUTATION_EVENT,
    RECORD_MUTATION_SETTLE_DELAYS,
    type RecordMutationKind,
    type RecordMutationDetail,
} from './record-mutation-events'
export {
    DocumentFormDialog,
    resolveDocumentForms,
    scopeDocumentFormsToFilter,
    delegatedCreate,
    withoutDelegatedTypes,
    type DelegatedCreate,
    type DocumentFormDialogProps,
} from './document-form-dialog'
export {
    modelFromNavUrl,
    capabilityForNavItem,
    isNavItemAllowed,
    useNavItemVisible,
    type NavLeafLike,
} from './nav-permissions'
export {
    CfdiStampPanel,
    CfdiStampResultDialog,
    extractStampResult,
    type CfdiStampResult,
    type CfdiStampPanelProps,
    type CfdiStampResultDialogProps,
} from './cfdi-stamp-panel'
export { useRecordMutationTick } from './use-record-mutation-tick'
export * from './addon-loader'
// Federated pages (frontend.pages[]): host-side loader + remote-facing hooks.
export {
    AddonPageLoader,
    AddonPageSkeleton,
    type AddonPageLoaderProps,
} from './addon-page-loader'
export {
    AddonPageHost,
    createPageChromeStore,
    usePageChromeState,
    useHostContext,
    useHostApi,
    useAddonNavigate,
    useAddonLocation,
    useAddonSearchParams,
    useBreadcrumbs,
    usePageChrome,
    useIsInAddonPage,
    resolveAddonPath,
    addonSubpath,
    type AddonPageHostProps,
    type AddonPageHostValue,
    type AddonPageLocation,
    type AddonNavigateOptions,
    type PageChromeState,
    type PageChromeStore,
} from './addon-page-host'
export { createHostApi, toHostApiError, sanitizeRemoteHeaders, PROTECTED_HOST_HEADERS, normalizeTimeout, DEFAULT_MAX_TIMEOUT_MS, HOST_FRESHNESS_KEY, type CreateHostApiOptions } from './host-api'
export { HostApiProvider, type HostApiProviderProps } from './host-api-context'
export {
    createHostApiClient,
    type HostApiClient,
    type HostApiClientOptions,
    type HostRequestConfig,
    type AxiosLikeClient,
} from './host-api-client'
export { useHostApiClient } from './use-host-api-client'
export {
    FederatedErrorBoundary,
    type FederatedErrorBoundaryProps,
    type FederatedErrorFallbackProps,
    type FederatedErrorInfo,
    type FederatedErrorStrings,
} from './federated-error-boundary'
export { HostWidgetBoundary, type HostWidgetBoundaryProps } from './host-widget-boundary'
export {
    useBundledTranslation,
    bundledTranslator,
    pickBundleLanguage,
    interpolateText,
    baseLanguage,
    type TranslationBundles,
    type BundledT,
    type UseBundledTranslationOptions,
    type UseBundledTranslationResult,
} from './bundled-translation'
// Declarative views & detail panels: registry + lazy renderers by type.
export * from './views'
export {
    PURGE_ADDON_MESSAGE,
    isAddonFrontendCacheUrl,
    purgeAddonFrontendCache,
    resolvePluginExports,
    composeDisposables,
    runDispose,
    type PurgeAddonMessage,
    type AddonRegisterModule,
    type ResolvedPlugin,
} from './addon-fiber'
export {
    AddonLayoutProvider,
    useAddonLayout,
    useAddonLayoutControl,
    useDeclareAddonLayout,
    type AddonLayout,
    type AddonLayoutProviderProps,
} from './addon-layout-context'
export * from './slot'
export * from './slots'
export * from './loom/public'
export * from './capability-gate'
export {
    PermissionsProvider,
    useCan,
    usePermissionsActive,
    useRoleGate,
    isActionAllowedForRoles,
    makeCan,
    capabilityForActionKey,
    modelCapability,
    gateTableMetadata,
    resolveRowActions,
    type CanFn,
    type RoleGate,
    type PermissionsProviderProps,
} from './permissions-context'
export {
    ApprovalPinDialog,
    approvalErrorMessage,
    type ApprovalPinDialogProps,
    type ApprovalPinSubmit,
} from './approval-pin-dialog'
export {
    ApprovalGateProvider,
    useApprovalGate,
    approvalCapability,
    approvalRequiredInfo,
    approvalGateAvailable,
    APPROVAL_PARKED_EVENT,
    APPROVAL_DECIDED_EVENT,
    type ApprovalGateValue,
    type ApprovalGrant,
    type ApprovalRequiredInfo,
    type RequestApprovalOptions,
} from './approval-gate'
export {
    useSupervisor,
    withApproval,
    type SupervisedAction,
    type SupervisorAuthorization,
    type AuthorizeOptions,
} from './supervised-action'
export {
    ReasonPromptDialog,
    useReasonPrompt,
    reasonRequiredInfo,
    DEFAULT_REASON_MIN,
    type ReasonPromptDialogProps,
    type ReasonPromptApi,
    type ReasonRequiredInfo,
    type RunWithReasonOptions,
} from './reason-prompt'
export {
    useDynamicRowActions,
    type UseDynamicRowActionsParams,
    type DynamicRowActions,
} from './dynamic-row-actions'
export {
    resolveRequiresAddon,
    setAddonInstallHandler,
    getAddonInstallHandler,
    requiresAddonName,
    useRequiresAddonLabel,
    RequiresAddonLock,
    RequiresAddonDialog,
    type RequiresAddon,
    type RequiresAddonDialogProps,
} from './requires-addon'
export { ColorPickerField, DEFAULT_ROLE_COLOR, normalizeHex } from './color-picker-field'
export {
    PermissionsManager,
    moduleActionCapability,
    moduleCapabilities,
    grantedCountForModule,
    capabilitySetsEqual,
    defaultActionIcon,
    suggestRoleIcon,
    normalizeCatalogGroups,
    flattenGroups,
    filterModuleGroups,
    groupModuleActions,
    type PermissionsManagerProps,
    type PermissionsCatalog,
    type GroupedPermissionsCatalog,
    type FlatPermissionsCatalog,
    type ModuleGroup,
    type PermissionModuleDef,
    type PermissionActionDef,
    type GeneralPermissionDef,
    type RoleDef,
    type RoleInput,
} from './permissions-manager'
export {
    applySidebarLayout,
    collectFolderKeys,
    folderAccessCapability,
    coreRefKey,
    addonModelRefKey,
    addonUrlRefKey,
    urlRefKey,
    leafRefFor,
    normalizeNavPath,
    slugifyFolderKey,
    isValidFolderKey,
    layoutTreeFromNavGroups,
    type CatalogLeaf,
    type SidebarLayoutDoc,
    type SidebarLayoutNode,
    type AppliedNavGroup,
    type AppliedNavItem,
} from './apply-sidebar-layout'
export {
    SidebarLayoutManager,
    type SidebarLayoutManagerProps,
} from './sidebar-layout-manager'
export * from './org-runtime-context'
export * from './provenance'
export * from './business'
// Primitivos de negocio (PaymentAllocator, AgingTable, ApprovalInbox,
// contribuciones/modales federados, tipos de documento y contratos de paneles).
// Ver primitives/index.ts para el mapa completo.
export * from './primitives'
export * from './org-runtime-provider'
export * from './navigation-builder'
export * from './i18n-provider'
export * from './api-context'
export * from './cache-coherence'
export * from './use-addon-settings'
export * from './use-addon-installed-probe'
export * from './use-edge-device'
export * from './use-print-document'
export * from './print-document-button'
export * from './use-org-document-templates'
export * from './document-template-editor'
export * from './metadata-cache'
export {
    cacheScope,
    peekCacheScope,
    syncCacheScope,
    onCacheScopeChange,
    setCacheScopeBranchProvider,
    setCacheScopeLanguageProvider,
    setCacheScopeProvider,
    type CacheScopeParts,
} from './cache-scope'
export {
    RealtimeProvider,
    useRealtimeClient,
    useRealtimeDefault,
    useRealtime,
    useRealtimeStatus,
    useRealtimeInvalidate,
    useRealtimeTick,
    queryKeyMatchesEvent,
    type RealtimeContextValue,
    type RealtimeProviderProps,
    type UseRealtimeOptions,
    type UseRealtimeInvalidateOptions,
    type UseRealtimeTickOptions,
} from './realtime-context'
export {
    ADDON_MANIFEST_CHANGED_TYPE,
    wireHotSwapInvalidation,
    useManifestHotSwapSubscriber,
    type AddonManifestChangedMessage,
    type ManifestHotSwapClient,
    type WireHotSwapInvalidationOptions,
} from './manifest-hotswap-subscriber'
export {
    useHotSwapReload,
    applyHotSwapReload,
    withVersionParam,
    clearFederationContainer,
    shortenHash,
    type HotSwapReloadStrategy,
    type HotSwapReloadConfig,
    type HotSwapReloadAction,
    type HotSwapReloadDeps,
    type UseHotSwapReloadResult,
} from './hotswap-reload-policy'
export * from './dynamic-icon'
export * from './icon-spec'
export * from './icon-resolvers'
export { FONT_AWESOME_ALIASES } from './icon-aliases'
export type {
    ColumnFilterConfig,
    FilterOption as DynamicColumnFilterOption,
    GetDynamicColumns,
    RowActionPredicate,
    DynamicIconComponent,
} from './dynamic-columns-shim'
// Money primitives: an amount in the currency of its row, per-currency totals,
// never a conversion. `formatMoney` is exported as `formatMoneyIn` because
// `business/format` already owns that name (scope-currency formatter).
export {
    formatMoney as formatMoneyIn,
    rowCurrency,
    columnCurrencyField,
    currencyTotalLines,
    noCurrencyLabelFor,
    currencyCode,
    currencyKey,
    toMoneyNumber,
    addToCurrencyGroup,
    type CurrencyTotal,
    type FormatMoneyOptions,
} from './money'
export {
    defaultGetDynamicColumns,
    makeDefaultGetDynamicColumns,
    formatAggregateByCurrency,
    formatAggregateLines,
    formatAggregateTotal,
    relationKeyFor,
    resolveAvatarSrc,
    resolveImageSrc,
    resolveMissingActorLabel,
    isSystemActorColumn,
    resolveActorDisplayName,
    resolveRelationLabel,
    type DynamicColumnsHelpers,
} from './dynamic-columns'
export { humanizeToken, localizeFieldLabel, translateMetadataLabel } from './dynamic-columns-helpers'
export { formatAddressLine } from './dynamic-columns-helpers'
export { RelationSummaryCell, parseRelationSummary, type RelationSummaryValue } from './relation-summary-cell'
export { columnCardRole, orderColumnsByCardRole } from './card-roles'
export type { CardRole } from './card-roles'
export { ChipsCell, MeterCell, SwatchCell, chipItems, validSwatches } from './rich-cells'
export type { ChipItem, ChipsCellProps, MeterCellProps } from './rich-cells'
export type { MetadataTranslator } from './dynamic-columns-helpers'
export {
    UrlChip,
    FileChip,
    ImageThumbnail,
    MediaValue,
    RichText,
    linkifyText,
    classifyUrl,
    isImageUrl,
    isFileUrl,
    ensureHref,
    smartUrlLabel,
    fileNameFromUrl,
    splitTrailingPunct,
    type UrlKind,
    type LinkifyOptions,
} from './rich-url'
export {
    ImageStack,
    OptionBadge,
    statusColorFor,
    useIsDarkTheme,
} from './display-value'
export {
    CollectionCell,
    formatScalar,
    prettifyKey,
    countLabel,
    type CollectionCellProps,
    type Translate as CollectionCellTranslate,
} from './collection-cell'
export { NIL_UUID, isNilUuid, normalizeNilUuid } from './nil-uuid'
export { DynamicRecordDialog, ViewValue } from './dialogs/dynamic-record'
export { normalizeRefFieldsForSubmit } from './dialogs/normalize-submit'
export type { DynamicRecordDialogProps, FieldDef, FieldOption, GetImageUrl } from './dialogs/dynamic-record'
export { CreateRecordDialog } from './dialogs/create-record-dialog'
export { useInfiniteScrollSentinel, dedupeById } from './use-infinite-scroll'
export type { UseInfiniteScrollOptions, InfiniteScrollRefs } from './use-infinite-scroll'
export { EntitySelect } from './entity-select'
export type { EntitySelectProps, EntitySelectOption } from './entity-select'
// RecordPicker — the ONE "pick a related record" control (search, single /
// multiple, create / edit, rich options, field / cell, portaled list). Every
// picker above (DynamicSelectField, EntitySelect, Customer/Product/Vehicle
// pickers, LineProductCell) is a thin configuration of it.
export { RecordPicker, useRecordSearch, useLatestSearch, RECORD_PICKER_Z_INDEX } from './record-picker'
export type {
    RecordPickerProps,
    RecordPickerItemState,
    RecordPickerVariant,
    RecordPickerTrigger,
    UseRecordSearchOptions,
    UseRecordSearchResult,
} from './record-picker'
export {
    RecordPickerAction,
    PickerCreateItem,
    JOINED_TRIGGER_CLASS,
    hasRecordPickerAction,
    requestRecordCreate,
    requestRecordEdit,
    recordLabel,
    withSearchPrefill,
} from './record-picker-actions'
export type { RecordPickerActionProps, RecordCreateRequest, RecordEditRequest } from './record-picker-actions'
export { useRecordPickerDialog } from './record-picker-dialog'
export type { UseRecordPickerDialogOptions, UseRecordPickerDialogResult } from './record-picker-dialog'
export { OptionLead, OptionThumb } from './record-picker-option'
export {
    OptionDisplayRow,
    OptionDisplayValue,
    getOptionDisplay,
    hasOptionDisplays,
    formatTrailingValue,
    formatRelativeDate,
    toneVariant,
} from './option-display'
export type { OptionDisplayData, OptionTrailingItem, OptionBadgeItem, OptionDisplayTone, OptionDisplayRowProps } from './option-display'
export { ViewRecordDialog } from './dialogs/view-record-dialog'
export type {
    ModelKey,
    ModelSchema,
    CreateResult,
    RecordDialogProps,
    CreateRecordDialogProps,
    ViewRecordDialogProps,
} from './dialogs/types'
// Envoltorios perezosos (lazy-heavy.tsx): fuera del chunk compartido de federación.
export { ExportDialog, ImportDialog } from './lazy-heavy'
export {
    DynamicCRUDPage,
    type DynamicCRUDPageProps,
    type DynamicCRUDPageStrings,
    type DynamicCRUDPageClasses,
} from './dynamic-crud-page'
export {
    DynamicRelation,
    type DynamicRelationProps,
    type DynamicRelationStrings,
    type DynamicRelationKind,
    buildRelationFilterParams,
    buildCreatePayload,
    deriveRelationFormFields,
    relationRowKey,
} from './dynamic-relation'
export {
    DynamicRelations,
    resolveParentId,
    buildRelationFilters,
    isEmbedded,
    type DynamicRelationsProps,
} from './dynamic-relations'
export {
    registerModelExtension,
    getModelExtension,
    clearModelExtensions,
    type ModelExtension,
    type ModelExtensionProps,
} from './model-extension-registry'
export {
    registerFieldWidget,
    getFieldWidget,
    listFieldWidgets,
    clearFieldWidgets,
    useFieldWidgetRegistryVersion,
    type FieldWidgetComponent,
    type FieldWidgetProps,
} from './field-widget-registry'
export { createWidgetRegistry, type WidgetRegistry } from './widget-registry'
export {
    registerRelationWidget,
    getRelationWidget,
    listRelationWidgets,
    clearRelationWidgets,
    useRelationWidgetRegistryVersion,
    type RelationWidgetComponent,
    type RelationWidgetProps,
    type RelationWidgetContext,
} from './relation-widget-registry'
export { useActiveMarket, normalizeMarketCode, type ActiveMarket } from './use-active-market'
export { AdminMarketProvider, useAdminMarketSelection, type AdminMarketSelection } from './admin-market-context'
export {
    registerAgentResultRenderer,
    resolveAgentResultRenderer,
    listAgentResultRenderers,
    clearAgentResultRenderers,
    useAgentResultRegistryVersion,
    AgentResultView,
    type AgentResult,
    type AgentResultRenderer,
    type AgentResultRendererOptions,
    type AgentResultRendererProps,
    type AgentResultViewProps,
} from './agent-result-registry'
export {
    isColumnVisibleInTable,
    isColumnVisibleInModal,
    isColumnVisibleInLineSubtable,
    AUDIT_SUBTABLE_COLUMN_KEYS,
    getSearchableColumnKeys,
    columnCardLevel,
} from './column-visibility'
export {
    hasViewProfile,
    viewLevel,
    sortByViewOrder,
    type ViewSurface,
    type ViewLevel,
    type ViewProfileInfo,
    type ViewMarks,
} from './view-levels'
export {
    batchGet,
    loadQueryPart,
    nameBatchTokens,
    narrowInToken,
    optionsBatchToken,
    optionsModelFromUrl,
    rememberInRows,
    invalidateQueryBatchData,
    resetQueryBatchCache,
    clearQueryBatchCaches,
    splitInToken,
    tokenForGet,
    type InListToken,
    type NarrowedIn,
    type QueryPart,
} from './query-batch'
export {
    useOptionsResolver,
    invalidateOptionsCache,
    projectOption,
    type ResolvedOption,
    type OptionsMeta,
    type UseOptionsResolverArgs,
    type UseOptionsResolverResult,
} from './use-options-resolver'
export {
    readActiveBranchId,
    useActiveBranchSignature,
    useSoleOptionPreselect,
    soleOptionToPreselect,
    reconcileAutoSelection,
    type SoleOptionInput,
    type AutoSelectionCheck,
    type UseSoleOptionPreselectArgs,
} from './branch-scope'
export {
    useResolveOptionIds,
    OPTION_IDS_CHUNK,
    type OptionIdResolution,
    type UseResolveOptionIdsArgs,
    type UseResolveOptionIdsResult,
} from './use-option-ids'
export { DELETED_RECORD_LABEL } from './dynamic-select-field'
export {
    setOrgConfigBridge,
    getOrgConfigBridge,
    resolveValidatorToken,
    type OrgConfigBridge,
} from './use-org-config-bridge'
export {
    registerValidator,
    getDependsOn,
    resolveDependsValue,
    getOptionsConfig,
    resolveOptionsSource,
    getVisibleWhen,
    evaluateVisibleWhen,
    ATTRIBUTE_CLASSES_KEY,
    scopeValueFromFilterToken,
    buildListScopeValues,
    evaluateVisibleWhenForListScope,
    applyLineItemRowFormulas,
    computeLineItemTotals,
    toNumber,
} from './dynamic-form-schema'
export {
    BranchCreateGateProvider,
    useBranchCreateGate,
    type BranchCreateGateApi,
} from './branch-create-gate'
export {
    ActivityValueRenderer,
    type ActivityValueRendererProps,
} from './activity-value-renderer'
export {
    ActivityDiff,
    type ActivityEvent,
    type ActivityDiffProps,
} from './activity-diff'
export {
    AuditInfo,
    readAuditMeta,
    resolveAuditActor,
    SYSTEM_ACTOR_ID,
    type AuditInfoProps,
    type AuditActor,
} from './audit-info'
export {
    RecordHistory,
    type RecordHistoryProps,
} from './record-history'
export {
    ActivityTimeline,
    type ActivityTimelineProps,
} from './activity-timeline'
export {
    DashboardGrid,
    normalizeGroups,
} from './dashboard-grid'
export { DashboardEmptyMockup } from './dashboard-empty-mockup'
export type {
    WidgetKind,
    WidgetSize,
    WidgetFormat,
    WidgetAccent,
    WidgetAggregate,
    WidgetWhereOp,
    DashboardWidgetQuery,
    DashboardWidgetCompare,
    DashboardWidgetSpec,
    WidgetSeriesPoint,
    WidgetData,
    DashboardWidgetGroup,
    LoadWidgetData,
    DashboardGridProps,
    DashboardGridStrings,
    DashboardFilter,
    DashboardPreset,
    DashboardCompare,
    DashboardWidgetParams,
    WidgetCurrencyValue,
    WidgetBranchValue,
    WidgetCurrencySeries,
} from './dashboard-types'
export {
    DEFAULT_DASHBOARD_FILTER,
    DASHBOARD_PRESETS,
    DASHBOARD_COMPARES,
    DASHBOARD_FILTER_PARAMS,
    normalizeDashboardFilter,
    dashboardFilterKey,
    dashboardFilterEquals,
    isDashboardFilterIncomplete,
    resolveDashboardPeriod,
    formatDashboardRange,
    dashboardFilterFromSearch,
    dashboardFilterToSearch,
    searchHasDashboardFilter,
    todayIn,
    type DashboardRange,
    type ResolvedDashboardPeriod,
} from './dashboard-filter'
export {
    useDashboardFilter,
    browserUrlAdapter,
    webStorageDashboardFilter,
    type DashboardFilterStorage,
    type DashboardFilterUrlAdapter,
    type UseDashboardFilterOptions,
    type UseDashboardFilterResult,
} from './use-dashboard-filter'
export {
    DashboardFilters,
    type DashboardFiltersProps,
    type DashboardBranchOption,
} from './dashboard-filters'
export {
    MIXED_CURRENCIES_REASON,
    TOO_MANY_CURRENCIES_REASON,
    TOO_MANY_BRANCHES_REASON,
    isCurrencyGuardReason,
    unknownCurrencyScope,
    currencyLines,
    currencySeriesList,
    branchGroups,
    type CurrencyGuardReason,
    type CurrencyValue,
    type BranchValue,
    type BranchGroup,
    type DashboardWidgetData,
} from './currency-breakdown'
export {
    MultiCurrencyStat,
    formatLineAmount,
    type MultiCurrencyStatProps,
} from './widgets/multi-currency-stat'
export { WidgetDelta, FixedBadge } from './widgets/delta'
export {
    StatWidget,
    ListWidget,
    ProgressWidget,
    type WidgetRenderProps,
} from './widgets/renderers'
// recharts-backed widgets: lazy facades, recharts stays out of the index graph.
// The eager components are at '@asteby/metacore-runtime-react/charts'.
export {
    BarWidget,
    LineWidget,
    AreaWidget,
    PieWidget,
    DonutWidget,
    preloadWidgetCharts,
} from './widgets/lazy-charts'
export {
    WidgetRenderer,
    WidgetSkeleton,
    SIZE_SPAN,
    SIZE_CLASS,
    type WidgetRendererProps,
} from './widgets/widget-renderer'
export {
    WidgetCard,
    DeltaChip,
    WidgetEmpty,
    WidgetError,
    type WidgetCardProps,
} from './widgets/widget-card'
export {
    formatWidgetValue,
    formatAxisTick,
    formatDelta,
    accentClasses,
    paletteColor,
    CHART_PALETTE,
    type AccentClasses,
    type WidgetFormatCtx,
} from './widgets/widget-format'
// Dependency-free SVG sparkline from @asteby/metacore-charts (no recharts).
export { Sparkline, type SparklineProps } from '@asteby/metacore-charts'
export { AssistInterview, AssistCardView } from './assist-interview'
export type { AssistSession, AssistTurn, AssistQuestion, AssistCard, AssistProgressStep } from './assist-interview'
export {
    useAttributeClasses,
    resolveAttributeClasses,
    resetAttributeClassCache,
    type AttributeClass,
    type AttributeClassSection,
} from './attribute-classes'

// Página de documento (benchmark §5/§6): cabecera, badges, acciones por estado, botones inteligentes.
export * from './document'

// Option filter — hide options of a relation / dynamic picker from the manifest
// (`option_filter` / `optionFilter` on the field).
export { getOptionFilter, applyOptionFilter, optionPassesRule } from './option-filter'
export type { OptionFilter, OptionFilterRule } from './option-filter'

// Addons instalados / capacidades provistas — primitivo único de «¿qué hay
// instalado?» para hosts y remotes federados. Sin provider los hooks devuelven
// `undefined` (desconocido): el consumidor NUNCA debe asumir ausente.
export {
    InstalledAddonsProvider,
    useAddonInstalled,
    useCapabilityProvided,
    useInstalledAddons,
    type InstalledAddonsValue,
} from './installed-addons-context'

// Ayudantes de captura (registerRecordPrefill de @asteby/metacore-sdk) arriba
// del formulario genérico de un modelo; DynamicRecordDialog ya lo monta.
export { RecordPrefillBar, type RecordPrefillBarProps } from './record-prefill-bar'

// Acciones primarias / secundarias de un registro: una sola primaria
// destacada; compartir/imprimir/correo/chat al «Más…» de la fila y al pie del
// documento. Las aportadas por addons (registerRecordAction del SDK) sólo con
// su proveedor instalado y activo.
export {
    RowActionsMenu,
    RowActionMenuItem,
    RowActionsModelContext,
    type RowActionsMenuProps,
} from './row-actions-menu'
export {
    classifyActionPriority,
    isActionProviderActive,
    isRecordActionProviderActive,
    resolveRecordActions,
    splitActionsByPriority,
    useRecordActions,
    type ActionPriority,
    type PrioritizableAction,
    type RecordActionContext,
    type RecordActionContribution,
    type ResolvedRecordAction,
    type SplitActions,
} from './record-actions'
export * from './capability-providers'
export {
    BulkImageImportButton,
    type BulkImageImportButtonProps,
} from './bulk-image-dialog'
export type { BulkImageTarget } from './bulk-image-target'
export type { BatchLog as BulkImageBatchLog } from './bulk-image-import'
export * from './attention'
export * from './view-system'

export { useModelLabels, resolveModelLabels, resolveModelNoun, modelVerbTitle, defaultSingular } from './model-labels'
export type { ModelLabels, ModelLabelInput, ModelLabelT } from './model-labels'

export * from './fitment'
