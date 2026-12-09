import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Copy, Check, Search } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { NoteItem } from '../state/types';

export const NotesWidget: React.FC = () => {
  const { state, t, updateNotes } = useApp();
  const notes = state.widgets.notes;

  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    notes[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const filteredNotes = notes.filter((n) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  });

  const activeNote =
    filteredNotes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null;

  const handleCreateNote = () => {
    const newNote: NoteItem = {
      id: `note-${Date.now()}`,
      title: t.widgets.notes.newNote,
      content: '',
      updatedAt: Date.now(),
    };
    updateNotes([newNote, ...notes]);
    setSelectedNoteId(newNote.id);
    setSearchQuery('');
  };

  const handleDeleteNote = (id: string) => {
    const remaining = notes.filter((n) => n.id !== id);
    updateNotes(remaining);
    if (selectedNoteId === id && remaining.length > 0) {
      setSelectedNoteId(remaining[0].id);
    }
  };

  const handleUpdateActiveNote = (content: string) => {
    if (!activeNote) return;
    const firstLine = content.split('\n')[0]?.trim() || t.widgets.notes.untitled;
    const updated = notes.map((n) =>
      n.id === activeNote.id
        ? {
            ...n,
            title: firstLine.slice(0, 40),
            content,
            updatedAt: Date.now(),
          }
        : n
    );
    updateNotes(updated);
  };

  const handleCopy = async () => {
    if (!activeNote) return;
    try {
      await navigator.clipboard.writeText(activeNote.content);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="rounded-3xl p-4 h-full flex flex-col justify-between space-y-2.5">
      {/* Header: Title, Search, New Note */}
      <div className="flex items-center justify-between gap-2 pr-7">
        <span className="text-xs font-semibold macos-text-primary">
          {t.widgets.notes.name}
        </span>

        <div className="flex items-center gap-1">
          <div className="relative">
            <Search className="w-3 h-3 macos-text-muted absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.widgets.notes.searchPlaceholder}
              aria-label={t.widgets.notes.searchPlaceholder}
              className="macos-input-surface w-24 pl-6 pr-2 py-1 rounded-lg text-[11px] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleCreateNote}
            aria-label={t.widgets.notes.newNote}
            className="p-1.5 rounded-lg macos-accent-soft-bg hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Note Tabs Selector */}
      {filteredNotes.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {filteredNotes.map((n) => {
            const isSelected = activeNote?.id === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedNoteId(n.id)}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }
                    : undefined
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium truncate max-w-[110px] shrink-0 cursor-pointer transition-colors border ${
                  isSelected
                    ? ''
                    : 'macos-input-surface macos-text-secondary macos-row-hover'
                }`}
              >
                {n.title || t.widgets.notes.untitled}
              </button>
            );
          })}
        </div>
      )}

      {/* Editor Area */}
      {activeNote ? (
        <>
          <textarea
            value={activeNote.content}
            onChange={(e) => handleUpdateActiveNote(e.target.value)}
            placeholder={t.widgets.notes.newNote}
            aria-label={t.widgets.notes.name}
            rows={4}
            className="macos-input-surface w-full flex-1 resize-none rounded-xl p-2.5 text-xs leading-relaxed outline-none macos-accent-ring"
          />

          <div className="flex items-center justify-between pt-1 text-[11px]">
            <button
              type="button"
              onClick={handleCopy}
              className="macos-input-surface macos-row-hover inline-flex items-center gap-1 px-2 py-1 rounded-lg cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{t.widgets.notes.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>{t.widgets.notes.copy}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDeleteNote(activeNote.id)}
              aria-label={t.widgets.notes.delete}
              className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs macos-text-muted py-8">
          {t.widgets.notes.emptyNotes}
        </div>
      )}
    </div>
  );
};
