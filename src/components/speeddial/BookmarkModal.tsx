import React, { useState, useEffect } from 'react';
import { X, Upload, RotateCcw, AlertCircle, Sparkles } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile } from '../../state/types';
import { sanitizeHttpUrl } from '../../state/domain';
import { compressImageFile } from '../../platform/imageUtils';
import {
  extractCleanHostname,
  normalizeBookmarkUrlInput,
  suggestTitleFromUrl,
} from '../../utils/favicon';
import { SiteFavicon } from './SiteFavicon';

interface BookmarkModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit' | 'folder';
  initialBookmark?: BookmarkTile;
  folderId?: string;
  onClose: () => void;
}

export const BookmarkModal: React.FC<BookmarkModalProps> = ({
  isOpen,
  mode,
  initialBookmark,
  folderId,
  onClose,
}) => {
  const { state, t, addBookmark, updateBookmark, createFolder } = useApp();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [debouncedUrl, setDebouncedUrl] = useState('');
  const [customIcon, setCustomIcon] = useState<string | undefined>(undefined);
  const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      if (mode === 'edit' && initialBookmark) {
        setTitle(initialBookmark.title);
        setUrl(initialBookmark.url);
        setDebouncedUrl(initialBookmark.url);
        setCustomIcon(initialBookmark.customIcon);
        setIsTitleManuallyEdited(Boolean(initialBookmark.title.trim()));
      } else {
        setTitle('');
        setUrl('');
        setDebouncedUrl('');
        setCustomIcon(undefined);
        setIsTitleManuallyEdited(false);
      }
    }
  }, [isOpen, mode, initialBookmark]);

  // 350ms live debounce for URL normalization, auto-icon preview, and domain title suggestion
  useEffect(() => {
    if (!isOpen || mode === 'folder') return;

    const timer = window.setTimeout(() => {
      const normalized = normalizeBookmarkUrlInput(url);
      if (normalized) {
        setDebouncedUrl(normalized);
        if (!isTitleManuallyEdited) {
          const suggested = suggestTitleFromUrl(normalized);
          if (suggested) {
            setTitle(suggested);
          }
        }
      } else {
        setDebouncedUrl(url.trim());
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [url, isOpen, mode, isTitleManuallyEdited]);

  if (!isOpen) return null;

  const isRu = state.settings.language === 'ru';

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    // If user clears the title field completely, allow domain auto-suggestion again
    setIsTitleManuallyEdited(nextTitle.trim().length > 0);
  };

  const handleUrlBlur = () => {
    const normalized = normalizeBookmarkUrlInput(url);
    if (normalized) {
      setUrl(normalized);
      setDebouncedUrl(normalized);
      if (!isTitleManuallyEdited && !title.trim()) {
        const suggested = suggestTitleFromUrl(normalized);
        if (suggested) {
          setTitle(suggested);
        }
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    try {
      const compressedDataUrl = await compressImageFile(file, {
        maxWidth: 128,
        maxHeight: 128,
        outputMime: 'image/png',
        quality: 0.9,
      });
      setCustomIcon(compressedDataUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'decode_failed';
      if (code === 'invalid_mime') {
        setErrorMessage(
          isRu
            ? 'Разрешены только изображения PNG, JPEG или WebP (SVG запрещён из соображений безопасности).'
            : 'Only PNG, JPEG, or WebP images are allowed (SVG is blocked for security).'
        );
      } else if (code === 'file_too_large') {
        setErrorMessage(
          isRu
            ? 'Файл слишком большой (максимум 8 МБ).'
            : 'Image file is too large (max 8 MB).'
        );
      } else {
        setErrorMessage(
          isRu ? 'Не удалось обработать изображение.' : 'Failed to process image.'
        );
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'folder') {
      if (!title.trim()) return;
      createFolder(title.trim());
      onClose();
      return;
    }

    const safeUrl = sanitizeHttpUrl(url);
    if (!safeUrl) {
      setErrorMessage(
        isRu
          ? 'Укажите корректный веб-адрес (разрешены только протоколы http:// и https://).'
          : 'Please enter a valid web URL (only http:// and https:// protocols are allowed).'
      );
      return;
    }

    const finalTitle =
      title.trim() || suggestTitleFromUrl(safeUrl) || safeUrl;

    if (mode === 'edit' && initialBookmark) {
      updateBookmark(
        initialBookmark.id,
        {
          title: finalTitle,
          url: safeUrl,
          customIcon,
        },
        folderId
      );
    } else {
      addBookmark(finalTitle, safeUrl, customIcon);
    }
    onClose();
  };

  const modalTitle =
    mode === 'folder'
      ? t.speedDial.createFolderTitle
      : mode === 'edit'
        ? t.speedDial.editBookmarkTitle
        : t.speedDial.addBookmarkTitle;

  const previewUrl =
    debouncedUrl || normalizeBookmarkUrlInput(url) || url.trim();
  const previewHostname = extractCleanHostname(previewUrl);
  const previewTitle =
    title.trim() || suggestTitleFromUrl(previewUrl) || 'Site';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
        className="macos-modal-surface w-full max-w-md rounded-2xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold tracking-tight macos-text-primary">
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.speedDial.cancel}
            className="p-1.5 rounded-xl macos-row-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'folder' && (
            <div>
              <label className="block text-xs font-medium macos-text-secondary mb-1.5">
                {t.speedDial.urlLabel}
              </label>
              <input
                type="text"
                data-testid="bookmark-url-input"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onBlur={handleUrlBlur}
                placeholder="ozon.ru, wildberries.ru, https://youtube.com"
                required
                autoFocus={mode === 'add'}
                className="macos-input-surface w-full px-3.5 py-2.5 rounded-xl text-sm outline-none macos-accent-ring"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium macos-text-secondary mb-1.5">
              {t.speedDial.titleLabel}
            </label>
            <input
              type="text"
              data-testid="bookmark-title-input"
              value={title}
              onChange={handleTitleChange}
              placeholder={
                mode === 'folder'
                  ? 'Работа / Проекты'
                  : suggestTitleFromUrl(previewUrl) || 'Ozon / YouTube / GitHub'
              }
              required={mode === 'folder'}
              autoFocus={mode !== 'add'}
              className="macos-input-surface w-full px-3.5 py-2.5 rounded-xl text-sm outline-none macos-accent-ring"
            />
          </div>

          {mode !== 'folder' && (
            <div>
              <label className="block text-xs font-medium macos-text-secondary mb-1.5">
                {t.speedDial.customIconLabel}
              </label>
              <div className="macos-card-surface flex items-center justify-between gap-3 p-3 rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <SiteFavicon
                    testId="bookmark-modal-favicon-preview"
                    url={previewUrl}
                    title={previewTitle}
                    customIcon={customIcon}
                    backdropMode={state.settings.iconBackdropMode}
                    offlineMode={state.settings.strictOfflineMode}
                    sizeClass="w-12 h-12"
                    iconScaleClass="text-base"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate macos-text-primary">
                      <Sparkles className="w-3.5 h-3.5 macos-accent-text shrink-0" />
                      <span className="truncate">
                        {customIcon
                          ? t.speedDial.customIconStatus
                          : t.speedDial.autoIconStatus}
                      </span>
                    </div>
                    <div className="text-[11px] macos-text-muted truncate mt-0.5">
                      {previewHostname ||
                        (isRu
                          ? 'Введите адрес сайта для автоподгрузки'
                          : 'Enter website URL to auto-fetch icon')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <label className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t.speedDial.uploadImage}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>

                  {customIcon && (
                    <button
                      type="button"
                      data-testid="restore-auto-favicon"
                      onClick={() => setCustomIcon(undefined)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium macos-accent-text macos-row-hover transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.speedDial.clearIcon}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium macos-row-hover transition-colors cursor-pointer"
            >
              {t.speedDial.cancel}
            </button>
            <button
              type="submit"
              data-testid="bookmark-submit-button"
              className="px-5 py-2 rounded-xl text-xs font-semibold macos-accent-bg shadow-md transition-colors cursor-pointer"
            >
              {t.speedDial.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
