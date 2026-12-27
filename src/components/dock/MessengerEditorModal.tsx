import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Globe,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  MessengerBgMode,
  MessengerBuiltInIconId,
  MessengerDockItem,
  MessengerIconMode,
  MessengerSymbolColorMode,
} from '../../state/types';
import {
  BUILT_IN_MESSENGER_ICON_IDS,
  MESSENGER_BG_COLOR_PRESETS,
  MessengerTileIcon,
  MessengerVectorSvg,
} from './MessengerIcons';
import { formatText } from '../../i18n';
import { compressImageFile } from '../../platform/imageUtils';
import { sanitizeHttpUrl } from '../../state/domain';

export interface MessengerEditorModalProps {
  isOpen: boolean;
  initialItemId?: string | null;
  initialCreateMode?: boolean;
  onClose: () => void;
}

export const MessengerEditorModal: React.FC<MessengerEditorModalProps> = ({
  isOpen,
  initialItemId,
  initialCreateMode = false,
  onClose,
}) => {
  const {
    state,
    t,
    updateMessengerItem,
    addMessengerItem,
    deleteMessengerItem,
    moveMessengerItem,
    resetMessengerItemToDefault,
  } = useApp();

  const items = state.messengerDock.items;

  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(initialCreateMode);
  const [selectedId, setSelectedId] = useState<string>(
    initialItemId || items[0]?.id || 'msg-whatsapp'
  );

  // Local draft state for either editing existing or creating new messenger
  const [title, setTitle] = useState<string>('');
  const [url, setUrl] = useState<string>('');
  const [enabled, setEnabled] = useState<boolean>(true);
  const [iconMode, setIconMode] = useState<MessengerIconMode>('svg');
  const [svgIconId, setSvgIconId] = useState<MessengerBuiltInIconId>('telegram');
  const [customIconDataUrl, setCustomIconDataUrl] = useState<string | undefined>(
    undefined
  );
  const [bgMode, setBgMode] = useState<MessengerBgMode>('solid');
  const [bgColor, setBgColor] = useState<string>('#2AABEE');
  const [symbolColorMode, setSymbolColorMode] =
    useState<MessengerSymbolColorMode>('white');
  const [symbolColor, setSymbolColor] = useState<string>('#FFFFFF');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeItem = items.find((i) => i.id === selectedId) || items[0];
  const activeIndex = activeItem
    ? items.findIndex((i) => i.id === activeItem.id)
    : -1;

  // Sync when modal opens or selected item changes
  useEffect(() => {
    if (!isOpen) return;
    if (initialCreateMode) {
      setIsCreatingNew(true);
      setTitle('');
      setUrl('https://');
      setEnabled(true);
      setIconMode('svg');
      setSvgIconId('chat');
      setCustomIconDataUrl(undefined);
      setBgMode('solid');
      setBgColor('#007AFF');
      setSymbolColorMode('white');
      setSymbolColor('#FFFFFF');
      setErrorMsg(null);
      return;
    }

    setIsCreatingNew(false);
    const targetId = initialItemId || items[0]?.id;
    const found = items.find((i) => i.id === targetId) || items[0];
    if (found) {
      setSelectedId(found.id);
      setTitle(found.title);
      setUrl(found.url);
      setEnabled(found.enabled);
      setIconMode(found.iconMode);
      setSvgIconId(found.svgIconId);
      setCustomIconDataUrl(found.customIconDataUrl);
      setBgMode(found.bgMode);
      setBgColor(found.bgColor);
      setSymbolColorMode(found.symbolColorMode);
      setSymbolColor(found.symbolColor);
      setErrorMsg(null);
    }
  }, [isOpen, initialItemId, initialCreateMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const loadItemIntoForm = (item: MessengerDockItem) => {
    setIsCreatingNew(false);
    setSelectedId(item.id);
    setTitle(item.title);
    setUrl(item.url);
    setEnabled(item.enabled);
    setIconMode(item.iconMode);
    setSvgIconId(item.svgIconId);
    setCustomIconDataUrl(item.customIconDataUrl);
    setBgMode(item.bgMode);
    setBgColor(item.bgColor);
    setSymbolColorMode(item.symbolColorMode);
    setSymbolColor(item.symbolColor);
    setErrorMsg(null);
  };

  const startCreatingNew = () => {
    setIsCreatingNew(true);
    setTitle('');
    setUrl('https://');
    setEnabled(true);
    setIconMode('svg');
    setSvgIconId('chat');
    setCustomIconDataUrl(undefined);
    setBgMode('solid');
    setBgColor('#007AFF');
    setSymbolColorMode('white');
    setSymbolColor('#FFFFFF');
    setErrorMsg(null);
  };

  if (!isOpen) return null;

  // Apply live edits immediately when editing an existing item
  const commitLivePatch = (patch: Partial<MessengerDockItem>) => {
    if (!isCreatingNew && activeItem) {
      updateMessengerItem(activeItem.id, patch);
    }
  };

  const handleUploadCustomImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 128,
        maxHeight: 128,
        outputMime: 'image/png',
        quality: 0.9,
      });
      setCustomIconDataUrl(compressed);
      setIconMode('custom');
      commitLivePatch({
        customIconDataUrl: compressed,
        iconMode: 'custom',
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'decode_failed';
      if (code === 'invalid_mime') {
        setErrorMsg(t.messengerEditor.imageInvalidMime);
      } else if (code === 'file_too_large') {
        setErrorMsg(t.messengerEditor.imageTooLarge);
      } else {
        setErrorMsg(t.messengerEditor.imageFailed);
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleResetDefault = () => {
    if (!isCreatingNew && activeItem) {
      resetMessengerItemToDefault(activeItem.id);
      const updated =
        state.messengerDock.items.find((i) => i.id === activeItem.id) ||
        activeItem;
      // Re-sync local fields from default preset
      setIconMode('svg');
      setCustomIconDataUrl(undefined);
      setBgMode('solid');
      setSymbolColorMode('white');
      setSymbolColor('#FFFFFF');
      if (updated.presetKey === 'whatsapp') {
        setTitle('WhatsApp');
        setUrl('https://web.whatsapp.com/');
        setSvgIconId('whatsapp');
        setBgColor('#25D366');
      } else if (updated.presetKey === 'wechat') {
        setTitle('WeChat');
        setUrl('https://web.wechat.com/');
        setSvgIconId('wechat');
        setBgColor('#07C160');
      } else if (updated.presetKey === 'telegram') {
        setTitle('Telegram');
        setUrl('https://web.telegram.org/');
        setSvgIconId('telegram');
        setBgColor('#2AABEE');
      } else if (updated.presetKey === 'max') {
        setTitle('MAX');
        setUrl('https://web.max.ru/');
        setSvgIconId('max');
        setBgColor('#5B5BFF');
      } else {
        setSvgIconId('chat');
        setBgColor('#007AFF');
      }
    }
  };

  const handleSaveOrCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(url);
    if (!safeUrl) {
      setErrorMsg(t.messengerEditor.invalidUrlError);
      return;
    }

    const cleanTitle = title.trim() || safeUrl;

    if (isCreatingNew) {
      const createdId = addMessengerItem({
        title: cleanTitle,
        url: safeUrl,
        enabled,
        iconMode,
        svgIconId,
        customIconDataUrl,
        bgMode,
        bgColor,
        symbolColorMode,
        symbolColor,
      });
      if (createdId) {
        setIsCreatingNew(false);
        setSelectedId(createdId);
      }
      onClose();
      return;
    }

    if (activeItem) {
      updateMessengerItem(activeItem.id, {
        title: cleanTitle,
        url: safeUrl,
        enabled,
        iconMode,
        svgIconId,
        customIconDataUrl,
        bgMode,
        bgColor,
        symbolColorMode,
        symbolColor,
      });
    }
    onClose();
  };

  const previewItem: MessengerDockItem = {
    id: isCreatingNew ? 'preview-new' : activeItem?.id || 'preview',
    title: title.trim() || t.messengerEditor.defaultName,
    url: sanitizeHttpUrl(url) || 'https://web.telegram.org/',
    enabled,
    iconMode,
    svgIconId,
    customIconDataUrl,
    bgMode,
    bgColor,
    symbolColorMode,
    symbolColor,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.messengerEditor.dialogAria}
        data-testid="messenger-editor-modal"
        className="macos-modal-surface w-full max-w-2xl max-h-[90vh] rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b macos-border-subtle">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-3 h-3 rounded-full bg-rose-500 shrink-0" />
            <span className="w-3 h-3 rounded-full bg-amber-400 shrink-0" />
            <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
            <h3 className="ml-1.5 text-sm font-semibold macos-text-primary truncate">
              {isCreatingNew
                ? t.messengerEditor.titleAdd
                : formatText(t.messengerEditor.titleEdit, {
                    name: activeItem?.title || '',
                  })}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.messengerEditor.closeAria}
            className="p-1.5 rounded-xl macos-row-hover cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Messenger Switcher Strip */}
        <div className="px-6 py-3 border-b macos-border-subtle flex items-center gap-2 overflow-x-auto">
          {items.map((item) => {
            const isCurrent = !isCreatingNew && item.id === activeItem?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => loadItemIntoForm(item)}
                data-testid={`editor-switch-messenger-${item.id}`}
                style={
                  isCurrent
                    ? {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--surface-active)',
                      }
                    : {
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--surface-input)',
                      }
                }
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer shrink-0 ${
                  !item.enabled ? 'opacity-55' : ''
                }`}
              >
                <MessengerTileIcon
                  item={item}
                  size="compact"
                  offlineMode={state.settings.strictOfflineMode}
                />
                <span className="macos-text-primary whitespace-nowrap">
                  {item.title}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={startCreatingNew}
            data-testid="editor-add-new-messenger-btn"
            style={
              isCreatingNew
                ? {
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--surface-active)',
                  }
                : {
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--surface-input)',
                  }
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold macos-text-primary macos-row-hover cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 macos-accent-text" />
            <span>{t.messengerEditor.addNewBtn}</span>
          </button>
        </div>

        {/* Scrollable Editor Body */}
        <form
          onSubmit={handleSaveOrCreate}
          className="flex-1 overflow-y-auto p-6 space-y-5"
        >
          {/* Live Squircle Preview Card + Quick Actions */}
          <div className="macos-card-surface p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <MessengerTileIcon
                item={previewItem}
                size="preview"
                offlineMode={state.settings.strictOfflineMode}
                testId="messenger-editor-live-preview"
              />
              <div>
                <div className="text-xs font-semibold macos-text-primary">
                  {previewItem.title}
                </div>
                <div className="text-[11px] macos-text-muted truncate max-w-[220px]">
                  {previewItem.url}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] macos-text-secondary">
                  <span>
                    {iconMode === 'svg'
                      ? t.messengerEditor.modeVector
                      : iconMode === 'custom'
                        ? t.messengerEditor.modeCustom
                        : t.messengerEditor.modeFavicon}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {bgMode === 'glass'
                      ? t.messengerEditor.bgGlassLabel
                      : bgColor.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {!isCreatingNew && activeItem && (
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Reorder Left / Right */}
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => moveMessengerItem(activeItem.id, 'left')}
                  aria-label={t.messengerEditor.moveLeftAria}
                  className="macos-input-surface macos-row-hover p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeIndex === -1 || activeIndex >= items.length - 1}
                  onClick={() => moveMessengerItem(activeItem.id, 'right')}
                  aria-label={t.messengerEditor.moveRightAria}
                  className="macos-input-surface macos-row-hover p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Reset to default */}
                <button
                  type="button"
                  onClick={handleResetDefault}
                  data-testid="messenger-reset-default-btn"
                  className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.messengerEditor.resetBtn}</span>
                </button>

                {/* Delete custom messenger */}
                {!activeItem.isPreset && items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteMessengerItem(activeItem.id);
                      const remaining = items.filter((i) => i.id !== activeItem.id);
                      if (remaining[0]) {
                        loadItemIntoForm(remaining[0]);
                      }
                    }}
                    aria-label={t.messengerEditor.deleteAria}
                    className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 1. ICON MODE & SOURCE SELECTION (3 Variants) */}
          <div className="macos-card-surface p-4 rounded-2xl space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold macos-text-primary">
                {t.messengerEditor.sectionIconTitle}
              </span>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl macos-input-surface">
                <button
                  type="button"
                  onClick={() => {
                    setIconMode('svg');
                    commitLivePatch({ iconMode: 'svg' });
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    iconMode === 'svg'
                      ? 'macos-accent-bg shadow-xs'
                      : 'macos-text-secondary macos-row-hover'
                  }`}
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>{t.messengerEditor.tabSvg}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIconMode('favicon');
                    commitLivePatch({ iconMode: 'favicon' });
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    iconMode === 'favicon'
                      ? 'macos-accent-bg shadow-xs'
                      : 'macos-text-secondary macos-row-hover'
                  }`}
                >
                  <Globe className="w-3 h-3 shrink-0" />
                  <span>{t.messengerEditor.tabFavicon}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (customIconDataUrl) {
                      setIconMode('custom');
                      commitLivePatch({ iconMode: 'custom' });
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    iconMode === 'custom'
                      ? 'macos-accent-bg shadow-xs'
                      : 'macos-text-secondary macos-row-hover'
                  }`}
                >
                  <ImageIcon className="w-3 h-3 shrink-0" />
                  <span>{t.messengerEditor.tabCustom}</span>
                </button>
              </div>
            </div>

            {/* Built-in Vector SVG Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {BUILT_IN_MESSENGER_ICON_IDS.map((id) => {
                const isSelected = iconMode === 'svg' && svgIconId === id;
                const label = t.messengerEditor.iconLabels[id] || id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setIconMode('svg');
                      setSvgIconId(id);
                      commitLivePatch({ iconMode: 'svg', svgIconId: id });
                    }}
                    data-testid={`select-svg-icon-${id}`}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--surface-active)',
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--surface-input)',
                          }
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center cursor-pointer macos-row-hover"
                  >
                    <MessengerVectorSvg
                      iconId={id}
                      className="w-5 h-5 macos-text-primary"
                    />
                    <span className="text-[11px] font-medium macos-text-secondary truncate w-full">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Upload custom raster image (PNG / JPEG / WebP, max 128x128) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="macos-input-surface macos-row-hover inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 macos-accent-text shrink-0" />
                <span>{t.messengerEditor.uploadCustomBtn}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadCustomImage}
                  className="sr-only"
                />
              </label>

              {iconMode === 'favicon' && (
                <span className="text-[11px] macos-text-muted">
                  {t.messengerEditor.faviconHint}
                </span>
              )}
            </div>
          </div>

          {/* 2. TILE BACKGROUND COLOR & SYMBOL COLOR (2 Independent Parameters) */}
          <div className="macos-card-surface p-4 rounded-2xl space-y-4">
            {/* Parameter A: Tile Background Color */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold macos-text-primary">
                  {t.messengerEditor.sectionBgTitle}
                </span>
                <button
                  type="button"
                  data-testid="messenger-bg-glass-toggle"
                  onClick={() => {
                    const nextMode: MessengerBgMode =
                      bgMode === 'glass' ? 'solid' : 'glass';
                    setBgMode(nextMode);
                    commitLivePatch({ bgMode: nextMode });
                  }}
                  style={
                    bgMode === 'glass'
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--surface-active)',
                        }
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--surface-input)',
                        }
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-[11px] font-semibold macos-text-primary cursor-pointer"
                >
                  {bgMode === 'glass' && (
                    <Check className="w-3 h-3 macos-accent-text shrink-0" />
                  )}
                  <span>{t.messengerEditor.glassTintBtn}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {MESSENGER_BG_COLOR_PRESETS.map((preset) => {
                  const isSelected =
                    bgMode === 'solid' &&
                    bgColor.toLowerCase() === preset.color.toLowerCase();
                  const presetLabel =
                    t.messengerEditor.bgPresetLabels[
                      preset.id as keyof typeof t.messengerEditor.bgPresetLabels
                    ] || preset.labelEn;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setBgMode('solid');
                        setBgColor(preset.color);
                        commitLivePatch({
                          bgMode: 'solid',
                          bgColor: preset.color,
                        });
                      }}
                      data-testid={`messenger-bg-preset-${preset.id}`}
                      aria-label={presetLabel}
                      style={{
                        backgroundColor: preset.color,
                        boxShadow: isSelected
                          ? '0 0 0 2px var(--surface-modal), 0 0 0 4px var(--accent)'
                          : undefined,
                      }}
                      className="w-7 h-7 rounded-full border border-white/30 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    >
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" />
                      )}
                    </button>
                  );
                })}

                {/* Custom Background Color Input */}
                <label className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium cursor-pointer">
                  <input
                    type="color"
                    aria-label={t.messengerEditor.customBgAria}
                    value={bgColor}
                    onChange={(e) => {
                      const nextHex = e.target.value;
                      setBgMode('solid');
                      setBgColor(nextHex);
                      commitLivePatch({ bgMode: 'solid', bgColor: nextHex });
                    }}
                    className="w-4 h-4 rounded-sm border-0 bg-transparent cursor-pointer"
                  />
                  <span>{t.messengerEditor.customBgLabel}</span>
                </label>
              </div>
            </div>

            <div className="border-t macos-border-subtle pt-3.5 space-y-2.5">
              {/* Parameter B: SVG Symbol Color */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold macos-text-primary">
                  {t.messengerEditor.sectionSymbolTitle}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="messenger-symbol-white"
                  onClick={() => {
                    setSymbolColorMode('white');
                    setSymbolColor('#FFFFFF');
                    commitLivePatch({
                      symbolColorMode: 'white',
                      symbolColor: '#FFFFFF',
                    });
                  }}
                  style={
                    symbolColorMode === 'white'
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--surface-active)',
                        }
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--surface-input)',
                        }
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white border border-black/20 shrink-0" />
                  <span>{t.messengerEditor.symbolWhite}</span>
                </button>

                <button
                  type="button"
                  data-testid="messenger-symbol-dark"
                  onClick={() => {
                    setSymbolColorMode('dark');
                    setSymbolColor('#0F172A');
                    commitLivePatch({
                      symbolColorMode: 'dark',
                      symbolColor: '#0F172A',
                    });
                  }}
                  style={
                    symbolColorMode === 'dark'
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--surface-active)',
                        }
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--surface-input)',
                        }
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-slate-900 border border-white/25 shrink-0" />
                  <span>{t.messengerEditor.symbolDark}</span>
                </button>

                <button
                  type="button"
                  data-testid="messenger-symbol-accent"
                  onClick={() => {
                    setSymbolColorMode('accent');
                    commitLivePatch({ symbolColorMode: 'accent' });
                  }}
                  style={
                    symbolColorMode === 'accent'
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--surface-active)',
                        }
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--surface-input)',
                        }
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                  <span>{t.messengerEditor.symbolAccent}</span>
                </button>

                <label
                  style={
                    symbolColorMode === 'custom'
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--surface-active)',
                        }
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--surface-input)',
                        }
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                >
                  <input
                    type="color"
                    aria-label={t.messengerEditor.customSymbolAria}
                    value={symbolColor}
                    onChange={(e) => {
                      const nextHex = e.target.value;
                      setSymbolColorMode('custom');
                      setSymbolColor(nextHex);
                      commitLivePatch({
                        symbolColorMode: 'custom',
                        symbolColor: nextHex,
                      });
                    }}
                    className="w-4 h-4 rounded-sm border-0 bg-transparent cursor-pointer"
                  />
                  <span>{t.messengerEditor.customSymbolLabel}</span>
                </label>
              </div>
            </div>
          </div>

          {/* 3. TITLE, URL & ENABLE TOGGLE */}
          <div className="macos-card-surface p-4 rounded-2xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium macos-text-secondary mb-1">
                  {t.messengerEditor.nameLabel}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    commitLivePatch({ title: e.target.value });
                  }}
                  placeholder="Telegram"
                  className="macos-input-surface w-full px-3 py-2 rounded-xl text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium macos-text-secondary mb-1">
                  {t.messengerEditor.urlLabel}
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    const valid = sanitizeHttpUrl(e.target.value);
                    if (valid) {
                      commitLivePatch({ url: valid });
                    }
                  }}
                  placeholder="https://web.telegram.org/"
                  className="macos-input-surface w-full px-3 py-2 rounded-xl text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium macos-text-primary">
                {t.messengerEditor.showInDockLabel}
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  setEnabled(next);
                  commitLivePatch({ enabled: next });
                }}
                aria-label={t.messengerEditor.showInDockLabel}
                className="w-4 h-4 accent-[var(--accent)] rounded cursor-pointer"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400"
            >
              {errorMsg}
            </div>
          )}

          {/* Footer Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="macos-input-surface macos-row-hover px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {t.messengerEditor.closeBtn}
            </button>
            <button
              type="submit"
              data-testid="messenger-editor-save-btn"
              className="macos-accent-bg px-5 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer"
            >
              {isCreatingNew
                ? t.messengerEditor.addToDockBtn
                : t.messengerEditor.doneBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
