// Composa Free: MIT-licensed core components. Pro exports live in ./pro.ts.
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize } from "./components/Button";
export { Badge, type BadgeProps, type BadgeVariant } from "./components/Badge";
export { Card, type CardProps } from "./components/Card";
export { Input, type InputProps } from "./components/Input";
export { Alert, type AlertProps, type AlertVariant } from "./components/Alert";
export { Avatar, type AvatarProps } from "./components/Avatar";
export { Switch, type SwitchProps } from "./components/Switch";
export { Tabs, type TabsProps, type TabItem } from "./components/Tabs";
export { cn } from "./utils/cn";

// Dashboard kit
export { Icon, iconNames, renderIcon, type IconName, type IconProps } from "./dashboard/icons";
export { Sidebar, UserCard, Topbar, Breadcrumbs, Stepper, type SidebarProps, type SidebarVariant, type NavItem, type NavGroup, type TopbarProps, type Crumb, type Step, type StepperProps } from "./dashboard/Navigation";
export { StatCard, TrendBadge, AnimatedNumber, Widget, SectionHeader, PageHeader, StatusTag, QuickActions, ActivityFeed, ProgressList, EmptyState, Result, Descriptions, Accordion, type StatCardProps, type StatCardVariant, type TrendBadgeProps, type AnimatedNumberProps, type WidgetProps, type SectionHeaderProps, type StatusTagProps, type StatusTone, type QuickAction, type QuickActionsProps, type ActivityItem, type ActivityFeedProps, type ProgressListItem, type EmptyStateProps, type ResultProps, type DescriptionItem, type AccordionItem, type AccordionProps } from "./dashboard/Widgets";
export { LineChart, AreaChart, BarChart, ComboChart, ScatterChart, RadarChart, Treemap, CandlestickChart, Gauge, SankeyChart, GanttChart, sankeyLayout, ganttDay, type GaugeProps, type GaugeBand, type SankeyChartProps, type SankeyNode, type SankeyLink, type GanttChartProps, type GanttTask, squarify, linearFit, type ScatterChartProps, type RadarChartProps, type TreemapProps, type TreemapRect, type CandlestickChartProps, ChartDataTable, ChartPlaceholder, describeChart, chartKeyStep, downsample, formatNumber, toCsv, downloadCsv, downloadPng, type ComboChartProps, type ChartStatus, type RefLine, type Annotation, DonutChart, Sparkline, ProgressRing, Heatmap, FunnelChart, CHART_COLORS, formatCompact, useWidth, type Datum, type ChartSeries, type LineChartProps, type BarChartProps, type DonutChartProps, type DonutDatum, type SparklineProps, type ProgressRingProps, type HeatmapProps, type FunnelChartProps, type FunnelStage } from "./dashboard/Charts";
export { DataTable, Pagination, type Column, type DataTableProps, type PaginationProps } from "./dashboard/DataTable";
export { SearchInput, Select, MultiSelect, SegmentedControl, StatusTabs, DateRangePicker, DATE_PRESETS, FilterChips, FilterBar, type Option, type SearchInputProps, type SelectProps, type MultiSelectProps, type SegmentedControlProps, type StatusTab, type StatusTabsProps, type DateRange, type DateRangePickerProps, type FilterChip, type FilterBarProps } from "./dashboard/Filters";
export { Skeleton, LoadingRegion, TextSkeleton, StatSkeleton, TableSkeleton, CardGridSkeleton, ListSkeleton, ChartSkeleton, Spinner, ProgressBar, TopLoader, LoadingOverlay, type SkeletonProps, type SpinnerProps, type SpinnerVariant, type ProgressBarProps } from "./dashboard/Loaders";
export { Popover, DropdownMenu, Tooltip, Modal, Drawer, ToastProvider, useToast, useDismiss, type PopoverProps, type MenuItem, type DropdownMenuProps, type TooltipProps, type ModalProps, type DrawerProps, type ToastOptions, type ToastVariant, type ToastProviderProps } from "./dashboard/Overlays";
export { Checkbox, RadioGroup, Textarea, NumberInput, Slider, Rating, FileDropzone, TagInput, PinInput, type CheckboxProps, type RadioGroupProps, type RadioOption, type TextareaProps, type NumberInputProps, type SliderProps, type RatingProps, type FileDropzoneProps, type TagInputProps, type PinInputProps } from "./dashboard/FormControls";
export { useTheme, applyTheme, ThemeToggle, type ThemeMode, type ThemeToggleProps } from "./dashboard/Theme";

// Foundations
export { ConfigProvider, type ConfigProviderProps, type ThemeTokens } from "./components/ConfigProvider";
export { Typography, Title, Text, Paragraph, Link, type TitleProps, type TextProps, type ParagraphProps, type LinkProps, type TextTone } from "./components/Typography";
export { Flex, Space, Row, Col, Divider, type FlexProps, type SpaceProps, type RowProps, type ColProps, type DividerProps } from "./components/Layout";

// Data entry & display
export { Form, FormItem, FormList, useForm, useFormContext, getIn, setIn, type FormListProps, type FormListField, type FormListOps, type FieldPath, type ValidateOn, type FormProps, type FormItemProps, type FormInstance, type FieldControl, type Rule, type StandardSchema, type UseFormOptions } from "./components/Form";
export { DatePicker, TimePicker, type DatePickerProps, type TimePickerProps } from "./components/DatePicker";
export { Tag, type TagProps, type TagColor } from "./components/Tag";
export { Image, type ImageProps } from "./components/Image";
export { List, ListItem, type ListProps, type ListItemProps } from "./components/List";

// Feedback
export { Popconfirm, type PopconfirmProps } from "./components/Popconfirm";
export { message } from "./components/message";

// antd-style aliases, so code moving over from antd keeps familiar names
export { Stepper as Steps } from "./dashboard/Navigation";
export { PortalSidebar, type PortalSidebarProps, type PortalSidebarVariant, type PortalSidebarActive, type PortalNavGroup } from "./dashboard/PortalSidebar";
export { EmptyState as Empty, Accordion as Collapse } from "./dashboard/Widgets";
export { Spinner as Spin, ProgressBar as Progress } from "./dashboard/Loaders";
export { DropdownMenu as Dropdown } from "./dashboard/Overlays";
export { SegmentedControl as Segmented } from "./dashboard/Filters";
export { NumberInput as InputNumber } from "./dashboard/FormControls";

// antd parity: data entry, display and navigation
export { AutoComplete, Cascader, ColorPicker, Mentions, Transfer, Tree, moveTreeNode, TreeSelect, type AutoCompleteProps, type CascaderOption, type CascaderProps, type CascaderSingleProps, type CascaderMultipleProps, type TransferDirection, type ColorPickerProps, type MentionsProps, type TransferItem, type TransferProps, type TreeNode, type TreeProps, type TreeDropPosition, type TreeSelectProps } from "./components/DataEntry";
export { Upload, formatBytes, matchesAccept, type UploadProps, type UploadFile, type UploadStatus, type UploadContext } from "./components/Upload";
export { Calendar, Carousel, QRCode, encodeQR, Statistic, Countdown, Timeline, Watermark, Masonry, Splitter, Anchor, Menu, FloatButton, Affix, notification, Layout, type CalendarProps, type CarouselProps, type QRCodeProps, type StatisticProps, type CountdownProps, type TimelineItem, type TimelineProps, type WatermarkProps, type MasonryProps, type SplitterProps, type AnchorItem, type AnchorProps, type MenuNode, type MenuProps, type FloatButtonProps, type FloatButtonGroupProps, type AffixProps, type NotificationArgs, type SiderProps } from "./components/Display";

// Combobox, Sheet, empty-state presets, code block, Sonner-style toaster, inline edit
export { Combobox, type ComboboxProps, type ComboboxOption } from "./components/Combobox";
export { Sheet, type SheetProps } from "./components/Sheet";
export { BuiltWith, type BuiltWithProps } from "./components/BuiltWith";
export { ContextMenu, HoverCard, Collapsible, ScrollArea, ToggleGroup, RangeSlider, Kbd, Navbar, BackToTop, type BackToTopProps, type ContextMenuProps, type HoverCardProps, type CollapsibleProps, type ScrollAreaProps, type ToggleGroupProps, type ToggleGroupOption, type RangeSliderProps, type KbdProps, type NavbarProps, type NavbarLink } from "./components/Basics";
export { EmptyStatePreset, EMPTY_PRESETS, type EmptyPreset, type EmptyStatePresetProps } from "./components/EmptyStates";
export { CodeBlock, CopyButton, tokenize, type CodeBlockProps, type CodeLanguage, type Token, type TokenType } from "./components/CodeBlock";
export { Toaster, toast, type ToasterProps, type ToasterPosition, type ToastData, type ToastInput, type ToastType } from "./components/Toaster";
export { CodeEditor, type CodeEditorProps, type CodeMarker } from "./components/CodeEditor";
export { InlineEdit, type InlineEditProps } from "./components/InlineEdit";

// South Asia & MENA kit: locale, formatters, inputs, Hijri dates (free)
export { LocaleProvider, useLocale, Currency, LocaleNumber, PhoneInput, CnicInput, IbanInput, HijriDatePicker, type LocaleProviderProps, type ScriptFont, type CurrencyProps, type LocaleNumberProps, type PhoneInputProps, type CnicInputProps, type IbanInputProps, type HijriDatePickerProps, type CalendarKind } from "./components/Locale";
export * from "./utils/locale";

// Vibe presets (free): <html data-vibe="playful">
export { VIBES, VIBE_NAMES, useVibe, setVibe, savedVibe, vibeCss, allVibesCss, type VibeName, type Vibe } from "./vibes";

// Agent UI Kit, free pieces
export { TokenCostMeter, AttachmentChip, CitationChip, ThinkingBlock, AgentRunTree, type TokenCostMeterProps, type AttachmentChipProps, type CitationChipProps, type ThinkingBlockProps, type AgentRunTreeProps, type AgentRunNode, type AgentRunStatus } from "./components/AgentBits";
export { costOf, formatTokens, formatCost, usageLevel, diffLines, toHunks, applyHunks, type Pricing, type DiffOp, type Hunk } from "./utils/agent";
export { VirtualList, type VirtualListProps } from "./components/VirtualList";
export { SignaturePad, type SignaturePadProps } from "./components/SignaturePad";
export { ImageCropper, cropImage, type ImageCropperProps, type CropArea } from "./components/ImageCropper";
export { translate, useTr, Tr, MESSAGE_LANGS } from "./utils/i18n";
export { OrgChart, type OrgChartProps, type OrgNode } from "./components/OrgChart";
export { CommentThread, type CommentThreadProps, type Comment } from "./components/CommentThread";
export { PinMap, project, unproject, fitPins, clusterPins, type PinMapProps, type MapPin } from "./dashboard/PinMap";
export { TileMap, PK_TILES, WORLD_TILES, type TileMapProps, type MapTile } from "./dashboard/TileMap";
export { MediaPlayer, type MediaPlayerProps, type MediaTrack } from "./components/MediaPlayer";
export { Spreadsheet, evalSheet, shiftFormula, colName, type SpreadsheetProps, type SheetCells, type SheetValue } from "./components/Spreadsheet";
export { CohortChart, type CohortChartProps, type Cohort } from "./dashboard/Cohort";
export { OnboardingChecklist, type OnboardingChecklistProps, type OnboardingStep } from "./components/Onboarding";
export { BeforeAfter, Dock, StoryViewer, type BeforeAfterProps, type DockProps, type DockItem, type StoryViewerProps, type Story, type StorySlide } from "./components/Interactive";
